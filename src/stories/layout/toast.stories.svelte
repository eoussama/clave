<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Toast from "~/lib/components/layout/toast.svelte";



  const { Story } = defineMeta({
    title: "Layout/Toast",
    component: Toast,
    parameters: {
      docs: {
        description: {
          component: "Says what just happened, at the bottom of the popup, for a few seconds (longer while the pointer is on it), with a way to undo it.",
        },
      },
    },
    args: { ondismiss: fn(), onaction: fn(), duration: 600_000 },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="frame">
    <Toast message="" ondismiss={() => {}} {...args} />
  </div>
{/snippet}

<Story name="Undo" args={{ message: "Clip deleted", action: "Undo" }} {template} />
<Story name="Message" args={{ message: "Pinned to the top" }} {template} />

<style lang="scss">
  .frame {
    position: relative;

    width: 380px;
    height: 120px;
  }
</style>
