<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Shortcuts from "~/lib/components/views/shortcuts.svelte";



  const { Story } = defineMeta({
    title: "Views/Shortcuts",
    component: Shortcuts,
    args: { onclose: fn() },
  });
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <Shortcuts {...args} />
    </div>
  {/snippet}
</Story>

<Story name="Without a browser shortcut" args={{ openKeys: [] }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Shortcuts {...args} />
    </div>
  {/snippet}
</Story>
