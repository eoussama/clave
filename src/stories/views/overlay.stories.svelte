<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Overlay from "~/lib/components/views/overlay.svelte";



  const { Story } = defineMeta({
    title: "Views/Overlay",
    component: Overlay,
    args: { block: true },
  });
</script>

<script lang="ts">
  let visible = $state(true);
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="root">
      <p class="main">lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et</p>

      <Overlay {...args}>
        <div class="content">Content</div>
      </Overlay>
    </div>
  {/snippet}
</Story>

<Story name="Toggleable">
  {#snippet template(args)}
    <div class="root">
      <p class="main">lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et</p>

      <button type="button" class="toggle" onclick={() => (visible = !visible)}>Toggle Overlay</button>

      {#if visible}
        <Overlay {...args}>
          <div class="content">
            Content
            <button type="button" onclick={() => (visible = false)}>X</button>
          </div>
        </Overlay>
      {/if}
    </div>
  {/snippet}
</Story>

<style lang="scss">
  .root {
    padding: 8px;
    overflow: hidden;
    position: relative;

    width: 250px;
    height: 250px;

    border-radius: 8px;
    border: 1px dashed #dddddd;

    .content {
      display: flex;
      padding: 20px;

      border-radius: 8px;
      border: 2px dashed #dddddd;
      background-color: rgba(255, 255, 255, 0.87);

      top: 50%;
      left: 50%;
      position: absolute;
      transform: translate(-50%, -50%);
    }
  }
</style>
