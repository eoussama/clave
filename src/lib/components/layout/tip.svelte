<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TTipPosition } from "../types";

  import { fly } from "svelte/transition";



  type TProps = {
    /** The text to show. */
    message: string;
    disabled?: boolean;
    position?: TTipPosition;
    /** The element the tip describes. */
    children?: Snippet;
  };

  const { message, disabled = false, position = "top", children }: TProps = $props();

  let hovered = $state(false);

  const OFFSET = 5;

  // The tip slides in from the side it shows on.
  const TRANSITIONS: Record<TTipPosition, { x?: number; y?: number }> = {
    left: { x: OFFSET },
    right: { x: -OFFSET },
    top: { y: OFFSET },
    bottom: { y: -OFFSET },
    topleft: { x: OFFSET, y: OFFSET },
    topright: { x: -OFFSET, y: OFFSET },
    bottomleft: { x: OFFSET, y: -OFFSET },
    bottomright: { x: -OFFSET, y: -OFFSET },
  };
</script>

<span class="tip tip--{position}" class:tip--disabled={disabled}>
  <span
    role="presentation"
    class="tip__element"
    onmouseenter={() => (hovered = true)}
    onmouseleave={() => (hovered = false)}
    onfocusin={() => (hovered = true)}
    onfocusout={() => (hovered = false)}
  >
    {@render children?.()}
  </span>

  {#if message.length > 0 && hovered && !disabled}
    <div class="tip__box" role="tooltip" transition:fly={{ ...TRANSITIONS[position], duration: 200 }}>
      <p class="tip__message">{message}</p>
    </div>
  {/if}
</span>

<style lang="scss">
  .tip {
    $root: &;

    --tip-bg-color: hsl(var(--color-secondary-hsl), var(--l95));
    --tip-text-color: var(--color-primary-text);

    position: relative;

    display: inline-flex;
    align-items: center;
    justify-content: center;

    // No cursor of its own: what it wraps (a button) sets one.
    &__element {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    &__box {
      z-index: 1;
      position: absolute;

      max-width: 200px;
      width: max-content;

      padding: 4px;
      border-radius: 4px;
      box-shadow: 1px 1px 2px 0 rgba(var(--color-primary-rgb), 0.2);

      color: var(--tip-text-color);
      background-color: var(--tip-bg-color);

      #{$root}__message {
        margin: 0;
        padding: 0;

        font-size: 12px;
        font-weight: var(--font-weight-light);
      }
    }

    &--left &__box {
      bottom: 50%;
      right: calc(100% + 5px);
      transform: translateY(50%);
    }

    &--right &__box {
      bottom: 50%;
      left: calc(100% + 5px);
      transform: translateY(50%);
    }

    &--top &__box {
      left: 50%;
      bottom: calc(100% + 5px);
      transform: translateX(-50%);
    }

    &--bottom &__box {
      left: 50%;
      top: calc(100% + 5px);
      transform: translateX(-50%);
    }

    &--topleft &__box {
      left: 0;
      bottom: calc(100% + 5px);
    }

    &--topright &__box {
      right: 0;
      bottom: calc(100% + 5px);
    }

    &--bottomleft &__box {
      left: 0;
      top: calc(100% + 5px);
    }

    &--bottomright &__box {
      right: 0;
      top: calc(100% + 5px);
    }

    &--disabled &__element {
      cursor: default;
    }
  }
</style>
