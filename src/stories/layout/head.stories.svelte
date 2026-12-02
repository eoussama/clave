<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Head from "~/lib/components/layout/head.svelte";



  const { Story } = defineMeta({
    title: "Layout/Head",
    component: Head,
  });
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <Head {...args} />
    </div>
  {/snippet}
</Story>
