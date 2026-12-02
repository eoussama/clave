<script lang="ts">
  import type { TClip } from "../../../clips/model";
  import type { TFlip } from "../../flip";

  import { slide } from "svelte/transition";
  import { i18n } from "#i18n";

  import { matchesSearch, searchClips } from "../../../clips/search";
  import Empty from "../empty.svelte";
  import ClipItem from "./clip-item.svelte";
  import ClipSearch from "./clip-search.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** The clip open in its detail: its row steps out to morph into the detail. */
    openId?: string | null;
    /** Called when a clip is opened. */
    onview?: (clip: TClip) => void;
    /** Called when a clip's content should be copied. */
    oncopy?: (clip: TClip) => void;
    /** Asks for the PIN before sensitive content is shown or copied. */
    onreveal?: () => Promise<boolean>;
    /** The outgoing half of the crossfade from a row into its clip's detail. */
    send?: TFlip;
    /** The incoming half of the crossfade from a clip's detail back into its row. */
    receive?: TFlip;
    /** The ID of a clip just saved, brought into view and flashed. */
    highlight?: string | null;
  };

  const { clips, openId = null, onview, oncopy, onreveal, send, receive, highlight = null }: TProps = $props();

  let searchTerm = $state("");

  const filteredClips = $derived(searchClips(clips, searchTerm));
  const shownClips = $derived(filteredClips.filter(clip => clip.id !== openId));

  // A clip just saved that the current search would hide: clear the search so it shows.
  $effect(() => {
    const saved = clips.find(clip => clip.id === highlight);

    if (saved !== undefined && !matchesSearch(saved, searchTerm)) {
      searchTerm = "";
    }
  });
</script>

<div class="clips">
  <Empty empty={clips.length === 0}>
    {#snippet note()}
      <div class="clips-empty">
        <div class="clips-empty__icon">
          <img src="/images/empty.svg" alt={i18n.t("list.emptyAlt")} />
        </div>

        <div class="clips-empty__message">
          <p class="clips-empty__title">{i18n.t("list.emptyTitle")}</p>
          <p class="clips-empty__hint">{i18n.t("list.emptyHint")} <kbd>Ctrl</kbd> + <kbd>V</kbd></p>
        </div>
      </div>
    {/snippet}

    {#snippet content()}
      <div class="clips-list">
        <div class="clips-search">
          <ClipSearch bind:value={searchTerm} />
        </div>

        <ul class="clips-items" aria-label={i18n.t("list.label")}>
          {#each shownClips as clip (clip.id)}
            <li class="clips-item" in:slide out:slide>
              <ClipItem {clip} {onview} {oncopy} {onreveal} {send} {receive} highlighted={clip.id === highlight} />
            </li>
          {/each}

          {#if filteredClips.length === 0}
            <li class="clips-item clips-item--none">{i18n.t("list.noMatch")}</li>
          {/if}
        </ul>
      </div>
    {/snippet}
  </Empty>
</div>

<style lang="scss">
  .clips {
    $root: &;
    $border-color: hsl(var(--color-primary-hsl), var(--l95));

    width: 100%;
    height: 100%;

    // On the same card as the list, so the popup keeps its shape before the first clip.
    &-empty {
      display: flex;
      align-items: center;
      flex-direction: column;
      justify-content: center;

      height: calc(100% - 12px);
      padding: 32px;

      text-align: center;
      border-radius: var(--radius-l);
      border: 1px solid var(--card-border);
      background-color: var(--surface);
      box-shadow: var(--card-shadow);

      &__message {
        margin-top: 20px;
      }

      &__title {
        font-size: 15px;
        color: var(--color-text);
        font-weight: var(--font-weight-bold);
      }

      &__hint {
        margin-top: 4px;

        font-size: 13px;
        color: var(--color-text-muted);
        font-weight: var(--font-weight-regular);
      }

      &__icon {
        width: 100px;

        img {
          width: 100%;
        }
      }
    }

    &-list {
      display: flex;
      flex-direction: column;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 12px);

      overflow: hidden;
      border-radius: var(--radius-l);
      border: 1px solid var(--card-border);
      background-color: var(--surface);
      box-shadow: var(--card-shadow);
    }

    &-search {
      flex-shrink: 0;

      background-color: var(--surface);
    }

    &-items {
      flex: 1;
      min-height: 0;
      overflow: auto;

      scrollbar-width: thin;
      scrollbar-color: hsl(var(--color-primary-hsl), var(--l80)) transparent;

      margin: 0;
      padding: 0;
      list-style-type: none;
    }

    &-item {
      &--none {
        padding: var(--spacing-padding);

        text-align: center;
        font-size: 12px;
        color: var(--color-primary-text);
      }

      &:not(:last-of-type) {
        border-bottom: 1px solid $border-color;
      }
    }
  }
</style>
