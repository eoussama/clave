<script lang="ts">
  import type { TBackupPreview } from "~/lib/clips/backup";
  import type { TImportMode } from "~/lib/clips/repository";

  import { browser } from "wxt/browser";

  import { parseBackup } from "~/lib/clips/backup";
  import { ClipStore } from "~/lib/clips/clips.svelte";
  import { createClipRepository } from "~/lib/clips/sync-repository";
  import ImportView from "~/lib/components/views/import-view.svelte";



  const store = new ClipStore(createClipRepository(), { session: browser.storage.session });
</script>

<ImportView
  parse={text => parseBackup(text)}
  onimport={async (preview: TBackupPreview, mode: TImportMode) => store.importClips(preview.clips, mode)}
/>
