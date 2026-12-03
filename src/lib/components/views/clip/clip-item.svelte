<script lang="ts">
  import type { TClipKind } from "../../../clips/detect";
  import type { TClip } from "../../../clips/model";
  import type { TIconName } from "../../icons/icons";

  import { i18n } from "~/lib/i18n";

  import { ripple } from "../../../actions/ripple";
  import { formatSize } from "../../../bytes";
  import { detectKind } from "../../../clips/detect";
  import { isImageClip, maskContent } from "../../../clips/model";
  import { isRtl } from "../../../direction";
  import { scrollBehavior } from "../../../motion";
  import { formatAge } from "../../../time";
  import Button from "../../controls/button.svelte";
  import Icon from "../../icons/icon.svelte";
  import Tip from "../../layout/tip.svelte";
  import { fade, fly } from "../../transitions";



  type TProps = {
    /** The clip to show. */
    clip: TClip;
    /** Called when the clip is opened. */
    onview?: (clip: TClip) => void;
    /** Called when the clip's content should be copied (a file's: an image as one, any other file saved). @returns whether it was, when it can tell. */
    oncopy?: (clip: TClip) => Promise<boolean> | void;
    /** Asks for the PIN before sensitive content is shown or copied. @returns whether it may be. */
    onreveal?: () => Promise<boolean>;
    /** Brings the row into view and flashes it, for a clip just saved. */
    highlighted?: boolean;
    /** Clips are being picked: a click picks this one, rather than copying it. */
    selecting?: boolean;
    /** Picked, among the clips being picked. */
    selected?: boolean;
    /** Called to pick it or leave it out (a click while picking, or Ctrl/⌘ + click). */
    ontoggle?: (clip: TClip) => void;
    /** It can be moved by dragging its tile. */
    draggable?: boolean;
    /** Called to open its menu, where it should open (a right-click, or the menu key). */
    oncontext?: (clip: TClip, x: number, y: number) => void;
  };

  const { clip, onview, oncopy, onreveal, highlighted = false, selecting = false, selected = false, ontoggle, draggable = false, oncontext }: TProps = $props();

  let visible = $state(false);
  let copied = $state(false);
  let element = $state<HTMLElement>();

  /**
   * A click on the row: picks it while picking (or with Ctrl/⌘), else copies it.
   *
   * @param event The click.
   */
  function onMainClick(event: MouseEvent): void {
    if (selecting || event.ctrlKey || event.metaKey) {
      ontoggle?.(clip);

      return;
    }

    void onCopy();
  }

  // A right-click anywhere on the row (its buttons too) opens its menu; the menu key, on its focused button.
  $effect(() => {
    const row = element;

    row?.addEventListener("contextmenu", onContextMenu);

    return () => row?.removeEventListener("contextmenu", onContextMenu);
  });

  /**
   * Opens the row's menu: where the pointer is, or by the row from the keyboard.
   *
   * @param event The right-click, or the menu key.
   */
  function onContextMenu(event: MouseEvent): void {
    if (oncontext === undefined) {
      return;
    }

    event.preventDefault();

    const box = element!.getBoundingClientRect();
    const fromKeyboard = event.clientX === 0 && event.clientY === 0;

    const inset = isRtl(element!) ? box.right - 40 : box.left + 40;

    oncontext(clip, fromKeyboard ? inset : event.clientX, fromKeyboard ? box.bottom - 8 : event.clientY);
  }


  $effect(() => {
    if (highlighted) {
      element?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
    }
  });

  /** How many tags a row shows next to the title. */
  const SHOWN_TAGS = 3;

  /** The icon on the tile that leads each row, by what the clip holds. */
  const KIND_ICONS: Record<TClipKind | "text" | "locked" | "image" | "file", TIconName> = {
    image: "image",
    file: "insertDriveFile",
    email: "mail",
    link: "link",
    number: "numbers",
    password: "key",
    color: "palette",
    code: "code",
    snippet: "bolt",
    text: "subject",
    locked: "lock",
  };

  // A sensitive clip shows a lock: nothing on its row comes from the content it hides. A file shows what it is, not what its name looks like.
  const kind = $derived(clip.file !== null ? (isImageClip(clip) ? "image" : "file") : clip.sensitive ? "locked" : detectKind(clip.content) ?? "text");
  // An image's small picture, for its tile.
  const thumb = $derived(clip.file?.thumb ?? null);
  // Any file but an image can't go on the clipboard: it's saved instead.
  const saves = $derived(clip.file !== null && !isImageClip(clip));
  const age = $derived(formatAge(clip.createdAt, Date.now(), i18n.t("meta.lang")) ?? i18n.t("item.justNow"));

  const content = $derived(clip.file !== null
    ? `${clip.file.name} · ${formatSize(clip.file.size, i18n.t("meta.lang"))}`
    : clip.sensitive && !visible ? maskContent(clip.content) : clip.content);

  /**
   * Asks for the PIN before sensitive content is shown or copied.
   *
   * @returns Whether the content may be used.
   */
  async function canReveal(): Promise<boolean> {
    if (!visible && clip.sensitive) {
      return (await onreveal?.()) ?? true;
    }

    return true;
  }

  /**
   * Copies the content, then shows a check for a second.
   *
   * @returns Once copied, or right away when the PIN wasn't given.
   */
  async function onCopy(): Promise<void> {
    if (!(await canReveal())) {
      return;
    }

    // Shown copied only once it is: an image's copy can fail.
    if ((await oncopy?.(clip)) === false) {
      return;
    }

    copied = true;
    setTimeout(() => (copied = false), 1_000);
  }

  /**
   * Shows or hides sensitive content; showing it asks for the PIN.
   *
   * @returns Once done.
   */
  async function onVisibilityToggle(): Promise<void> {
    if (visible) {
      visible = false;
    }
    else if (await canReveal()) {
      visible = true;
    }
  }
