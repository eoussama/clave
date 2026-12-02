<script lang="ts">
  import type { TClip } from "../../../clips/model";
  import type { TFlip } from "../../flip";

  import { slide } from "svelte/transition";
  import { i18n } from "#i18n";

  import { searchClips } from "../../../clips/search";
  import Empty from "../empty.svelte";
  import ClipItem from "./clip-item.svelte";
  import ClipSearch from "./clip-search.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** Pushes the list behind an open modal. */
    unfocused?: boolean;
    /** Called when a clip is opened. */
    onview?: (clip: TClip) => void;
    /** Called when a clip's content should be copied. */
    oncopy?: (clip: TClip) => void;
    /** The outgoing half of the crossfade from a row into its clip's detail. */
    send?: TFlip;
    /** The incoming half of the crossfade from a clip's detail back into its row. */
    receive?: TFlip;
    /** The ID of a clip just saved, brought into view and flashed. */
    highlight?: string | null;
  };

  const { clips, unfocused = false, onview, oncopy, send, receive, highlight = null }: TProps = $props();

  let searchTerm = $state("");

  const filteredClips = $derived(searchClips(clips, searchTerm));
</script>

<div class="clips">
  <Empty empty={clips.length === 0}>
    {#snippet note()}
      <div class="clips-empty">
        <div class="clips-empty__icon">
          <img src="/images/empty.svg" alt={i18n.t("list.emptyAlt")} />
        </div>

        <div class="clips-empty__message">
          <p>{i18n.t("list.emptyTitle")}</p>
          <p>{i18n.t("list.emptyHint")} <kbd>Ctrl</kbd> + <kbd>V</kbd></p>
        </div>
      </div>
    {/snippet}

    {#snippet content()}
      <ul class="clips-list">
        <li class="clips-item clips-item--search" class:clips-item--unfocused={unfocused}>
          <ClipSearch bind:value={searchTerm} />
        </li>

        <div class="clips-items">
          {#each filteredClips as clip (clip.id)}
            <li class="clips-item" class:clips-item--unfocused={unfocused} in:slide out:slide>
              <ClipItem {clip} {onview} {oncopy} {send} {receive} highlighted={clip.id === highlight} />
            </li>
          {:else}
            <li class="clips-item clips-item--none">{i18n.t("list.noMatch")}</li>
          {/each}
        </div>
      </ul>
    {/snippet}
  </Empty>
</div>

<style lang="scss">
  .clips {
    $root: &;

    width: 100%;
    height: 100%;

    &-empty {
      display: flex;
      align-items: center;
      flex-direction: column;
      justify-content: center;

      padding: 40px;

      &__message {
        margin-top: 20px;
      }

      &__icon {
        width: 100px;

        img {
          width: 100%;
        }
      }
    }

    &-list {
      $border-color: hsl(var(--color-primary-hsl), 95%);

      margin: 0;
      padding: 0;
      list-style-type: none;

      border-radius: 5px;
      border: 1px solid $border-color;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 12px);

      #{$root}-items {
        overflow: auto;

        width: 100%;
        height: 100%;
        max-height: calc(100% - 42px);
      }

      #{$root}-item {
        &--search {
          top: 0;
          position: sticky;

          background-color: hsl(var(--color-primary-hsl), 97%);
        }

        &--none {
          padding: var(--spacing-padding);

          text-align: center;
          font-size: 12px;
          color: hsl(var(--color-primary-hsl), 70%);
        }

        &--unfocused {
          z-index: -1;
        }

        &:not(:last-of-type) {
          border-bottom: 1px solid $border-color;
        }
      }
    }
  }
</style>
