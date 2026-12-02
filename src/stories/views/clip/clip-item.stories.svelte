<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import ClipItem from "~/lib/components/views/clip/clip-item.svelte";

  import { makeClip } from "../../fixtures";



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

<style lang="scss">
  .frame {
    width: 360px;
  }
</style>
