<script lang="ts">
  import type { Snippet } from "svelte";

  import { quadOut } from "svelte/easing";
  import { fly } from "svelte/transition";



  type TProps = {
    /** Covers and blocks what is underneath. */
    block?: boolean;
    /** What shows on top. */
    children?: Snippet;
  };

  const { block = false, children }: TProps = $props();

  /** How long each layer takes to slide, and the step between them, in milliseconds. */
  const LAYER_MS = 280;
  const STEP_MS = 50;

  /**
   * The slide of one background layer.
   *
   * @param delay How long the layer waits, when blocking.
   * @param entering Whether the layer comes in or goes out.
   * @returns The transition parameters.
   */
  function layer(delay: number, entering: boolean): { easing: (t: number) => number; delay: number; duration: number; y: string } {
    return {
      easing: quadOut,
      delay: block ? delay : 0,
      duration: LAYER_MS,
      y: entering ? "100%" : "-100%",
    };
  }
</script>

<div class="overlay" class:overlay--block={block}>
  <div class="overlay__backgrounds">
    <div class="overlay__background overlay__background--1" in:fly={layer(0, true)} out:fly={layer(STEP_MS * 2, false)}></div>
    <div class="overlay__background overlay__background--2" in:fly={layer(STEP_MS, true)} out:fly={layer(STEP_MS, false)}></div>
    <div class="overlay__background overlay__background--3" in:fly={layer(STEP_MS * 2, true)} out:fly={layer(0, false)}></div>
  </div>

  <!-- No fade of its own: what shows on top animates itself (the dialog morphs from what opened it). -->
  <div class="overlay__content">
    {@render children?.()}
  </div>
</div>

<style lang="scss">
  .overlay {
    $root: &;

    z-index: 10;
    pointer-events: none;

    position: absolute;
    top: 0;
    left: 0;

    width: 100%;
    height: 100%;

    margin: auto;

    &__backgrounds {
      top: 0;
      left: 0;
      position: absolute;

      width: 100%;
      height: 100%;

      opacity: 0;

      transition-duration: 0.2s;
      transition-property: opacity;

      #{$root}__background {
        top: 0;
        left: 0;
        position: absolute;

        width: 100%;
        height: 100%;

        backdrop-filter: blur(1px);

        &--1 {
          background-color: rgba(var(--color-primary-rgb), 0.2);
        }

        &--2 {
          background-color: rgba(var(--color-primary-rgb), 0.2);
        }

        &--3 {
          background-color: rgba(var(--color-secondary-rgb), 0.8);
        }
      }
    }

    &__content {
      z-index: 12;

      position: absolute;
      top: 0;
      left: 0;

      width: 100%;
      height: 100%;

      & > :global(*) {
        pointer-events: all;
      }
    }

    &--block {
      pointer-events: all;

      #{$root}__backgrounds {
        opacity: 1;
      }
    }
  }
</style>
