<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Tags from "~/lib/components/controls/tags.svelte";



  const { Story } = defineMeta({
    title: "Controls/Tags",
    component: Tags,
    args: { value: ["orange", "apple", "banana", "grape"] },
  });
</script>

<Story name="Default" args={{ label: "Default" }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
<Story name="Readonly" args={{ label: "Readonly", readonly: true }} />
