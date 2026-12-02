<script lang="ts">
  import { fly } from "svelte/transition";

  import { i18n } from "#i18n";

  import { ripple as rippleAction } from "../../actions/ripple";
  import Icon from "../icons/icon.svelte";



  type TProps = {
    value?: boolean;
    label?: string | null;
    disabled?: boolean;
    readonly?: boolean;
    /** A ripple from where the box is pressed; on by default. */
    ripple?: boolean;
    /** Called with the new value once the box is checked or cleared. */
    oncheck?: (value: boolean) => void;
  };

  let { value = $bindable(false), label = null, disabled = false, readonly = false, ripple = true, oncheck }: TProps = $props();

  /** Flips the value. */
  function onClick(): void {
    value = !value;
    oncheck?.(value);
  }
</script>

<div
  class="check"
  class:check--on={value}
  class:check--disabled={disabled}
  class:check--readonly={readonly}
>
  {#if label !== null}
    <span class="check__label">{label}</span>
  {/if}

  <button
    type="button"
    class="check__button"
    role="checkbox"
    aria-checked={value}
    aria-label={label ?? i18n.t("common.check")}
    disabled={disabled || readonly}
    onclick={onClick}
    use:rippleAction={{ disabled: !ripple || disabled || readonly }}
  >
    <div class="check__mark">
      {#if value}
        <div transition:fly={{ x: 5, duration: 200 }}>
          <Icon name="check" />
        </div>
      {/if}
    </div>
  </button>
</div>

<style lang="scss">
  @use "../../../style/utils/focus" as *;

  .check {
    $root: &;

    --check-bg-color: transparent;
    --check-mark-color: hsl(var(--color-primary-hsl), 80%);
    --check-label-color: var(--color-primary-text);
    --check-border-color: hsl(var(--color-primary-hsl), 80%);

    display: inline-flex;

    &__label {
      flex: 1;
      margin-right: 5px;

      color: var(--check-label-color);
      font-weight: var(--font-weight-light);
    }

    &__button {
      cursor: pointer;
      position: relative;

      width: 22px;
      height: 22px;
      background-color: var(--check-bg-color);

      border: none;
      border-radius: 4px;
      border: 1px solid var(--check-border-color);

      transition-duration: 0.2s;
      transition-property: background-color, border-color;

      #{$root}__mark {
        width: 16px;
        height: 16px;

        top: 0;
        left: -50%;
        position: relative;

        color: var(--check-mark-color);

        transition-duration: 0.2s;
        transition-property: opacity, color;
      }

      &:hover:not(:disabled) {
        --check-bg-color: hsl(var(--color-primary-hsl), 95%);
        --check-border-color: hsl(var(--color-primary-hsl), 75%);
      }

      @include focus(--check-label-color);
    }

    &--on {
      --check-mark-color: #ffffff;
      --check-bg-color: var(--color-primary);
      --check-border-color: var(--color-primary);

      #{$root}__button {
        #{$root}__mark {
          opacity: 1;
        }

        &:hover:not(:disabled) {
          --check-bg-color: hsl(var(--color-primary-hsl), 45%);
          --check-border-color: hsl(var(--color-primary-hsl), 50%);
        }
      }
    }

    &--readonly {
      #{$root}__button {
        cursor: default;
      }
    }

    &--disabled {
      --check-bg-color: #eeeeee;
      --check-label-color: #b9b9b9;
      --check-mark-color: #b9b9b9;
      --check-border-color: #eeeeee;

      #{$root}__button {
        cursor: not-allowed;
      }
    }
  }
</style>
