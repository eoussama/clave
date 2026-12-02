<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Check from "~/lib/components/controls/check.svelte";



  const { Story } = defineMeta({
    title: "Controls/Check",
    component: Check,
    args: { oncheck: fn() },
  });
</script>

<Story name="Default" />
<Story name="Label" args={{ label: "Label" }} />
<Story name="Ripple" args={{ label: "Ripple", ripple: true }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
<Story name="Readonly" args={{ label: "Readonly", readonly: true, value: true }} />
