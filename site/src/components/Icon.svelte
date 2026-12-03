<script lang="ts">
  import type { TIconName } from "../icons";

  import { ICONS } from "../icons";



  type TProps = {
    /** Which icon to draw. */
    name: TIconName;
  };

  const { name }: TProps = $props();

  const icon = $derived(ICONS[name]);
</script>

<svg viewBox={icon.viewBox} aria-hidden="true" focusable="false"><path d={icon.path} /></svg>
