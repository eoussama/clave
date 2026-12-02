<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import ClipList from "~/lib/components/views/clip/clip-list.svelte";

  import { CLIPS } from "../../fixtures";



  const { Story } = defineMeta({
    title: "Views/Clip/List",
    component: ClipList,
    args: { clips: CLIPS, onview: fn() },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="frame">
    <ClipList clips={CLIPS} {...args} />
  </div>
{/snippet}

<Story name="Default" {template} />
<Story name="Empty" args={{ clips: [] }} {template} />

<style lang="scss">
  .frame {
    width: 360px;
    height: 400px;
  }
</style>
