<script lang="ts">
  import type { Snippet } from "svelte";

  import { i18n } from "~/lib/i18n";



  type TProps = {
    /** Shows the note instead of the content. */
    empty?: boolean;
    /** What shows when there is nothing; defaults to a short note. */
    note?: Snippet;
    /** What shows when there is something. */
    content?: Snippet;
  };

  const { empty = false, note, content }: TProps = $props();
</script>

<div class="empty">
  {#if empty}
    <div class="empty__note">
      {#if note === undefined}
        {i18n.t("common.noContent")}
      {:else}
        {@render note()}
      {/if}
    </div>
  {:else}
    <div class="empty__content">
      {@render content?.()}
    </div>
  {/if}
</div>

<style lang="scss">
  .empty {
    width: 100%;
    height: 100%;

    &__note {
      width: 100%;
      height: 100%;

      text-align: center;

      font-weight: var(--font-weight-light);
      font-family: var(--font-family-primary);
    }

    &__content {
      width: 100%;
      height: 100%;
    }
  }
</style>
