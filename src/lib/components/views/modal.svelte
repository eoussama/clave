<script module lang="ts">
  // The open dialogs, the last on top: only the top one answers Escape and Tab.
  const stack: Array<string> = [];
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TransitionConfig } from "svelte/transition";
  import type { TMorphFrom } from "../morph";

  import { onMount, tick } from "svelte";
  import { cubicIn, cubicOut } from "svelte/easing";
  import { i18n } from "~/lib/i18n";

  import { scrollFade } from "../../actions/scroll-fade";
  import { firstField, trapTab } from "../../focus";
  import { DIALOG_OUT_MS, OVERLAY_IN_MS } from "../../motion";
  import Button from "../controls/button.svelte";
  import Tip from "../layout/tip.svelte";
  import { DialogMorph } from "../morph";
  import { fade, fly } from "../transitions";



  type TProps = {
    /** The heading. */
    title: string;
    /** Called when the close button is pressed. */
    onclose?: () => void;
    /** Buttons shown next to the close button. */
    controls?: Snippet;
    /** The modal's content. */
    children?: Snippet;
    /** Buttons along the bottom. */
    foot?: Snippet;
    /** What the modal grows out of, as soon as it's opened, and shrinks back into; without it, it fades. */
    morphFrom?: TMorphFrom | null;
  };

  const { title, onclose, controls, children, foot, morphFrom = null }: TProps = $props();

  // Without anything to morph from, the dialog fades in rising into place, once its overlay is in, and out sinking a little.
  const SHIFT_PX = 12;
  const IN_MS = 220;

  const uid = $props.id();
  const titleId = `modal-title-${uid}`;

  let dialog = $state<HTMLElement>();
  let morph: DialogMorph | null = null;
  // It waits for the overlay to slide in, unseen; clicks pass it by until it's there.
  let entering = $state(true);

  // Focus moves into the dialog, on its first field when there is one, and back to where it was once
  // the dialog closes: if that is still on the page, and nothing else took focus meanwhile (the page
  // may move it on, to a clip just saved).
  onMount(() => {
    const previous = document.activeElement;
    const element = dialog;

    stack.push(uid);
    void tick().then(() => (element === undefined ? undefined : (firstField(element) ?? element).focus()));

    return () => {
      // Whatever way the dialog went, nothing of its morph stays behind.
      morph?.stop();

      const current = document.activeElement;
      const free = current === null || current === document.body || (element?.contains(current) ?? false);

      leave();

      if (free && previous instanceof HTMLElement && previous.isConnected) {
        previous.focus();
      }
    };
  });

  /**
   * Brings the dialog in: growing out of what opened it at once, or fading in rising once its overlay is in.
   *
   * @param node The dialog.
   * @returns The transition.
   */
  function appear(node: HTMLElement): TransitionConfig {
    morph = morphFrom === null ? null : new DialogMorph(morphFrom);

    return morph === null ? fly(node, { y: SHIFT_PX, duration: IN_MS, delay: OVERLAY_IN_MS, easing: cubicOut }) : { duration: morph.open(node) };
  }

  /**
   * Takes the dialog away: shrinking back into what opened it, when that is still there, or fading out sinking.
   *
   * @param node The dialog.
   * @returns The transition.
   */
  function disappear(node: HTMLElement): TransitionConfig {
    if (morph?.canReturn() === true) {
      return { duration: morph.close(node) };
    }

    morph?.stop();

    return fly(node, { y: SHIFT_PX, duration: DIALOG_OUT_MS, easing: cubicIn });
  }

  /** Steps off the stack: once the dialog starts closing, keys go to the one beneath. */
  function leave(): void {
    const index = stack.indexOf(uid);

    if (index !== -1) {
      stack.splice(index, 1);
    }
  }

  /**
   * Closes on Escape, and keeps Tab inside the dialog. Listens on the whole
   * page, so it works even when focus fell out (a button that got disabled).
   *
   * @param event The key press.
   */
  function onKeyDown(event: KeyboardEvent): void {
    if (stack.at(-1) !== uid) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onclose?.();

      return;
    }

    if (dialog !== undefined) {
      trapTab(dialog, event);
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="modal">
  <!-- Clicking around the dialog closes it, once it's there; the keyboard has Escape. -->
  <div class="modal__backdrop" aria-hidden="true" onclick={() => entering || onclose?.()}></div>

  <div
    bind:this={dialog}
    class="modal__element"
    class:modal__element--entering={entering}
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
    tabindex="-1"
    onoutrostart={leave}
    onintroend={() => (entering = false)}
    in:appear|global
    out:disappear|global
  >
    <div class="modal__head">
      <h2 class="modal__title" id={titleId}>{title}</h2>

      <div class="modal__controls">
        {@render controls?.()}

        <div class="modal__control modal__control--close" in:fade={{ duration: 200 }}>
          <Tip message={i18n.t("common.close")} position="bottom">
            <Button ripple icon="close" ariaLabel={i18n.t("common.close")} size="small" variant="fill" color="primary" onclick={() => onclose?.()} />
          </Tip>
        </div>
      </div>
    </div>

    <div class="modal__body" use:scrollFade>
      {@render children?.()}
    </div>

    {#if foot !== undefined}
      <div class="modal__foot">
        {@render foot()}
      </div>
    {/if}
  </div>
</div>

<style lang="scss">
  @use "../../../style/utils/card" as *;
  @use "../../../style/utils/scroll-fade" as *;

  .modal {
    $root: &;

    z-index: 10;
    position: relative;

    display: flex;
    align-items: center;
    justify-content: center;

    width: 100%;
    height: 100%;

    &__backdrop {
      position: absolute;
      inset: 0;
    }

    &__element {
      $spacing: 16px;
      // A focus ring's reach past a field: its 1px offset and 1px line, and a pixel to spare.
      $focus-room: 3px;

      @include card;

      position: relative;

      box-shadow: var(--card-shadow), 0 0 24px 0 var(--shadow-color);

      display: flex;
      flex-direction: column;

      width: 85%;
      max-width: 350px;
      height: auto;
      max-height: calc(100% - 2 * var(--spacing-padding));

      outline: none;
      // Focused itself when it has no field to type in: no caret on its text (its fields set their own).
      caret-color: transparent;

      &--entering {
        pointer-events: none;
      }

      #{$root}__head {
        padding: $spacing $spacing 0 $spacing;

        display: flex;
        flex-direction: row;
        align-items: center;

        #{$root}__title {
          font-size: 16px;
          text-transform: capitalize;
          font-weight: var(--font-weight-bold);

          color: var(--color-primary-strong);
        }

        #{$root}__controls {
          margin-inline-start: auto;

          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;

          // Only the close button shows until the pointer comes near the head (or focus reaches the
          // buttons): the others fade in then. With no pointer to hover, on a touch screen, they all show.
          & > :global(.modal__control:not(.modal__control--close)) {
            opacity: 0;

            transition-duration: 0.2s;
            transition-property: opacity;

            @media (hover: none) {
              opacity: 1;
            }
          }
        }

        // Reaching a little below the head, so coming close counts.
        padding-bottom: 8px;
        margin-bottom: -8px;

        &:hover,
        &:focus-within {
          #{$root}__controls > :global(.modal__control) {
            opacity: 1;
          }
        }
      }

      #{$root}__body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        scrollbar-width: thin;

        display: flex;
        flex-direction: column;

        // Room below the last field for its focus ring, which the scrolling would cut off; the foot gives it back.
        padding: $spacing $spacing $focus-room $spacing;

        @include scroll-fade;
      }

      #{$root}__foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: $spacing;

        padding: $spacing - $focus-room $spacing $spacing;
      }
    }
  }
</style>
