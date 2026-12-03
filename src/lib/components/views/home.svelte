<script lang="ts">
  import type { TClip, TClipFields } from "../../clips/model";
  import type { TClipPatch, TStorageStatus } from "../../clips/repository";
  import type { TSort, TTheme } from "../../clips/settings";
  import type { TTransform } from "../../clips/transforms";
  import type { TLocale } from "../../locale";
  import type { TOmniboxRequest } from "../../omnibox";
  import type { TMenuItem } from "../controls/menu.svelte";
  import type { TMorphFrom } from "../morph";
  import type { TInteraction } from "../types";

  import { tryCatch } from "@eoussama/core";
  import { tick } from "svelte";
  import { i18n } from "~/lib/i18n";

  import { newClipFields } from "../../clips/detect";
  import { isImageClip, normalizeContent } from "../../clips/model";
  import { transform, TRANSFORMS, transformsFor } from "../../clips/transforms";
  import { isPasteNow, isTyping, shortcutFor } from "../../shortcuts";
  import { fillSnippet, isSnippet, snippetFields } from "../../snippets";
  import Action from "../controls/action.svelte";
  import Button from "../controls/button.svelte";
  import Menu, { menuIsOpen } from "../controls/menu.svelte";
  import Tip from "../layout/tip.svelte";
  import Toast from "../layout/toast.svelte";
  import ClipDetail from "./clip/clip-detail.svelte";
  import ClipList from "./clip/clip-list.svelte";
  import Overlay from "./overlay.svelte";
  import PinPrompt from "./pin-prompt.svelte";
  import QrCode from "./qr-code.svelte";
  import Settings from "./settings.svelte";
  import Shortcuts from "./shortcuts.svelte";
  import SnippetFill from "./snippet-fill.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** Saves a new clip. @returns the clip. */
    oncreate: (fields: TClipFields) => Promise<TClip>;
    /** Saves changes to a clip. */
    onupdate: (id: string, patch: TClipPatch) => Promise<void>;
    /** Deletes clips. @returns those deleted, to put back. */
    ondelete: (ids: ReadonlyArray<string>) => Promise<Array<TClip>>;
    /** Puts deleted clips back as they were. */
    onrestore?: (clips: ReadonlyArray<TClip>) => Promise<void>;
    /** Copies a clip's content, or another form of it; a file's: an image as one, any other file saved. @returns whether it did, when it can tell. */
    oncopy: (clip: TClip, text?: string) => Promise<boolean> | void;
    /** Saves files (screenshots, images, any file) as clips, on this device. @returns those saved, and the names of those too large. */
    onfiles?: (files: ReadonlyArray<File>) => Promise<{ saved: Array<TClip>; tooLarge: Array<string> }>;
    /** Reads a file clip's bytes. */
    onfile?: (id: string) => Promise<Blob | null>;
    /** How the list is ordered. */
    sort?: TSort;
    /** Picks how the list is ordered. */
    onsort?: (sort: TSort) => void;
    /** Moves clips in the user's own order. */
    onreorder?: (orders: Map<string, number>) => Promise<void>;
    /** How long clips are kept, in days (`null`: for good), and sensitive ones. */
    expireDays?: number | null;
    expireSensitiveDays?: number | null;
    /** Picks how long clips are kept. */
    onexpiry?: (days: number | null, sensitiveDays: number | null) => void;
    /** What the address bar asked to show: a search, or a clip picked there, focused to copy with Enter. */
    request?: TOmniboxRequest | null;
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
    /** The language picked, or `null` to follow the browser's. */
    language?: TLocale | null;
    /** The browser's language, marked in the settings. */
    browserLanguage?: TLocale;
    /** Picks the language; `null` follows the browser's. */
    onlanguage?: (language: TLocale | null) => void;
    /** The extension version, for the settings' about section. */
    version?: string | null;
  };

  let {
    clips,
    oncreate,
    onupdate,
    ondelete,
    onrestore,
    oncopy,
    onfiles,
    onfile,
    sort = "newest",
    onsort,
    onreorder,
    expireDays = null,
    expireSensitiveDays = null,
    onexpiry,
    request = null,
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
    language = null,
    browserLanguage = "en",
    onlanguage,
    version = null,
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
  // A clip's menu, open where it was asked for.
  let rowMenu = $state<{ clip: TClip; x: number; y: number } | null>(null);
  // Picking clips, to act on them together.
  let selecting = $state(false);
  let selected = $state<Set<string>>(new Set());
  // What the list is searched for.
  let search = $state("");
  // Ctrl+Shift+V was pressed: its paste saves a clip right away, with no dialog.
  let pasteNow = false;
  // The request from the address bar, once acted on.
  let answered: TOmniboxRequest | null = null;

  // Opened from the address bar: the search typed there, or the clip picked, focused so Enter copies it.
  $effect(() => {
    const asked = request;

    if (asked === null || asked === answered || clips.length === 0) {
      return;
    }

    answered = asked;
    search = asked.query;
    // The first row the search keeps (those it leaves out are inert while they slide away).
    void tick().then(() => (asked.clipId === null ? root?.querySelector<HTMLElement>(".clips-item:not([inert]) .clip__main") : rowButton(asked.clipId))?.focus());
  });

  // The clip shown as a QR code.
  let qrClip = $state<TClip | null>(null);
  // A snippet being filled in, to be copied.
  let fillClip = $state<TClip | null>(null);
  // What just happened, with a way to undo it.
  let toast = $state<{ message: string; action?: string; onaction?: () => void; key: number } | null>(null);

  const dialogOpen = $derived(modalVisible || helpOpen || settingsOpen || pinResolver !== null || rowMenu !== null || qrClip !== null || fillClip !== null);

  /**
   * A clip as it is now: a sealed one's content is only there once the PIN was given,
   * which may have been just now, after the clip was picked.
   *
   * @param clip The clip, as picked.
   * @returns The clip, as it is now.
   */
  function latest(clip: TClip): TClip {
    return clips.find(item => item.id === clip.id) ?? clip;
  }

  /**
   * Copies a clip: as it is, or filled in when it's a snippet (its fields asked
   * for first). A file goes as it is: an image as one, any other file saved.
   *
   * @param given The clip, as picked.
   * @param text Another form of it to copy instead, if any.
   * @returns Whether it was copied, when that's known.
   */
  function copyClip(given: TClip, text?: string): Promise<boolean> | void {
    const clip = latest(given);

    if (clip.file !== null || text !== undefined || !isSnippet(clip.content)) {
      return oncopy(clip, text);
    }

    if (snippetFields(clip.content).length > 0) {
      fillClip = clip;

      return;
    }

    return oncopy(clip, fillSnippet(clip.content, {}, new Date(), i18n.t("meta.lang")));
  }
  const picked = $derived(clips.filter(clip => selected.has(clip.id)));

  /**
   * Says what just happened, with a way to undo it.
   *
   * @param message What happened.
   * @param undo Undoes it, when it can be.
   */
  function say(message: string, undo?: () => void): void {
    toast = { message, key: Date.now(), ...(undo === undefined ? {} : { action: i18n.t("common.undo"), onaction: undo }) };
  }

  /**
   * Deletes clips at once, offering to put them back.
   *
   * @param ids The clips.
   * @returns Once deleted.
   */
  async function deleteClips(ids: ReadonlyArray<string>): Promise<void> {
    const removed = await ondelete(ids);

    if (removed.length === 0) {
      return;
    }

    say(removed.length === 1 ? i18n.t("list.deleted") : i18n.t("list.deletedMany", [removed.length]), () => {
      toast = null;
      void onrestore?.(removed);
    });
  }

  /**
   * Leaves picking clips.
   */
  function stopSelecting(): void {
    selecting = false;
    selected = new Set();
  }

  /**
   * Picks a clip, or leaves it out; the first one starts picking.
   *
   * @param clip The clip.
   */
  function toggle(clip: TClip): void {
    selecting = true;
    selected = selected.has(clip.id) ? new Set([...selected].filter(id => id !== clip.id)) : new Set([...selected, clip.id]);
  }

  /**
   * Copies the text clips picked, one after another, a sensitive one only once the PIN is given.
   *
   * @returns Once copied.
   */
  async function copyPicked(): Promise<void> {
    // Text only, one clip per line: files can't go on the clipboard along with it.
    const texts = picked.filter(clip => clip.file === null);

    if (texts.length === 0 || (texts.some(clip => clip.sensitive) && !(await requestReveal()))) {
      return;
    }

    void oncopy(texts[0]!, texts.map(clip => latest(clip).content).join("\n"));
  }

  /**
   * Pins the clips picked, or unpins them when all are pinned already.
   */
  function pinPicked(): void {
    const pin = picked.some(clip => !clip.pinned);

    for (const clip of picked.filter(item => item.pinned !== pin)) {
      void onupdate(clip.id, { pinned: pin });
    }
  }

  /**
   * Exports the clips picked; sensitive ones only once the PIN is given.
   *
   * @returns Once exported.
   */
  async function exportPicked(): Promise<void> {
    const withSensitive = !picked.some(clip => clip.sensitive) || (await requestReveal());

    onexport?.(withSensitive ? picked : picked.filter(clip => !clip.sensitive));
  }

  /**
   * Moves clips by hand; in the newest-first order, the list switches to the user's own.
   *
   * @param orders The new places.
   */
  function reorder(orders: Map<string, number>): void {
    if (sort === "newest") {
      onsort?.("custom");
    }

    void onreorder?.(orders);
  }

  /**
   * The entries of a clip's menu, for what can be done with it.
   *
   * @param clip The clip.
   * @returns The entries.
   */
  function rowMenuItems(clip: TClip): Array<TMenuItem> {
    // A file has no other forms, no QR code, and stays on the device; one that isn't an image is saved rather than copied.
    const isFile = clip.file !== null;
    // A hidden clip's forms are only worked out once shown, so all are offered.
    const forms = isFile ? [] : clip.sensitive ? TRANSFORMS.filter(form => form !== "json") : transformsFor(clip.content);

    return [
      isFile && !isImageClip(clip) ? { id: "copy", label: i18n.t("item.download"), icon: "fileDownload" } : { id: "copy", label: i18n.t("item.copy"), icon: "contentCopy" },
      ...(forms.length === 0 ? [] : [{ id: "copyAs", label: i18n.t("menu.copyAs"), icon: "textFormat" as const, items: forms.map(form => ({ id: `as:${form}`, label: i18n.t(`transform.${form}`) })) }]),
      { id: "open", label: i18n.t("item.open"), icon: "openInFull" },
      { id: "edit", label: i18n.t("detail.edit"), icon: "edit" },
      { separator: true },
      { id: "pin", label: i18n.t(clip.pinned ? "menu.unpin" : "menu.pin"), icon: "pushPin" },
      ...(clip.sensitive ? [{ id: "reveal", label: i18n.t("item.visibility"), icon: "visibility" as const }] : []),
      ...(isFile ? [] : [{ id: "sync", label: i18n.t(clip.location === "sync" ? "detail.keepOnDevice" : "detail.syncIt"), icon: clip.location === "sync" ? "smartphone" as const : "sync" as const }]),
      ...(isFile ? [] : [{ id: "qr", label: i18n.t("qr.show"), icon: "qrCode" as const }]),
      { id: "select", label: i18n.t("menu.select"), icon: "checkBox" },
      { separator: true },
      { id: "delete", label: i18n.t("detail.delete"), icon: "delete", danger: true },
    ];
  }

  /**
   * The open buttons of a clip's row: its main one and its controls.
   *
   * @param id The clip ID.
   * @param control A control's name, or none for the row itself.
   * @returns The button.
   */
  function rowButton(id: string, control?: string): HTMLElement | null {
    return root?.querySelector<HTMLElement>(`[data-clip-id="${id}"] ${control === undefined ? ".clip__main" : `.clip__control--${control} button`}`) ?? null;
  }

  /**
   * Runs what was picked in a clip's menu.
   *
   * @param clip The clip.
   * @param id The entry picked.
   * @returns Once done.
   */
  async function onRowMenu(clip: TClip, id: string): Promise<void> {
    rowMenu = null;

    if (id.startsWith("as:")) {
      if (clip.sensitive && !(await requestReveal())) {
        return;
      }

      const text = transform(latest(clip).content, id.slice(3) as TTransform);

      if (text !== null) {
        oncopy(clip, text);
      }

      return;
    }

    switch (id) {
      // Through the row's own buttons, so its checks (the PIN) and feedback run.
      case "copy":
        rowButton(clip.id, "copy")?.click();
        break;

      case "reveal":
        rowButton(clip.id, "visibility")?.click();
        break;

      case "open":
        onView(clip);
        break;

      case "edit":
        void editClip(clip);
        break;

      case "pin":
        void onupdate(clip.id, { pinned: !clip.pinned });
        say(i18n.t(clip.pinned ? "list.unpinned" : "list.pinned"));
        break;

      case "sync": {
        const problem = await onsynced(clip.id, clip.location !== "sync");

        say(i18n.t(problem === null ? (clip.location === "sync" ? "detail.kept" : "detail.synced") : problem === "sync-full" ? "detail.syncFull" : "detail.syncOff"));
        break;
      }

      case "qr":
        if (!clip.sensitive || (await requestReveal())) {
          qrClip = latest(clip);
        }

        break;

      case "select":
        selecting = true;
        selected = new Set([clip.id]);
        break;

      case "delete":
        await deleteClips([clip.id]);
        break;

      default:
        break;
    }
  }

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
    // The paste, if any, comes before the key is let go.
    pasteNow = isPasteNow(event);

    // Picking clips: Escape stops.
    if (selecting && event.key === "Escape" && !dialogOpen) {
      event.preventDefault();
      stopSelecting();

      return;
    }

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
   * with no dialog open: in a new clip to fill in, or, with Ctrl+Shift+V, at
   * once. The text comes from the paste itself, so the clipboard is never read
   * otherwise.
   *
   * @param event The paste.
   */
  function onPaste(event: ClipboardEvent): void {
    const now = pasteNow;

    pasteNow = false;

    if (dialogOpen || menuIsOpen() || isTyping(document.activeElement)) {
      return;
    }

    const content = normalizeContent(event.clipboardData?.getData("text/plain") ?? "");
    // No text, but files: a screenshot, an image copied on a page, files copied in a file manager. Text,
    // when there is some, wins: office apps copy a picture of what they copy along with its text.
    const files = [...(event.clipboardData?.files ?? [])];

    if (content.length === 0) {
      if (files.length > 0 && onfiles !== undefined) {
        event.preventDefault();
        void saveFiles(files);
      }

      return;
    }

    event.preventDefault();

    if (now) {
      void savePasted(content);
    }
    else {
      onCreate(content);
    }
  }

  /**
   * Saves pasted files as clips at once, on this device (there's nothing to
   * write for them first), and offers to take them back.
   *
   * @param files The files.
   * @returns Once saved.
   */
  async function saveFiles(files: ReadonlyArray<File>): Promise<void> {
    const [failure, result] = await tryCatch(async () => onfiles!(files));

    if (failure !== null) {
      say(i18n.t("common.failed"));

      return;
    }

    const { saved, tooLarge } = result;
    const message = [
      saved.length === 0 ? "" : saved.length === 1 ? i18n.t("list.saved") : i18n.t("list.savedMany", [saved.length]),
      tooLarge.length === 0 ? "" : i18n.t("list.tooLarge", [tooLarge.join(", ")]),
    ].filter(part => part.length > 0).join(". ");

    if (saved.length > 0) {
      flash(saved.at(-1)!.id);
    }

    say(message, saved.length === 0
      ? undefined
      : () => {
        toast = null;
        void ondelete(saved.map(clip => clip.id));
      });
  }

  /**
   * Saves pasted text as a new clip at once, filled in as the new clip dialog
   * would, and offers to take it back.
   *
   * @param content The text.
   * @returns Once saved.
   */
  async function savePasted(content: string): Promise<void> {
    const fields = newClipFields(content);
    const [failure, clip] = await tryCatch(async () => oncreate(fields));

    if (failure !== null) {
      say(i18n.t("common.failed"));

      return;
    }

    flash(clip.id);
    say(i18n.t(fields.sensitive ? "list.savedSensitive" : "list.saved"), () => {
      toast = null;
      void ondelete([clip.id]);
    });
  }

  /**
   * Brings a clip just saved into view, and flashes it.
   *
   * @param id The clip ID.
   */
  function flash(id: string): void {
    clearTimeout(highlightTimer);
    highlightId = id;
    highlightTimer = setTimeout(() => (highlightId = null), HIGHLIGHT_MS);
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
    const id = selectedClip?.id;

    focusTarget = null;
    onClose();

    if (id !== undefined) {
      await deleteClips([id]);
    }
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

    focusTarget = clip.id;
    flash(clip.id);
  }
</script>

<svelte:window onkeydown={onKeyDown} onkeyup={() => (pasteNow = false)} onpaste={onPaste} />

<div class="home" bind:this={root}>
  <div class="home__head">
    <Action icon="add" shine ripple label={i18n.t("action.newClip")} onclick={() => onCreate()} />
  </div>

  <div class="home__content">
    <ClipList
      bind:search
      {clips}
      onview={onView}
      oncopy={copyClip}
      onreveal={requestReveal}
      highlight={highlightId}
      {sort}
      {onsort}
      onreorder={onreorder === undefined ? undefined : reorder}
      {selecting}
      {selected}
      ontoggle={toggle}
      onselectall={(ids, all) => (selected = all ? new Set(ids) : new Set())}
      oncontext={(clip, x, y) => (rowMenu = { clip, x, y })}
    />
  </div>

  {#if selecting}
    <div class="selection" role="toolbar" aria-label={i18n.t("list.pickedLabel")}>
      <span class="selection__count" role="status">{i18n.t("list.picked", [picked.length])}</span>

      <Tip message={i18n.t("menu.copyPicked")}>
        <Button ripple size="small" variant="text" color="primary" icon="contentCopy" ariaLabel={i18n.t("menu.copyPicked")} disabled={picked.length === 0} onclick={() => void copyPicked()} />
      </Tip>
      <Tip message={i18n.t("menu.pinPicked")}>
        <Button ripple size="small" variant="text" color="primary" icon="pushPin" ariaLabel={i18n.t("menu.pinPicked")} disabled={picked.length === 0} onclick={pinPicked} />
      </Tip>
      <Tip message={i18n.t("menu.exportPicked")}>
        <Button ripple size="small" variant="text" color="primary" icon="fileDownload" ariaLabel={i18n.t("menu.exportPicked")} disabled={picked.length === 0} onclick={() => void exportPicked()} />
      </Tip>
      <Tip message={i18n.t("menu.deletePicked")}>
        <Button ripple size="small" variant="text" color="failure" icon="delete" ariaLabel={i18n.t("menu.deletePicked")} disabled={picked.length === 0} onclick={() => void deleteClips([...selected]).then(stopSelecting)} />
      </Tip>
      <Tip message={i18n.t("menu.donePicking")}>
        <Button ripple size="small" variant="fill" color="primary" icon="check" ariaLabel={i18n.t("menu.donePicking")} onclick={stopSelecting} />
      </Tip>
    </div>
  {/if}

  <!-- Out of the way of a dialog or a menu, over whose buttons it would sit; back once it closes. -->
  {#if toast !== null && !selecting && !dialogOpen}
    {#key toast.key}
      <Toast message={toast.message} action={toast.action} onaction={toast.onaction} ondismiss={() => (toast = null)} />
    {/key}
  {/if}

  <!-- One menu at a time, each with the clip it was opened for, even as it closes. -->
  {#each rowMenu === null ? [] : [rowMenu] as menu (menu)}
    <Menu
      items={rowMenuItems(menu.clip)}
      x={menu.x}
      y={menu.y}
      label={menu.clip.title.length > 0 ? menu.clip.title : i18n.t("menu.label")}
      onselect={id => void onRowMenu(menu.clip, id)}
      onclose={(reason) => {
        rowMenu = null;

        // From the keyboard, focus goes back to the row.
        if (reason !== "outside") {
          rowButton(menu.clip.id)?.focus();
        }
      }}
    />
  {/each}

  {#if modalVisible}
    <Overlay block>
      <ClipDetail
        {morphFrom}
        bind:mode={modalMode}
        clip={selectedClip === null ? null : latest(selectedClip)}
        {draft}
        onsave={onSave}
        onclose={onClose}
        ondelete={() => void onDelete()}
        onreveal={requestReveal}
        oncopy={() => (selectedClip === null ? undefined : copyClip(selectedClip))}
        onfile={async () => (selectedClip === null ? null : (onfile?.(selectedClip.id) ?? null))}
        onsynced={async synced => (selectedClip === null ? null : onsynced(selectedClip.id, synced))}
      />
    </Overlay>
  {/if}

  {#if settingsOpen}
    <Overlay block>
      <Settings {pinSet} {onsetpin} {onremovepin} {onresetpin} {theme} {ontheme} {status} {expireDays} {expireSensitiveDays} {onexpiry} {language} {browserLanguage} {onlanguage} {version} onexport={() => void exportClips()} {onimport} onclose={() => (settingsOpen = false)} />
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

  {#each fillClip === null ? [] : [fillClip] as clip (clip.id)}
    <Overlay block>
      <SnippetFill text={clip.content} oncopy={filled => oncopy(clip, filled)} onclose={() => (fillClip = null)} />
    </Overlay>
  {/each}

  {#if qrClip !== null}
    <Overlay block>
      <QrCode text={qrClip.content} title={qrClip.title} onclose={() => (qrClip = null)} />
    </Overlay>
  {/if}
</div>

<style lang="scss">
  .home {
    $head-height: 50px;

    // No position of its own: the overlays, the toast and the bar of picked clips sit on the whole popup.
    width: 100%;
    height: 100%;

    // The clips picked, and what can be done with them together, over the bottom of the list.
    .selection {
      z-index: 20;
      position: absolute;
      left: 50%;
      bottom: 22px;
      translate: -50% 0;

      display: flex;
      align-items: center;
      gap: 2px;

      padding-block: 4px;
      padding-inline: 12px 4px;

      border-radius: var(--radius-m);
      border: 1px solid var(--card-border);
      background-color: var(--surface);
      box-shadow: var(--card-shadow), 0 8px 24px 0 var(--shadow-color);

      &__count {
        margin-inline-end: 6px;
        white-space: nowrap;

        font-size: 12px;
        font-weight: var(--font-weight-bold);
        color: var(--color-primary-strong);
      }
    }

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
