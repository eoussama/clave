<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Settings from "~/lib/components/views/settings.svelte";



  const { Story } = defineMeta({
    title: "Views/Settings",
    component: Settings,
    parameters: {
      docs: { description: { component: "The settings: the PIN that guards sensitive clips. In this story, the current PIN is 1234." } },
    },
    args: {
      pinSet: false,
      onsetpin: fn(async (_pin: string, current: string) => current === "" || current === "1234"),
      onremovepin: fn(async (current: string) => current === "1234"),
      onresetpin: fn(async () => {}),
      onclose: fn(),
    },
  });
</script>

<Story name="No PIN">
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>

<Story name="PIN set" args={{ pinSet: true }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>
