<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Tag from "~/lib/components/controls/tag.svelte";



  const { Story } = defineMeta({
    title: "Controls/Tag",
    component: Tag,
    args: { onremove: fn() },
  });
</script>

<Story name="Default" args={{ tag: "default" }} />
<Story name="Long" args={{ tag: "a tag long enough to need a tip" }} />
<Story name="Disabled" args={{ tag: "disabled", disabled: true }} />
<Story name="Readonly" args={{ tag: "readonly", readonly: true }} />
