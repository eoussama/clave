<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TFlip } from "../flip";

  import { fade } from "svelte/transition";
  import { i18n } from "#i18n";

  import Button from "../controls/button.svelte";
  import { NO_FLIP } from "../flip";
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
    /** The incoming half of a crossfade with what opened the modal. */
    receive?: TFlip;
    /** Pairs the modal with what opened it in the crossfade. */
    flipKey?: string;
  };

  const { title, onclose, controls, children, foot, send = NO_FLIP, receive = NO_FLIP, flipKey = "" }: TProps = $props();
</script>

<div class="modal">
  <div class="modal__element" out:send|global={{ key: flipKey, duration: 400 }} in:receive|global={{ key: flipKey, duration: 400 }}>
    <div class="modal__head">
      <h3 class="modal__title">{title}</h3>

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

      border-radius: 6px;
      background-color: #ffffff;
      box-shadow: 0 0 20px 0 rgba(0, 0, 0, 0.2);

      display: flex;
      flex-direction: column;

      width: 100%;
      height: auto;

      #{$root}__head {
        padding: $spacing $spacing 0 $spacing;

        display: flex;
        flex-direction: row;
        align-items: center;

        #{$root}__title {
          font-size: 16px;
          text-transform: capitalize;
          font-weight: var(--font-weight-bold);

          color: var(--color-primary);
        }

        #{$root}__controls {
          margin-left: auto;

          display: flex;
          align-items: center;
          justify-content: center;

          :global(.modal__control) {
            margin-left: 4px;
            display: inline-block;
          }
        }
      }

      #{$root}__body {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;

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
