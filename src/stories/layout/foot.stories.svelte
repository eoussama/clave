<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Foot from "~/lib/components/layout/foot.svelte";



  const { Story } = defineMeta({
    title: "Layout/Foot",
    component: Foot,
    args: { version: "0.1.0" },
  });
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <Foot {...args} />
    </div>
  {/snippet}
</Story>