</script>

<div
  bind:this={element}
  data-clip-id={clip.id}
  class="clip"
  class:clip--sensitive={clip.sensitive}
  class:clip--highlighted={highlighted}
  class:clip--selected={selected}
  class:clip--pinned={clip.pinned}
  class:clip--copied={copied}
  transition:fade|global={{ duration: 150 }}
>
  <button
    type="button"
    class="clip__main"
    aria-describedby="clip-hint-{clip.id}"
    aria-pressed={selecting ? selected : undefined}
    use:ripple={{ color: "rgba(var(--color-primary-rgb), 0.1)" }}
    onclick={onMainClick}
  >
    <span
      class={`clip__badge clip__badge--${selecting ? "select" : thumb === null ? kind : "picture"}`}
      class:clip__badge--grab={draggable && !selecting}
      style:--swatch={kind === "color" && !selecting ? clip.content.trim() : undefined}
      aria-hidden="true"
    >
      {#if !selecting && thumb !== null}
        <img src={thumb} alt="" />
      {:else if kind !== "color" || selecting}
        <Icon name={selecting ? (selected ? "checkBox" : "checkBoxBlank") : KIND_ICONS[kind]} />
      {/if}
    </span>

    <span class="clip__info">
      {#if clip.title.length > 0 || clip.tags.length > 0 || clip.location === "device" || clip.pinned}
        <span class="clip__head">
          {#if clip.pinned}
            <span class="clip__pin" title={i18n.t("item.pinned")}>
              <Icon name="pushPin" />
              <span class="sr-only">{i18n.t("item.pinned")}</span>
            </span>
          {/if}

          {#if clip.location === "device"}
            <span class="clip__device" title={i18n.t("item.deviceOnly")}>
              <Icon name="smartphone" />
              <span class="sr-only">{i18n.t("item.deviceOnly")}</span>
            </span>
          {/if}

          {#if clip.title.length > 0}
            <span class="clip__title" dir="auto">{clip.title}</span>
          {/if}

          {#each clip.tags.slice(0, SHOWN_TAGS) as tag (tag)}
            <span class="clip__tag"><bdi>{tag}</bdi></span>
          {/each}

          {#if clip.tags.length > SHOWN_TAGS}
            <span class="clip__tag clip__tag--more">+{clip.tags.length - SHOWN_TAGS}</span>
          {/if}
        </span>
      {/if}

      <span class="clip__content" class:clip__content--hidden={clip.sensitive && !visible} class:clip__content--code={kind === "code"} aria-hidden={clip.sensitive && !visible} dir="auto">{content}</span>

      {#if clip.sensitive && !visible}
        <span class="sr-only">{i18n.t("item.hiddenContent")}</span>
      {/if}
    </span>
  </button>

  <!-- What a click on the row does, told to screen readers along with the row. -->
  <span id="clip-hint-{clip.id}" class="sr-only">{i18n.t(selecting ? "item.clickToSelect" : saves ? "item.download" : "item.clickToCopy")}</span>

  <time class="clip__age" datetime={new Date(clip.createdAt).toISOString()} aria-hidden="true">{age}</time>

  <div class="clip__controls">
    {#if clip.sensitive}
      <Tip message={i18n.t("item.visibility")} position="left">
        <div class="clip__control clip__control--visibility">
          <span class="clip__control-element">
            <Button
              ripple
              size="small"
              variant="text"
              color="primary"
              icon={visible ? "visibilityOff" : "visibility"}
              ariaLabel={i18n.t("item.visibility")}
              onclick={() => void onVisibilityToggle()}
            />
          </span>
        </div>
      </Tip>
    {/if}

    <Tip message={i18n.t("item.open")} position="left">
      <div class="clip__control clip__control--open">
        <span class="clip__control-element">
          <Button ripple icon="openInFull" ariaLabel={i18n.t("item.open")} size="small" variant="text" color="primary" onclick={() => onview?.(clip)} />
        </span>
      </div>
    </Tip>

    <Tip message={i18n.t(saves ? "item.download" : "item.copy")} position="left">
      <div class="clip__control clip__control--copy">
        {#if copied}
          <span class="clip__control-element" in:fly={{ y: 15, duration: 200 }} out:fly={{ y: -15, duration: 200 }}>
            <Button ripple icon="check" ariaLabel={i18n.t(saves ? "item.downloaded" : "item.copied")} size="small" variant="text" color="primary" onclick={() => void onCopy()} />
          </span>
        {:else}
          <span class="clip__control-element" in:fly={{ y: 15, duration: 200 }} out:fly={{ y: -15, duration: 200 }}>
            <Button ripple icon={saves ? "fileDownload" : "contentCopy"} ariaLabel={i18n.t(saves ? "item.download" : "item.copy")} size="small" variant="text" color="primary" onclick={() => void onCopy()} />
          </span>
        {/if}
      </div>
    </Tip>
  </div>
</div>

<style lang="scss">
  .clip {
    $root: &;

    display: flex;
    align-items: center;
    position: relative;

    width: 100%;
    background-color: var(--surface);

    transition-duration: 0.2s;
    transition-property: background-color;

    &__main {
      all: unset;

      flex: 1;
      min-width: 0;

      display: flex;
      align-items: center;
      position: relative;
      cursor: pointer;
      // Keeps the ripple of a click inside the row.
      overflow: hidden;

      gap: 10px;
      height: var(--clip-row-height, 52px);
      padding: 0 var(--spacing-padding);
      box-sizing: border-box;

      // The row as a whole shows the focus, its controls included.
      &:focus-visible {
        outline: none;
      }
    }

    &:has(#{$root}__main:focus-visible) {
      outline-offset: -2px;
      outline: 1px solid hsl(var(--color-primary-hsl), var(--l70));
    }

    // The tile that leads the row, in the color of what the clip holds.
    &__badge {
      --kind-hsl: var(--kind-text-hsl);

      flex-shrink: 0;

      display: flex;
      align-items: center;
      justify-content: center;

      width: 32px;
      height: 32px;
      padding: 7px;

      border-radius: var(--radius-m);
      color: hsl(var(--kind-hsl), var(--l34));
      background-color: hsl(var(--kind-hsl), var(--l93));

      transition-duration: 0.2s;
      transition-property: transform;

      &--email {
        --kind-hsl: var(--kind-email-hsl);
      }

      &--link {
        --kind-hsl: var(--kind-link-hsl);
      }

      &--number {
        --kind-hsl: var(--kind-number-hsl);
      }

      &--password,
      &--locked {
        --kind-hsl: var(--kind-password-hsl);
      }

      &--code {
        --kind-hsl: var(--kind-code-hsl);
      }

      &--snippet {
        --kind-hsl: var(--kind-snippet-hsl);
      }

      // A color shows itself, on a checkered ground for any transparency.
      &--color {
        border: 1px solid var(--card-border);
        background:
          linear-gradient(var(--swatch), var(--swatch)),
          repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 8px 8px;
      }

      // An image shows its own small picture, filling the tile.
      &--picture {
        overflow: hidden;
        padding: 0;
        border: 1px solid var(--card-border);

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
      }

      // Picking clips: the tile becomes a check box.
      &--select {
        --kind-hsl: var(--color-primary-hsl);
      }

      // Dragged by its tile, in an order the user can change.
      &--grab {
        cursor: grab;
        touch-action: none;
      }
    }

    &__info {
      flex: 1;
      min-width: 0;

      display: flex;
      flex-direction: column;
      justify-content: center;

      line-height: 1.4;

      color: var(--color-primary-strong);
    }

    &__head {
      display: flex;
      align-items: center;
      gap: 4px;

      min-width: 0;
    }

    // Each runs the way its own text does, so a long one is cut at its end, but lines up with
    // the row: left, or right where the popup runs right to left.
    &__title,
    &__content {
      text-align: left;

      :global([dir="rtl"]) & {
        text-align: right;
      }
    }

    &__title {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      text-transform: capitalize;
      color: var(--color-text);

      font-size: 12px;
      font-weight: var(--font-weight-bold);
      font-family: var(--font-family-primary);
    }

    &__device,
    &__pin {
      display: inline-flex;
      flex-shrink: 0;

      width: 12px;
      height: 12px;

      color: var(--color-primary-text);
    }

    &__pin {
      color: var(--color-primary-strong);
      rotate: 30deg;
    }

    &__tag {
      flex-shrink: 0;

      max-width: 70px;
      padding: 0 5px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      font-size: 9px;
      line-height: 15px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-weight: var(--font-weight-regular);

      color: var(--color-primary-strong);
      border-radius: 999px;
      background-color: hsl(var(--color-primary-hsl), var(--l93));
    }

    &__content {
      width: 100%;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      font-size: 13px;
      font-weight: var(--font-weight-regular);
      font-family: var(--font-family-primary);

      // After the base font, which it replaces.
      &--code {
        font-size: 12px;
        font-family: var(--font-family-mono);
      }
    }

    // How long ago the clip was saved, where the controls show up on hover.
    &__age {
      position: absolute;
      top: 50%;
      inset-inline-end: var(--spacing-padding);

      pointer-events: none;
      transform: translateY(-50%);

      font-size: 11px;
      color: var(--color-text-muted);

      transition-duration: 0.2s;
      transition-property: opacity;
    }

    &__controls {
      display: flex;
      align-items: center;
      gap: var(--spacing-padding);

      padding-inline-end: var(--spacing-padding);

      opacity: 0;

      transition-duration: 0.2s;
      transition-property: opacity;
    }

    &__control {
      position: relative;
      // While one icon slides out and the next in, no button is under the cursor for a moment: it stays a hand.
      cursor: pointer;

      width: 24px;
      height: 24px;

      display: flex;
      align-items: center;
      justify-content: center;

      &-element {
        display: flex;
        position: absolute;
      }
    }

    &:hover,
    &:focus-within {
      background-color: hsl(var(--color-primary-hsl), var(--l97));

      #{$root}__controls {
        opacity: 1;
      }

      #{$root}__age {
        opacity: 0;
      }

      #{$root}__badge {
        transform: scale(1.06);
      }
    }

    // Copied from its menu or a shortcut, with the pointer elsewhere: the copy button still shows its check.
    &--copied {
      #{$root}__controls {
        opacity: 1;
      }

      #{$root}__age {
        opacity: 0;
      }
    }

    &--highlighted {
      animation: clip-highlight 1.6s ease-out;
    }

    &--selected {
      background-color: hsl(var(--color-primary-hsl), var(--l95));
    }

    @keyframes clip-highlight {
      from,
      30% {
        background-color: hsl(var(--color-primary-hsl), var(--l92));
      }
    }
  }
</style>
