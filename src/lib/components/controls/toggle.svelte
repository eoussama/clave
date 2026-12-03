<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import { ripple } from "../../actions/ripple";



  type TProps = {
    value?: boolean;
    label?: string | null;
    disabled?: boolean;
    readonly?: boolean;
    /** Called with the new value once the toggle is flipped. */
    ontoggle?: (value: boolean) => void;
  };

  let { value = $bindable(false), label = null, disabled = false, readonly = false, ontoggle }: TProps = $props();

  /** Flips the value. */
  function onClick(): void {
    value = !value;
    ontoggle?.(value);
  }
</script>

<div class="toggle" class:toggle--disabled={disabled} class:toggle--readonly={readonly}>
  {#if label !== null}
    <span class="toggle__label">{label}</span>
  {/if}

  <button
    class="toggle__button"
    type="button"
    role="switch"
    aria-checked={value}
    aria-label={label ?? i18n.t("common.toggle")}
    disabled={disabled || readonly}
    use:ripple={{ disabled: disabled || readonly }}
    onclick={onClick}
  >
    <div class="toggle__lobe" class:toggle__lobe--on={value}></div>
  </button>
</div>

<style lang="scss">
  @use "../../../style/utils/focus" as *;

  .toggle {
    $root: &;

    --toggle-bg-color: transparent;
    --toggle-lobe-color: hsl(var(--color-primary-hsl), var(--l80));
    --toggle-label-color: var(--color-primary-text);
    --toggle-border-color: hsl(var(--color-primary-hsl), var(--l80));

    display: inline-flex;

    &__label {
      flex: 1;
      margin-inline-end: 5px;

      color: var(--toggle-label-color);
      font-weight: var(--font-weight-light);
    }

    &__button {
      cursor: pointer;

      width: 40px;
      height: 22px;
      background-color: var(--toggle-bg-color);

      border: none;
      border-radius: 50px;
      border: 1px solid var(--toggle-border-color);

      transition-duration: 0.2s;
      transition-property: background-color;

      #{$root}__lobe {
        width: 18px;
        height: 100%;

        top: 0;
        inset-inline-start: -4px;
        position: relative;

        border-radius: 50%;
        background-color: var(--toggle-lobe-color);

        transition-duration: 0.2s;
        transition-property: left, right, width;

        &--on {
          inset-inline-start: calc(100% - 18px + 4px);
          --toggle-lobe-color: var(--color-primary);
        }
      }

      &:hover:not(:disabled) {
        --toggle-bg-color: hsl(var(--color-primary-hsl), var(--l95));
        --toggle-border-color: hsl(var(--color-primary-hsl), var(--l75));

        &:active {
          #{$root}__lobe {
            width: 22px;

            &--on {
              inset-inline-start: calc(100% - 22px + 4px);
            }
          }
        }
      }

      @include focus(--toggle-label-color);
    }

    &--readonly {
      #{$root}__button {
        cursor: default;
      }
    }

    &--disabled {
      --toggle-bg-color: var(--disabled-bg);
      --toggle-label-color: var(--disabled-text);
      --toggle-lobe-color: var(--disabled-text);
      --toggle-border-color: var(--disabled-bg);

      #{$root}__button {
        cursor: not-allowed;
      }
    }
  }
</style>
