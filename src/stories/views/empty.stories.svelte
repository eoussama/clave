<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Empty from "~/lib/components/views/empty.svelte";



  const { Story } = defineMeta({
    title: "Views/Empty",
    component: Empty,
  });
</script>

<Story name="Default" args={{ empty: true }} />

<Story name="Custom" args={{ empty: true }}>
  {#snippet template(args)}
    <Empty {...args}>
      {#snippet note()}
        <p>Nothing here yet, come back later!</p>
      {/snippet}
    </Empty>
  {/snippet}
</Story>

<Story name="Content" args={{ empty: false }}>
  {#snippet template(args)}
    <Empty {...args}>
      {#snippet content()}
        <p>Something to show.</p>
      {/snippet}
    </Empty>
  {/snippet}
</Story>
