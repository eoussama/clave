<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import QrCode from "~/lib/components/views/qr-code.svelte";



  const { Story } = defineMeta({
    title: "Views/QR Code",
    component: QrCode,
    parameters: {
      docs: {
        description: {
          component: "A clip as a QR code, made on the device, to scan with a phone's camera. Text too long for one says so.",
        },
      },
    },
    args: { onclose: fn() },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="story-popup">
    <QrCode text="" {...args} />
  </div>
{/snippet}

<Story name="Default" args={{ text: "https://github.com/eoussama/clave", title: "Repo" }} {template} />
<Story name="Too long" args={{ text: "x".repeat(5_000) }} {template} />
