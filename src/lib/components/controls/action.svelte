<script lang="ts">
  import type { TIconName } from "../icons/icons";

  import { ripple as rippleAction } from "../../actions/ripple";
  import Icon from "../icons/icon.svelte";



  type TProps = {
    /** What the action does, written across it. */
    label?: string;
    disabled?: boolean;
    /** A light sweeping across the action. */
    shine?: boolean;
    icon?: TIconName | null;
    /** A ripple from where the action is pressed; on by default. */
    ripple?: boolean;
    onclick?: (event: MouseEvent) => void;
  };

  const { label = "Action", disabled = false, shine = false, icon = null, ripple = true, onclick }: TProps = $props();
</script>

<div class="add" class:add--disabled={disabled} class:add--shine={shine}>
  <button
    {disabled}
    type="button"
    class="add__box"
    aria-label={label}
    onclick={event => onclick?.(event)}
    use:rippleAction={{ disabled: !ripple || disabled }}
  >
    <input class="add__message" type="text" placeholder={label} tabindex="-1" disabled />

    {#if icon !== null}
      <div class="add__icon">
        <Icon name={icon} />
      </div>
    {/if}
  </button>
</div>

<style lang="scss">
  @use "../../../style/utils/focus" as *;
  @use "../../../style/utils/shine" as *;

  .add {
    $root: &;

    --add-label-color: var(--color-on-accent);
    --add-bg-color-hsl: var(--color-primary-hsl);
    --add-border-color: hsl(var(--color-primary-hsl), var(--l92));

    z-index: 2;
    cursor: pointer;

    position: relative;
    border-radius: var(--radius-m);
    box-shadow: var(--glow);

    // Keeps the shine inside the bar: let out, it widens the page, and Firefox
    // grows its popup to fit. (The hover outline is drawn outside and stays visible.)
    overflow: hidden;

    outline-offset: 0;
    outline: 1px solid transparent;

    transition-duration: 0.2s;
    transition-property: transform, outline-offset;

    &__box {
      all: inherit;

      z-index: 0;
      overflow: hidden;
      position: relative;

      width: 100%;
      height: 100%;
      display: block;
      user-select: none;

      border-radius: var(--radius-m);
      background: linear-gradient(
        to right,
        hsl(var(--add-bg-color-hsl), 32%),
        hsl(var(--add-bg-color-hsl), 42%)
      );

      #{$root}__icon,
      #{$root}__message {
        pointer-events: none;
      }

      #{$root}__message {
        width: 100%;
        padding: 15px;

        border: none;
        outline: none;
        background-color: transparent;

        font-size: 12px;
        text-transform: uppercase;

        font-weight: var(--font-weight-regular);
        font-family: var(--font-family-primary);

        &::placeholder {
          color: var(--add-label-color);
        }
      }

      #{$root}__icon {
        width: 24px;
        height: 24px;

        position: absolute;
        inset-inline-end: 6px;
        top: 50%;

        transform: translateY(-50%);
        color: var(--add-label-color);
      }

      @include focus(--add-border-color);
    }

    &--disabled {
      cursor: not-allowed;

      --add-bg-color-hsl: 0, 0%;
      --add-label-color: var(--disabled-text);
      --add-border-color: var(--disabled-text);

      #{$root}__box {
        cursor: not-allowed;

        background: var(--disabled-bg);
      }
    }

    &--shine:not(&--disabled) {
      @include shine(--color-secondary-rgb);
    }

    &:not(&--disabled):hover {
      transform: scale(1.005);

      outline-offset: 2px;
      outline-color: var(--color-primary);
    }
  }
</style>
