<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Toggle from "~/lib/components/controls/toggle.svelte";



  const { Story } = defineMeta({
    title: "Controls/Toggle",
    component: Toggle,
    args: { ontoggle: fn() },
  });
</script>

<Story name="Default" />
<Story name="Label" args={{ label: "Default" }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
<Story name="Readonly" args={{ label: "Readonly", readonly: true, value: true }} />
