<script lang="ts">
  import type { TBackupPreview } from "~/lib/clips/backup";
  import type { TImportMode } from "~/lib/clips/repository";

  import { parseBackup } from "~/lib/clips/backup";
  import { createClipRepository } from "~/lib/clips/sync-repository";
  import ImportView from "~/lib/components/views/import-view.svelte";



  // The popup, if open, picks the imported clips up from the storage change.
  const repository = createClipRepository();
</script>

<ImportView
  parse={text => parseBackup(text)}
  onimport={async (preview: TBackupPreview, mode: TImportMode) => repository.importClips(preview.clips, mode)}
/>
