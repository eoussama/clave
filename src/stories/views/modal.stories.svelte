<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Button from "~/lib/components/controls/button.svelte";
  import Modal from "~/lib/components/views/modal.svelte";



  const { Story } = defineMeta({
    title: "Views/Modal",
    component: Modal,
    args: { title: "Modal", onclose: fn() },
  });
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <Modal {...args}>
        <p>The modal's content goes here.</p>

        {#snippet foot()}
          <Button variant="fill" color="primary" label="Done" />
        {/snippet}
      </Modal>
    </div>
  {/snippet}
</Story>
