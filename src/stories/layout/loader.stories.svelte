<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Loader from "~/lib/components/layout/loader.svelte";



  const { Story } = defineMeta({
    title: "Layout/Loader",
    component: Loader,
    args: { loading: true },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="story-popup">
    <Loader {...args}>
      <p>Loaded!</p>
    </Loader>
  </div>
{/snippet}

<Story name="Default" {template} />
<Story name="Custom Text" args={{ text: "Custom loading message..." }} {template} />
<Story name="Loaded" args={{ loading: false }} {template} />
