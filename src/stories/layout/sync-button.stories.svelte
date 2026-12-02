<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import SyncButton from "~/lib/components/layout/sync-button.svelte";



  const { Story } = defineMeta({
    title: "Layout/Sync Button",
    component: SyncButton,
    args: { status: { mode: "sync", pending: 0 }, syncing: false, onsync: fn() },
  });
</script>

<Story name="Synced" />
<Story name="Waiting" args={{ status: { mode: "sync", pending: 3 } }} />
<Story name="Syncing" args={{ status: { mode: "sync", pending: 3 }, syncing: true }} />
<Story name="Sync off" args={{ status: { mode: "local", pending: 0 } }} />
