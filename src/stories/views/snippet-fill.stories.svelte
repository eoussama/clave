<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import SnippetFill from "~/lib/components/views/snippet-fill.svelte";



  const { Story } = defineMeta({
    title: "Views/Snippet Fill",
    component: SnippetFill,
    parameters: {
      docs: {
        description: {
          component: "A snippet's fields, asked for as it's copied: `{?Name}` becomes a field, while `{date}`, `{time}` and `{datetime}` fill themselves in. The preview shows what gets copied.",
        },
      },
    },
    args: { oncopy: fn(), onclose: fn() },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="story-popup">
    <SnippetFill text="" oncopy={() => {}} {...args} />
  </div>
{/snippet}

<Story name="Default" args={{ text: "Hi {?Name},\n\nThanks for your order from {date}. It ships to {?City} today.\n\nBest,\nOussama" }} {template} />
