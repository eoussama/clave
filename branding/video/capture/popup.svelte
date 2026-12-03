<script lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";
  import type { TSort, TTheme } from "~/lib/clips/settings";

  import { i18n } from "#i18n";

  import Button from "~/lib/components/controls/button.svelte";
  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import SyncButton from "~/lib/components/layout/sync-button.svelte";
  import Tip from "~/lib/components/layout/tip.svelte";
  import Home from "~/lib/components/views/home.svelte";

  import { scene, VERSION } from "./scene";



  let clips = $state<Array<TClip>>([...scene.clips]);
  let locked = $state(scene.locked);
  let sort = $state<TSort>(scene.sort);
  // (What the popup starts out showing: the page sets the scene, then mounts it afresh.)

  let helpOpen = $state(false);
  let settingsOpen = $state(false);
  let theme = $state<TTheme>("light");
  let created = 0;

  /**
   * Saves a new clip on top of the list.
   *
   * @param fields The clip's fields.
   * @returns The clip.
   */
  async function oncreate(fields: TClipFields): Promise<TClip> {
    const now = Date.now();
    const clip: TClip = { ...fields, id: `new${created++}`, createdAt: now, updatedAt: now, location: "sync", keepOnDevice: false, pending: false, pinned: false, order: null, usedAt: null, uses: 0, sealed: null, extra: {} };

    clips = [clip, ...clips];

    return clip;
  }
</script>

<!-- The popup as the extension puts it together (App.svelte), on the trailer's clips, without its store. -->
<div class="root">
  <Head>
    {#snippet controls()}
      <SyncButton status={{ mode: "sync", pending: 0 }} />

      <Tip message={i18n.t("settings.title")} position="left">
        <Button ripple icon="settings" ariaLabel={i18n.t("settings.title")} size="small" variant="fill" color="primary" onclick={() => (settingsOpen = true)} />
      </Tip>

      <Tip message={i18n.t("shortcuts.title")} position="left">
        <Button ripple icon="keyboard" ariaLabel={i18n.t("shortcuts.title")} size="small" variant="fill" color="primary" onclick={() => (helpOpen = true)} />
      </Tip>
    {/snippet}
  </Head>

  <main class="body">
    <Home
      bind:helpOpen
      bind:settingsOpen
      {clips}
      {locked}
      pinSet
      {sort}
      {theme}
      {oncreate}
      onupdate={async (id, patch) => {
        clips = clips.map(clip => (clip.id === id ? { ...clip, ...patch, updatedAt: Date.now() } : clip));
      }}
      ondelete={async (ids) => {
        const removed = clips.filter(clip => ids.includes(clip.id));

        clips = clips.filter(clip => !ids.includes(clip.id));

        return removed;
      }}
      onrestore={async (removed) => {
        clips = [...clips, ...removed];
      }}
      oncopy={() => {}}
      onsort={(picked) => {
        sort = picked;
      }}
      onreorder={async (orders) => {
        clips = clips.map(clip => (orders.has(clip.id) ? { ...clip, order: orders.get(clip.id) ?? null } : clip));
      }}
      onunlock={async (pin) => {
        locked = pin !== "1234";

        return !locked;
      }}
      ontheme={(picked) => {
        theme = picked;
      }}
    />
  </main>

  <Foot version={VERSION} />
</div>

<style lang="scss">
  .root {
    position: relative;

    display: flex;
    flex-direction: column;

    width: 100%;
    height: 100%;

    .body {
      flex: 1;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 60px);

      padding: var(--spacing-padding);
    }
  }
</style>
