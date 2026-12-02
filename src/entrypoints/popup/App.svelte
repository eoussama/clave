<script lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";
  import type { TInteraction } from "~/lib/components/types";

  import { onMount, tick } from "svelte";
  import { browser } from "wxt/browser";
  import { i18n } from "#i18n";

  import { copyText } from "~/lib/clipboard";
  import { ClipStore } from "~/lib/clips/clips.svelte";
  import { createClipRepository } from "~/lib/clips/sync-repository";
  import Action from "~/lib/components/controls/action.svelte";
  import { createFlip, NEW_CLIP_KEY } from "~/lib/components/flip";
  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Loader from "~/lib/components/layout/loader.svelte";
  import ClipDetail from "~/lib/components/views/clip/clip-detail.svelte";
  import ClipList from "~/lib/components/views/clip/clip-list.svelte";
  import Overlay from "~/lib/components/views/overlay.svelte";



  const store = new ClipStore(createClipRepository());
  const version = browser.runtime.getManifest().version;

  let selectedClip = $state<TClip | null>(null);
  let modalVisible = $state(false);
  let modalMode = $state<TInteraction>("view");
  let highlightId = $state<string | null>(null);
  // Read out by screen readers when it changes.
  let announcement = $state("");
  let highlightTimer: ReturnType<typeof setTimeout> | undefined;
  // Where focus goes once the detail closes: a clip's row, or the new clip action.
  let focusTarget: string | null = null;

  /** How long a clip just saved stays highlighted. */
  const HIGHLIGHT_MS = 2_000;

  const [send, receive] = createFlip();

  onMount(() => {
    let stop: (() => void) | undefined;

    void store.start().then(unsubscribe => (stop = unsubscribe));

    return () => stop?.();
  });

  /**
   * Opens a clip.
   *
   * @param clip The clip to show.
   */
  function onView(clip: TClip): void {
    selectedClip = clip;
    focusTarget = clip.id;
    modalMode = "view";
    modalVisible = true;
  }

  /**
   * Copies a clip's content to the clipboard.
   *
   * @param clip The clip to copy.
   */
  function onCopy(clip: TClip): void {
    void copyText(clip.content).then((copied) => {
      announcement = i18n.t(copied ? "announce.copied" : "announce.copyFailed");
    });
  }

  /** Opens an empty clip to fill in. */
  function onCreate(): void {
    selectedClip = null;
    focusTarget = null;
    modalMode = "creation";
    modalVisible = true;
  }

  /**
   * Deletes the open clip, then closes it.
   *
   * @returns Once deleted.
   */
  async function onDelete(): Promise<void> {
    if (selectedClip !== null) {
      await store.remove(selectedClip.id);
      announcement = i18n.t("announce.deleted");
    }

    focusTarget = null;
    onClose();
  }

  /** Closes the open clip, and puts focus back on its row (or on the new clip action). */
  function onClose(): void {
    modalVisible = false;

    void tick().then(() => {
      const row = focusTarget === null ? null : document.querySelector<HTMLElement>(`[data-clip-id="${focusTarget}"] .clip__open`);

      (row ?? document.querySelector<HTMLElement>(".add__box"))?.focus();
    });
  }

  /**
   * Saves the open clip: a new one, or changes to the selected one.
   *
   * @param fields The clip's fields.
   * @returns Once saved.
   */
  async function onSave(fields: TClipFields): Promise<void> {
    if (selectedClip === null) {
      const clip = await store.add(fields);

      clearTimeout(highlightTimer);
      highlightId = clip.id;
      focusTarget = clip.id;
      highlightTimer = setTimeout(() => (highlightId = null), HIGHLIGHT_MS);
      announcement = i18n.t("announce.saved");
    }
    else {
      await store.update(selectedClip.id, fields);
      announcement = i18n.t("announce.updated");
    }
  }
</script>

<div class="root">
  <Loader loading={!store.ready}>
    <Head />

    <main class="body">
      <div class="home">
        <div class="home__head">
          {#if !modalVisible}
            <div class="add-wrapper" out:send={{ key: NEW_CLIP_KEY, duration: 400 }} in:receive={{ key: NEW_CLIP_KEY, duration: 400 }}>
              <Action icon="add" shine ripple label={i18n.t("action.newClip")} onclick={onCreate} />
            </div>
          {/if}
        </div>

        <div class="home__content">
          <ClipList
            clips={store.clips}
            openId={modalVisible ? selectedClip?.id ?? null : null}
            onview={onView}
            oncopy={onCopy}
            {send}
            {receive}
            highlight={highlightId}
          />
        </div>
      </div>

      {#if modalVisible}
        <Overlay block>
          <ClipDetail {receive} {send} bind:mode={modalMode} clip={selectedClip} onsave={onSave} onclose={onClose} ondelete={() => void onDelete()} />
        </Overlay>
      {/if}
    </main>
  </Loader>

  <Foot {version} />

  <div class="sr-only" role="status" aria-live="polite">{announcement}</div>
</div>

<style lang="scss">
  .root {
    position: relative;

    width: 100%;
    height: 100%;

    display: flex;
    flex-direction: column;

    .body {
      flex: 1;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 60px);

      padding: var(--spacing-padding);
    }
  }

  .home {
    $head-height: 50px;

    width: 100%;
    height: 100%;

    &__head {
      height: $head-height;
    }

    &__content {
      width: 100%;
      height: 100%;

      margin-top: var(--spacing-padding);
      max-height: calc(100% - $head-height);
    }
  }

</style>
