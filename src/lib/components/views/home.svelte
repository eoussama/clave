<script lang="ts">
  import type { TClip, TClipFields } from "../../clips/model";
  import type { TClipPatch, TStorageStatus } from "../../clips/repository";
  import type { TTheme } from "../../clips/settings";
  import type { TMorphFrom } from "../morph";
  import type { TInteraction } from "../types";

  import { tick } from "svelte";
  import { i18n } from "#i18n";

  import { normalizeContent } from "../../clips/model";
  import { isTyping, shortcutFor } from "../../shortcuts";
  import Action from "../controls/action.svelte";
  import ClipDetail from "./clip/clip-detail.svelte";
  import ClipList from "./clip/clip-list.svelte";
  import Overlay from "./overlay.svelte";
  import PinPrompt from "./pin-prompt.svelte";
  import Settings from "./settings.svelte";
  import Shortcuts from "./shortcuts.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** Saves a new clip. @returns the clip. */
    oncreate: (fields: TClipFields) => Promise<TClip>;
    /** Saves changes to a clip. */
    onupdate: (id: string, patch: TClipPatch) => Promise<void>;
    /** Deletes a clip. */
    ondelete: (id: string) => Promise<void>;
    /** Copies a clip's content. */
    oncopy: (clip: TClip) => void;
    /** Shows the keyboard shortcuts. */
    helpOpen?: boolean;
    /** Shows the settings. */
    settingsOpen?: boolean;
    /** Sensitive clips need the PIN before they are shown, copied or edited. */
    locked?: boolean;
    /** Whether a PIN is set. */
    pinSet?: boolean;
    /** Checks the PIN and unlocks sensitive clips. @returns whether it was right. */
    onunlock?: (pin: string) => Promise<boolean>;
    /** Sets or changes the PIN. @returns false when the current PIN is wrong. */
    onsetpin?: (pin: string, current: string) => Promise<boolean>;
    /** Removes the PIN. @returns false when the PIN is wrong. */
    onremovepin?: (current: string) => Promise<boolean>;
    /** Removes a forgotten PIN with the sensitive clips. */
    onresetpin?: () => Promise<void>;
    /** Keeps a clip on this device, or syncs it. @returns why it couldn't be, if it couldn't. */
    onsynced?: (id: string, synced: boolean) => Promise<"sync-full" | "sync-unavailable" | null>;
    /** Where the clips stand with sync. */
    status?: TStorageStatus | null;
    /** Exports clips to a file. */
    onexport?: (clips: ReadonlyArray<TClip>) => void;
    /** Opens the import page. */
    onimport?: () => void;
    /** The color scheme. */
    theme?: TTheme;
    /** Picks the color scheme. */
    ontheme?: (theme: TTheme) => void;
  };

  let {
    clips,
    oncreate,
    onupdate,
    ondelete,
    oncopy,
    helpOpen = $bindable(false),
    settingsOpen = $bindable(false),
    locked = false,
    pinSet = false,
    onunlock = async () => true,
    onsetpin = async () => true,
    onremovepin = async () => true,
    onresetpin = async () => {},
    onsynced = async () => null,
    status = null,
    onexport,
    onimport,
    theme = "system",
    ontheme,
  }: TProps = $props();

  /** How long a clip just saved stays highlighted. */
  const HIGHLIGHT_MS = 2_000;

  let selectedClip = $state<TClip | null>(null);
  let modalVisible = $state(false);
  let modalMode = $state<TInteraction>("view");
  // What a new clip starts out holding, when it was opened by a paste.
  let draft = $state("");
  // What the open detail grew out of: a clip's row, or the new clip action.
  let morphFrom = $state.raw<TMorphFrom | null>(null);
  let highlightId = $state<string | null>(null);
  let highlightTimer: ReturnType<typeof setTimeout> | undefined;
  // Where focus goes once the detail closes: a clip's row, else what had it before (if still there), else the new clip action.
  let focusTarget: string | null = null;
  let returnFocus: HTMLElement | null = null;
  let root = $state<HTMLElement>();
  // The answer to an open PIN prompt.
  let pinResolver = $state<((unlocked: boolean) => void) | null>(null);

  const dialogOpen = $derived(modalVisible || helpOpen || settingsOpen || pinResolver !== null);

  /**
   * Makes sure sensitive content may be used: right away when unlocked, else once the PIN is entered.
   *
   * @returns Whether it may be used.
   */
  async function requestReveal(): Promise<boolean> {
    if (!locked) {
      return true;
    }

    return new Promise(resolve => (pinResolver = resolve));
  }

  /**
   * Closes the PIN prompt with its answer.
   *
   * @param unlocked Whether the PIN was right.
   */
  function answerPin(unlocked: boolean): void {
    pinResolver?.(unlocked);
    pinResolver = null;
  }

  /**
   * What a clip's detail grows out of: its row, with its title and content travelling to their fields.
   *
   * @param id The clip's ID.
   * @returns The row and its texts, or `null` when it isn't on the page.
   */
  function rowMorph(id: string): TMorphFrom | null {
    const row = root?.querySelector<HTMLElement>(`[data-clip-id="${id}"]`);

    if (row === null || row === undefined) {
      return null;
    }

    const title = row.querySelector<HTMLElement>(".clip__title");
    const content = row.querySelector<HTMLElement>(".clip__content");

    return { element: row, texts: { ...(title === null ? {} : { title }), ...(content === null ? {} : { content }) } };
  }

  /**
   * What a new clip's detail grows out of: the new clip action (its glow included), painted as its box,
   * its label becoming the dialog's heading.
   *
   * @returns The action and its label, or `null` when it isn't on the page.
   */
  function actionMorph(): TMorphFrom | null {
    const action = root?.querySelector<HTMLElement>(".add");
    const box = action?.querySelector<HTMLElement>(".add__box") ?? undefined;
    const label = action?.querySelector<HTMLElement>(".add__message");

    return action === null || action === undefined ? null : { element: action, surface: box, texts: label === null || label === undefined ? {} : { heading: label } };
  }

  /**
   * Opens a clip.
   *
   * @param clip The clip to show.
   */
  function onView(clip: TClip): void {
    morphFrom = rowMorph(clip.id);
    selectedClip = clip;
    focusTarget = clip.id;
    returnFocus = null;
    modalMode = "view";
    modalVisible = true;
  }

  /**
   * The open buttons of the rows, in order.
   *
   * @returns The buttons.
   */
  function rowButtons(): Array<HTMLElement> {
    return [...root?.querySelectorAll<HTMLElement>(".clip__main") ?? []];
  }

  /**
   * Moves focus to the next or previous row; up from the first row goes to the search.
   *
   * @param step 1 for the next row, -1 for the previous one.
   */
  function moveFocus(step: 1 | -1): void {
    const rows = rowButtons();
    const search = root?.querySelector<HTMLElement>(".search__input");
    const index = rows.indexOf(document.activeElement as HTMLElement);

    if (index === -1) {
      rows[step === 1 ? 0 : rows.length - 1]?.focus();

      return;
    }

    const next = rows[index + step];

    (next ?? (step === -1 ? search : rows[index]))?.focus();
  }

  /**
   * Finds the clip of the focused row.
   *
   * @returns The clip, or `undefined` when no row has focus.
   */
  function focusedClip(): TClip | undefined {
    const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-clip-id]")?.dataset.clipId;

    return clips.find(clip => clip.id === id);
  }

  /**
   * Runs the keyboard shortcuts of the popup.
   *
   * @param event The key press.
   */
  function onKeyDown(event: KeyboardEvent): void {
    const action = shortcutFor(event, { typing: isTyping(document.activeElement), dialog: dialogOpen });

    switch (action) {
      case "new":
        event.preventDefault();
        onCreate();
        break;

      case "search":
        event.preventDefault();
        root?.querySelector<HTMLElement>(".search__input")?.focus();
        break;

      case "next":

      case "previous":
        event.preventDefault();
        moveFocus(action === "next" ? 1 : -1);
        break;

      case "copy":
        // Through the copy button of the row, so its feedback (and any check before copying) runs.
        (document.activeElement as HTMLElement | null)?.closest(".clip")?.querySelector<HTMLElement>(".clip__control--copy button")?.click();
        break;

      case "view": {
        const clip = focusedClip();

        if (clip !== undefined) {
          event.preventDefault();
          onView(clip);
        }

        break;
      }

      case "edit": {
        const clip = focusedClip();

        if (clip !== undefined) {
          event.preventDefault();
          void editClip(clip);
        }

        break;
      }

      case "help":
        event.preventDefault();
        helpOpen = true;
        break;

      default:
        break;
    }
  }

  /**
   * Exports the clips; sensitive ones only once the PIN is given, and left out when it isn't.
   *
   * @returns Once exported.
   */
  async function exportClips(): Promise<void> {
    const withSensitive = !clips.some(clip => clip.sensitive) || (await requestReveal());

    onexport?.(withSensitive ? clips : clips.filter(clip => !clip.sensitive));
  }

  /**
   * Opens a clip to change it; a sensitive one asks for the PIN first.
   *
   * @param clip The clip.
   * @returns Once open, or right away when the PIN wasn't given.
   */
  async function editClip(clip: TClip): Promise<void> {
    if (clip.sensitive && !(await requestReveal())) {
      return;
    }

    onView(clip);
    modalMode = "update";
  }

  /**
   * Saves what was pasted as a new clip, when pasted outside a text field
   * with no dialog open. The text comes from the paste itself, so the
   * clipboard is never read otherwise.
   *
   * @param event The paste.
   */
  function onPaste(event: ClipboardEvent): void {
    if (dialogOpen || isTyping(document.activeElement)) {
      return;
    }

    const content = normalizeContent(event.clipboardData?.getData("text/plain") ?? "");

    if (content.length === 0) {
      return;
    }

    event.preventDefault();
    onCreate(content);
  }

  /**
   * Opens a new clip to fill in.
   *
   * @param content What it starts out holding.
   */
  function onCreate(content = ""): void {
    morphFrom = actionMorph();
    draft = content;
    selectedClip = null;
    focusTarget = null;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalMode = "creation";
    modalVisible = true;
  }

  /** Closes the open clip, and puts focus back on its row, on what had it before, or on the new clip action. */
  function onClose(): void {
    const target = focusTarget;
    const previous = returnFocus;

    modalVisible = false;

    void tick().then(() => {
      const row = target === null ? null : root?.querySelector<HTMLElement>(`[data-clip-id="${target}"] .clip__main`);

      (row ?? (previous?.isConnected === true ? previous : null) ?? root?.querySelector<HTMLElement>(".add__box"))?.focus();
    });
  }

  /**
   * Deletes the open clip, then closes it.
   *
   * @returns Once deleted.
   */
  async function onDelete(): Promise<void> {
    if (selectedClip !== null) {
      await ondelete(selectedClip.id);
    }

    focusTarget = null;
    onClose();
  }

  /**
   * Saves the open clip: a new one, brought into view and flashed, or changes to the selected one.
   *
   * @param fields The clip's fields.
   * @param changed The fields changed, all an update sends.
   * @returns Once saved.
   */
  async function onSave(fields: TClipFields, changed: TClipPatch): Promise<void> {
    if (selectedClip !== null) {
      await onupdate(selectedClip.id, changed);

      return;
    }

    const clip = await oncreate(fields);

    clearTimeout(highlightTimer);
    highlightId = clip.id;
    focusTarget = clip.id;
    highlightTimer = setTimeout(() => (highlightId = null), HIGHLIGHT_MS);
  }
