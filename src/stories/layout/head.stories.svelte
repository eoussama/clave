<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Button from "~/lib/components/controls/button.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Tip from "~/lib/components/layout/tip.svelte";



  const { Story } = defineMeta({
    title: "Layout/Head",
    component: Head,
  });

  const onsettings = fn();
  const onshortcuts = fn();
</script>

<Story name="Default">
  {#snippet template()}
    <div class="story-popup">
      <Head />
    </div>
  {/snippet}
</Story>

<Story name="With controls">
  {#snippet template()}
    <div class="story-popup">
      <Head>
        {#snippet controls()}
          <Tip message="Settings" position="left">
            <Button icon="settings" ariaLabel="Settings" size="small" variant="fill" color="primary" onclick={onsettings} />
          </Tip>
          <Tip message="Keyboard shortcuts" position="left">
            <Button icon="keyboard" ariaLabel="Keyboard shortcuts" size="small" variant="fill" color="primary" onclick={onshortcuts} />
          </Tip>
        {/snippet}
      </Head>
    </div>
  {/snippet}
</Story>
