<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Input from "~/lib/components/controls/input.svelte";



  const { Story } = defineMeta({
    title: "Controls/Input",
    component: Input,
    args: { onkeyup: fn() },
    argTypes: {
      type: { control: "select", options: ["text", "password", "email", "number", "editor"] },
    },
  });
</script>

<Story name="Default" args={{ label: "Default" }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
<Story name="Readonly" args={{ label: "Readonly", readonly: true, value: "Read only" }} />
<Story name="Editor" args={{ label: "Editor", type: "editor" }} />
<Story name="Error" args={{ label: "Error", error: true, errorMsg: "This is an error!" }} />
