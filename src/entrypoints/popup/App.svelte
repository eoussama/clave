<script lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";
  import type { TInteraction } from "~/lib/components/types";

  import { onMount } from "svelte";
  import { crossfade, fade } from "svelte/transition";
  import { browser } from "wxt/browser";
  import { i18n } from "#i18n";

  import { copyText } from "~/lib/clipboard";
  import { ClipStore } from "~/lib/clips/clips.svelte";
  import { createClipRepository } from "~/lib/clips/sync-repository";
  import Action from "~/lib/components/controls/action.svelte";
  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Loader from "~/lib/components/layout/loader.svelte";
  import ClipDetail from "~/lib/components/views/clip/clip-detail.svelte";
  import ClipList from "~/lib/components/views/clip/clip-list.svelte";



  const store = new ClipStore(createClipRepository());
  const version = browser.runtime.getManifest().version;

  let selectedClip = $state<TClip | null>(null);
  let modalVisible = $state(false);
  let modalMode = $state<TInteraction>("view");
  let unfocus = $state(false);

  const [send, receive] = crossfade({
    duration: distance => Math.sqrt(distance * 200),
  });

  onMount(() => {
    let stop: (() => void) | undefined;

    void store.start().then(unsubscribe => (stop = unsubscribe));

    return () => stop?.();
  });

  // The list stays behind the modal until it has finished closing.
  $effect(() => {
    if (modalVisible) {
      unfocus = true;

      return;
    }

    const timer = setTimeout(() => (unfocus = false), 400);

    return () => clearTimeout(timer);
  });

  /**
   * Opens a clip.
   *
   * @param clip The clip to show.
   */
  function onView(clip: TClip): void {
    selectedClip = clip;
    modalMode = "view";
    modalVisible = true;
  }

  /**
   * Copies a clip's content to the clipboard.
   *
   * @param clip The clip to copy.
   */
  function onCopy(clip: TClip): void {
    void copyText(clip.content);
  }

  /** Opens an empty clip to fill in. */
  function onCreate(): void {
    selectedClip = null;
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
    }

    modalVisible = false;
  }

  /** Closes the open clip. */
  function onClose(): void {
    modalVisible = false;
  }

  /**
   * Saves the open clip: a new one, or changes to the selected one.
   *
   * @param fields The clip's fields.
   * @returns Once saved.
   */
  async function onSave(fields: TClipFields): Promise<void> {
    if (selectedClip === null) {
      await store.add(fields);
    }
    else {
      await store.update(selectedClip.id, fields);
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
            <div class="add-wrapper" out:send={{ key: "clipflip", duration: 400 }} in:receive={{ key: "clipflip", duration: 400 }}>
              <Action icon="add" shine ripple label={i18n.t("action.newClip")} onclick={onCreate} />
            </div>
          {/if}
        </div>

        <div class="home__content">
          {#if !modalVisible}
            <ClipList clips={store.clips} unfocused={unfocus} onview={onView} oncopy={onCopy} />
          {/if}
        </div>
      </div>

      {#if modalVisible}
        <div class="overlay" in:fade={{ duration: 200 }} out:fade={{ duration: 200 }}>
          <ClipDetail {receive} {send} bind:mode={modalMode} clip={selectedClip} onsave={onSave} onclose={onClose} ondelete={() => void onDelete()} />
        </div>
      {/if}
    </main>
  </Loader>

  <Foot {version} />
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

  .overlay {
    z-index: 10;

    position: absolute;
    left: 0;
    top: 0;

    width: 100%;
    height: 100%;

    backdrop-filter: blur(8px);
    background-color: rgba(var(--color-secondary-rgb), 0.4);
  }
</style>
