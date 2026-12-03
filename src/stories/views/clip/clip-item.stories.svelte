<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import ClipItem from "~/lib/components/views/clip/clip-item.svelte";

  import { DOCUMENT, makeClip, SCREENSHOT } from "../../fixtures";



  const { Story } = defineMeta({
    title: "Views/Clip/Item",
    component: ClipItem,
    args: { clip: makeClip(), onview: fn(), oncopy: fn(), onreveal: fn(async () => true) },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="frame">
    <ClipItem clip={makeClip()} {...args} />
  </div>
{/snippet}

<Story name="Default" {template} />
<Story name="Untitled" args={{ clip: makeClip({ title: "", tags: [] }) }} {template} />
<Story name="Many tags" args={{ clip: makeClip({ tags: ["work", "email", "contact", "personal", "urgent"] }) }} {template} />
<Story name="Sensitive" args={{ clip: makeClip({ title: "Wi-Fi", content: "correct-horse-battery-staple", tags: ["password"], sensitive: true }) }} {template} />
<Story name="Just saved" args={{ highlighted: true }} {template} />
<Story name="Link" args={{ clip: makeClip({ title: "", content: "https://github.com/eoussama/clave", tags: ["link"] }) }} {template} />
<Story name="Email" args={{ clip: makeClip({ title: "Work email", content: "oussama@example.com", tags: ["email"] }) }} {template} />
<Story name="Number" args={{ clip: makeClip({ title: "Phone", content: "+212 600 000 000", tags: ["number"] }) }} {template} />
<Story name="Password, not hidden" args={{ clip: makeClip({ title: "Router", content: "Tr0ub4dor&3", tags: ["password"] }) }} {template} />
<Story name="Screenshot" args={{ clip: SCREENSHOT }} {template} />
<Story name="File" args={{ clip: DOCUMENT }} {template} />

<style lang="scss">
  .frame {
    width: 360px;
  }
</style>
