<script module lang="ts">
  // The open dialogs, the last on top: only the top one answers Escape and Tab.
  const stack: Array<string> = [];
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TFlip } from "../flip";

  import { onMount, tick } from "svelte";
  import { fade } from "svelte/transition";
  import { i18n } from "#i18n";

  import { firstField, trapTab } from "../../focus";
  import { overlayDelay } from "../../motion";
  import Button from "../controls/button.svelte";
  import { FADE_IN, NO_FLIP } from "../flip";
  import Tip from "../layout/tip.svelte";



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
    /** The outgoing half of a crossfade with what opened the modal. */
    send?: TFlip;
    /** The incoming half of a crossfade with what opened the modal; without one, it fades in. */
    receive?: TFlip;
    /** Pairs the modal with what opened it in the crossfade. */
    flipKey?: string;
  };

  const { title, onclose, controls, children, foot, send = NO_FLIP, receive = FADE_IN, flipKey = "" }: TProps = $props();

  const uid = $props.id();
  const titleId = `modal-title-${uid}`;

  let dialog = $state<HTMLElement>();
  // It waits for the overlay to slide in, unseen; clicks pass it by until it's there.
  let entering = $state(true);

  // Focus moves into the dialog, on its first field when there is one, and
  // back to where it was once the dialog closes (if that is still on the page).
  onMount(() => {
    const previous = document.activeElement;

    stack.push(uid);
    void tick().then(() => (dialog === undefined ? undefined : (firstField(dialog) ?? dialog).focus()));

    return () => {
      leave();

      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus();
      }
    };
  });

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
    out:send|global={{ key: flipKey }}
    in:receive|global={{ key: flipKey, delay: overlayDelay() }}
  >
    <div class="modal__head">
      <h2 class="modal__title" id={titleId}>{title}</h2>

      <div class="modal__controls">
        {@render controls?.()}

        <div class="modal__control modal__control--close" in:fade={{ duration: 200 }}>
          <Tip message={i18n.t("common.close")} position="top">
            <Button ripple icon="close" ariaLabel={i18n.t("common.close")} size="small" variant="fill" color="primary" onclick={() => onclose?.()} />
          </Tip>
        </div>
      </div>
    </div>

    <div class="modal__body">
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

  .modal {
    $root: &;

    z-index: 10;
    position: relative;

    display: flex;
    align-items: center;
    justify-content: center;

    width: 85%;
    height: 100%;

    margin: auto;
    max-width: 350px;

    &__element {
      $spacing: 16px;

      @include card;

      box-shadow: var(--card-shadow), 0 0 24px 0 var(--shadow-color);

      display: flex;
      flex-direction: column;

      width: 100%;
      height: auto;
      max-height: calc(100% - 2 * var(--spacing-padding));

      outline: none;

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
          margin-left: auto;

          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
        }
      }

      #{$root}__body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        scrollbar-width: thin;

        display: flex;
        flex-direction: column;

        padding: $spacing $spacing 0 $spacing;
      }

      #{$root}__foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: $spacing;

        padding: $spacing;
      }
    }
  }
</style>
