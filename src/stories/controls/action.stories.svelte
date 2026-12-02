<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Action from "~/lib/components/controls/action.svelte";



  const { Story } = defineMeta({
    title: "Controls/Action",
    component: Action,
    args: { onclick: fn() },
    argTypes: {
      icon: { control: "select", options: [null, "add", "search", "sync"] },
    },
  });
</script>

<Story name="Default" args={{ label: "Default" }} />
<Story name="Icon" args={{ label: "Icon", icon: "add" }} />
<Story name="Shine" args={{ label: "Shine", shine: true }} />
<Story name="Ripple" args={{ label: "Ripple", ripple: true }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
