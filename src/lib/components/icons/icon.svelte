<script lang="ts">
  import type { TIconName } from "./icons";

  import { ICONS } from "./icons";



  type TProps = {
    /** Which icon to draw. */
    name: TIconName;
  };

  const { name }: TProps = $props();

  const icon = $derived(ICONS[name]);
</script>

<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox={icon.viewBox} aria-hidden="true" focusable="false">
  <path d={icon.path} />
</svg>

<style lang="scss">
  .icon {
    stroke: currentColor;
    fill: currentColor;
    stroke-width: 0;

    width: 100%;
    height: auto;
    max-height: 100%;
  }
</style>
