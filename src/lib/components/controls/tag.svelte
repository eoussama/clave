<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import { ripple } from "../../actions/ripple";
  import Icon from "../icons/icon.svelte";
  import Tip from "../layout/tip.svelte";
  import { fly } from "../transitions";



  type TProps = {
    /** The tag text. */
    tag: string;
    disabled?: boolean;
    readonly?: boolean;
    /** Called when the tag is clicked to remove it. */
    onremove?: (tag: string) => void;
  };

  const { tag, disabled = false, readonly = false, onremove }: TProps = $props();

  /** Asks to remove the tag, unless it can't be changed. */
  function onClick(): void {
    if (!disabled && !readonly) {
      onremove?.(tag);
    }
  }
</script>

<Tip message={tag} disabled={tag.length < 23}>
  <button
    type="button"
    class="tag"
    class:tag--disabled={disabled}
    class:tag--readonly={readonly}
    aria-label={readonly ? tag : i18n.t("tags.remove", [tag])}
    disabled={disabled || readonly}
    use:ripple={{ disabled: disabled || readonly }}
    onclick={onClick}
  >
    <span class="tag__text">
      <bdi>{tag}</bdi>
    </span>

    {#if !readonly && !disabled}
      <span class="tag__remove" in:fly={{ x: 5, duration: 200 }} out:fly={{ x: -5, duration: 200 }}>
        <Icon name="remove" />
      </span>
    {/if}
  </button>
</Tip>

<style lang="scss">
  .tag {
    // Filled, like the tags on the list's rows.
    --tag-bg-color: hsl(var(--color-primary-hsl), var(--l93));
    --tag-text-color: var(--color-primary-strong);
    --tag-border-color: transparent;

    cursor: pointer;

    width: auto;
    height: 20px;

    display: inline-flex;
    align-items: center;
    justify-content: center;

    padding: 2px 8px;
    border-radius: 999px;

    color: var(--tag-text-color);
    background-color: var(--tag-bg-color);
    border: 1px solid var(--tag-border-color);

    transition-duration: 0.2s;
    transition-property: background-color, border-color, color, width;

    &__text {
      max-width: 150px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      font-size: 10px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-weight: var(--font-weight-regular);
    }

    &__remove {
      width: auto;
      height: 100%;

      display: flex;

      margin-inline-start: 4px;
    }

    &--disabled {
      --tag-bg-color: transparent;
      --tag-text-color: var(--disabled-text);
      --tag-border-color: var(--disabled-bg);

      cursor: not-allowed;
    }

    &--readonly {
      cursor: default;
    }

    &:hover:not(:disabled) {
      --tag-bg-color: hsl(var(--color-failure-hsl), var(--l96));
      --tag-text-color: var(--color-failure-strong);
      --tag-border-color: hsl(var(--color-failure-hsl), var(--l80));
    }
  }
</style>
