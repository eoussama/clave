<script lang="ts">
  import type { TShot } from "../shots";

  import { POPUP } from "../shots";



  type TProps = {
    /** The scene, in light and dark. */
    shot: TShot;
    /** What it shows; empty when it only decorates. */
    alt?: string;
    /** Loads it at once, for the first screen. */
    eager?: boolean;
  };

  const { shot, alt = "", eager = false }: TProps = $props();
</script>

<!-- The popup as the visitor's scheme would show it. -->
<picture>
  <source srcset={shot.dark} media="(prefers-color-scheme: dark)" />
  <img
    class="shot"
    src={shot.light}
    {alt}
    width={POPUP.width}
    height={POPUP.height}
    loading={eager ? "eager" : "lazy"}
    fetchpriority={eager ? "high" : "auto"}
    decoding="async"
  />
</picture>

<style>
  picture {
    display: contents;
  }

  .shot {
    width: 100%;
    height: auto;
    background: var(--canvas);
    border-radius: var(--radius-l);
  }
</style>