</script>

<svelte:window onkeydown={onKeyDown} onpaste={onPaste} />

<div class="home" bind:this={root}>
  <div class="home__head">
    <Action icon="add" shine ripple label={i18n.t("action.newClip")} onclick={() => onCreate()} />
  </div>

  <div class="home__content">
    <ClipList
      {clips}
      onview={onView}
      {oncopy}
      onreveal={requestReveal}
      highlight={highlightId}
    />
  </div>

  {#if modalVisible}
    <Overlay block>
      <ClipDetail
        {morphFrom}
        bind:mode={modalMode}
        clip={clips.find(clip => clip.id === selectedClip?.id) ?? selectedClip}
        {draft}
        onsave={onSave}
        onclose={onClose}
        ondelete={() => void onDelete()}
        onreveal={requestReveal}
        oncopy={() => (selectedClip === null ? undefined : oncopy(clips.find(clip => clip.id === selectedClip?.id) ?? selectedClip))}
        onsynced={async synced => (selectedClip === null ? null : onsynced(selectedClip.id, synced))}
      />
    </Overlay>
  {/if}

  {#if settingsOpen}
    <Overlay block>
      <Settings {pinSet} {onsetpin} {onremovepin} {onresetpin} {theme} {ontheme} {status} onexport={() => void exportClips()} {onimport} onclose={() => (settingsOpen = false)} />
    </Overlay>
  {/if}

  {#if pinResolver !== null}
    <Overlay block>
      <PinPrompt
        onsubmit={async (pin) => {
          const ok = await onunlock(pin);

          if (ok) {
            answerPin(true);
          }

          return ok;
        }}
        oncancel={() => answerPin(false)}
      />
    </Overlay>
  {/if}

  {#if helpOpen}
    <Overlay block>
      <Shortcuts onclose={() => (helpOpen = false)} />
    </Overlay>
  {/if}
</div>

<style lang="scss">
  .home {
    $head-height: 50px;

    width: 100%;
    height: 100%;

    &__head {
      height: $head-height;
    }

    &__content {
      width: 100%;
      height: 100%;

      margin-top: var(--spacing-padding);
      max-height: calc(100% - $head-height);
    }
  }
</style>
