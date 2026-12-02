<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import { parseBackup } from "~/lib/clips/backup";
  import ImportView from "~/lib/components/views/import-view.svelte";



  const { Story } = defineMeta({
    title: "Views/Import",
    component: ImportView,
    parameters: {
      layout: "fullscreen",
      docs: { description: { component: "The import page, opened in a tab from the settings. Pick or drop a Clave or Swift TODO backup to see the preview." } },
    },
    args: {
      parse: (text: string) => parseBackup(text),
      onimport: fn(async preview => ({ added: preview.clips.length, skipped: 0, removed: 0 })),
    },
  });
</script>

<Story name="Default" />
