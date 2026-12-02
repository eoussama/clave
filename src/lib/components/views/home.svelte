<script lang="ts">
  import type { TClip, TClipFields } from "../../clips/model";
  import type { TInteraction } from "../types";

  import { tick } from "svelte";
  import { i18n } from "#i18n";

  import Action from "../controls/action.svelte";
  import { createFlip, NEW_CLIP_KEY } from "../flip";
  import ClipDetail from "./clip/clip-detail.svelte";
  import ClipList from "./clip/clip-list.svelte";
  import Overlay from "./overlay.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** Saves a new clip. @returns the clip. */
    oncreate: (fields: TClipFields) => Promise<TClip>;
    /** Saves changes to a clip. */
    onupdate: (id: string, fields: TClipFields) => Promise<void>;
    /** Deletes a clip. */
    ondelete: (id: string) => Promise<void>;
    /** Copies a clip's content. */
    oncopy: (clip: TClip) => void;
  };

  const { clips, oncreate, onupdate, ondelete, oncopy }: TProps = $props();

  /** How long a clip just saved stays highlighted. */
  const HIGHLIGHT_MS = 2_000;

  const [send, receive] = createFlip();

  let selectedClip = $state<TClip | null>(null);
  let modalVisible = $state(false);
  let modalMode = $state<TInteraction>("view");
  let highlightId = $state<string | null>(null);
  let highlightTimer: ReturnType<typeof setTimeout> | undefined;
  // Where focus goes once the detail closes: a clip's row, or the new clip action.
  let focusTarget: string | null = null;
  let root = $state<HTMLElement>();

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

  /** Opens an empty clip to fill in. */
  function onCreate(): void {
    selectedClip = null;
    focusTarget = null;
    modalMode = "creation";
    modalVisible = true;
  }

  /** Closes the open clip, and puts focus back on its row (or on the new clip action). */
  function onClose(): void {
    modalVisible = false;

    void tick().then(() => {
      const row = focusTarget === null ? null : root?.querySelector<HTMLElement>(`[data-clip-id="${focusTarget}"] .clip__open`);

      (row ?? root?.querySelector<HTMLElement>(".add__box"))?.focus();
    });
  }

  /**
   * Deletes the open clip, then closes it.
   *
   * @returns Once deleted.
   */
  async function onDelete(): Promise<void> {
    if (selectedClip !== null) {
      await ondelete(selectedClip.id);
    }

    focusTarget = null;
    onClose();
  }

  /**
   * Saves the open clip: a new one, brought into view and flashed, or changes to the selected one.
   *
   * @param fields The clip's fields.
   * @returns Once saved.
   */
  async function onSave(fields: TClipFields): Promise<void> {
    if (selectedClip !== null) {
      await onupdate(selectedClip.id, fields);

      return;
    }

    const clip = await oncreate(fields);

    clearTimeout(highlightTimer);
    highlightId = clip.id;
    focusTarget = clip.id;
    highlightTimer = setTimeout(() => (highlightId = null), HIGHLIGHT_MS);
  }
</script>

<div class="home" bind:this={root}>
  <div class="home__head">
    {#if !modalVisible}
      <div class="add-wrapper" out:send={{ key: NEW_CLIP_KEY, duration: 400 }} in:receive={{ key: NEW_CLIP_KEY, duration: 400 }}>
        <Action icon="add" shine ripple label={i18n.t("action.newClip")} onclick={onCreate} />
      </div>
    {/if}
  </div>

  <div class="home__content">
    <ClipList
      {clips}
      openId={modalVisible ? selectedClip?.id ?? null : null}
      onview={onView}
      {oncopy}
      {send}
      {receive}
      highlight={highlightId}
    />
  </div>

  {#if modalVisible}
    <Overlay block>
      <ClipDetail {receive} {send} bind:mode={modalMode} clip={selectedClip} onsave={onSave} onclose={onClose} ondelete={() => void onDelete()} />
    </Overlay>
  {/if}
</div>

<style lang="scss">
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
