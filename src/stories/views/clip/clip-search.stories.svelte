<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import ClipSearch from "~/lib/components/views/clip/clip-search.svelte";



  const { Story } = defineMeta({
    title: "Views/Clip/Search",
    component: ClipSearch,
    args: { onsearch: fn(), ondelete: fn(), oncheck: fn() },
  });
</script>

{#snippet template(args: Record<string, unknown>)}
  <div class="frame">
    <ClipSearch {...args} />
  </div>
{/snippet}

<Story name="Default" {template} />
<Story name="Delete" args={{ deleteCtrl: true }} {template} />
<Story name="Check" args={{ checkCtrl: true }} {template} />

<style lang="scss">
  .frame {
    width: 360px;
  }
</style>
