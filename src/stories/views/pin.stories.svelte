<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import PinPrompt from "~/lib/components/views/pin-prompt.svelte";



  const { Story } = defineMeta({
    title: "Views/Pin Prompt",
    component: PinPrompt,
    parameters: {
      docs: { description: { component: "Asks for the PIN before a sensitive clip is shown, copied or edited. In this story, the PIN is 1234." } },
    },
    args: {
      onsubmit: fn(async (pin: string) => pin === "1234"),
      oncancel: fn(),
    },
  });
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <PinPrompt {...args} />
    </div>
  {/snippet}
</Story>
