<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Tip from "~/lib/components/layout/tip.svelte";



  const { Story } = defineMeta({
    title: "Layout/Tip",
    component: Tip,
    argTypes: {
      position: { control: "select", options: ["top", "bottom", "left", "right", "topleft", "topright", "bottomleft", "bottomright"] },
    },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="content">
    <Tip message="" {...args}>Hover Me!</Tip>
  </div>
{/snippet}

<Story name="Default" args={{ message: "This is a tip!" }} {template} />
<Story name="Left" args={{ message: "On the left!", position: "left" }} {template} />
<Story name="Disabled" args={{ message: "Disabled a tip!", disabled: true }} {template} />

<style lang="scss">
  .content {
    width: 300px;
    height: 200px;

    display: flex;
    align-items: center;
    justify-content: center;

    border-radius: 4px;
    border: 1px dashed gray;
  }
</style>
