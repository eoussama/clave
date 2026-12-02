<script lang="ts">
  import type { TIconName } from "../icons/icons";
  import type { TButtonColor, TButtonSize, TButtonStyle, TButtonType } from "../types";

  import { crossfade } from "svelte/transition";
  import { i18n } from "#i18n";

  import { ripple as rippleAction } from "../../actions/ripple";
  import Icon from "../icons/icon.svelte";



  type TProps = {
    /** How the button is drawn. */
    variant?: TButtonStyle;
    /** The palette color. */
    color?: TButtonColor;
    size?: TButtonSize;
    /** The native button type. */
    type?: TButtonType;
    disabled?: boolean;
    /** The text on the button; leave it out for an icon-only button. */
    label?: string | null;
    /** What the button does, for assistive technology; needed when it only shows an icon. */
    ariaLabel?: string | null;
    icon?: TIconName | null;
    /** Spins a loader in place of the icon and ignores clicks. */
    loading?: boolean;
    /** The text while loading; defaults to the label. */
    loadingLabel?: string | null;
    /** A light sweeping across the button. */
    shine?: boolean;
    /** A ripple from where the button is pressed; on by default, like every button. */
    ripple?: boolean;
    onclick?: (event: MouseEvent) => void;
  };

  const {
    variant = "text",
    color = "plain",
    size = "normal",
    type = "button",
    disabled = false,
    label = null,
    ariaLabel = null,
    icon = null,
    loading = false,
    loadingLabel = null,
    shine = false,
    ripple = true,
    onclick,
  }: TProps = $props();

  const [send, receive] = crossfade({
    duration: distance => Math.sqrt(distance * 200),
  });

  // A button needs something to show: a bare one says so.
  const text = $derived(label ?? (icon === null ? i18n.t("common.clickMe") : null));
  const iconOnly = $derived(text === null && icon !== null);

  /**
   * Passes the click on, unless the button is busy or disabled.
   *
   * @param event The click.
   */
  function onClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (!loading && !disabled) {
      onclick?.(event);
    }
  }
</script>

<button
  class="btn btn--{variant} btn--{color} btn--{size}"
  class:btn--shine={shine}
  class:btn--loading={loading}
  class:btn--disabled={disabled}
  class:btn--icon={iconOnly}
  {type}
  aria-label={ariaLabel ?? undefined}
  aria-busy={loading || undefined}
  disabled={disabled || loading}
  use:rippleAction={{ disabled: !ripple || disabled || loading }}
  onclick={onClick}
>
  {#if loading || icon !== null}
    <div class="btn__icon">
      {#if loading}
        <span class="btn__icon-wrapper" out:send={{ key: "iconFlip", duration: 200 }} in:receive={{ key: "iconFlip", duration: 200 }}>
          <Icon name="circleNotch" />
        </span>
      {:else if icon !== null}
        <span class="btn__icon-wrapper" out:send={{ key: "iconFlip", duration: 200 }} in:receive={{ key: "iconFlip", duration: 200 }}>
          <Icon name={icon} />
        </span>
      {/if}
    </div>
  {/if}

  {#if text !== null}
    <span class="btn__label">
      {loading && loadingLabel !== null && loadingLabel.length > 0 ? loadingLabel : text}
    </span>
  {/if}
</button>

<style lang="scss">
  @use "../../../style/utils/focus" as *;
  @use "../../../style/utils/shine" as *;

  .btn {
    $root: &;

    cursor: pointer;

    position: relative;
    overflow: hidden;

    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;

    padding: 8px 10px;
    border-radius: 4px;

    color: var(--button-text-color);
    background-color: var(--button-bg-color);
    border: 1px solid var(--button-border-color);

    transition-duration: 0.2s;
    transition-property: background-color;

    &__label {
      font-family: var(--font-family-primary);
      font-weight: var(--font-weight-regular);
    }

    &__icon {
      display: flex;

      width: 16px;
      margin-right: 8px;

      &-wrapper {
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }

    &:disabled {
      cursor: not-allowed;
    }

    &--text {
      --button-shine-alpha: 0.08;
      --button-bg-color: transparent;
      --button-border-color: transparent;

      &#{$root}--plain {
        --button-text-color: var(--color-plain-strong);
        --button-shine-color: var(--color-plain-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-plain-hsl), 96%);
        }
      }

      &#{$root}--primary {
        --button-text-color: var(--color-primary-strong);
        --button-shine-color: var(--color-primary-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-primary-hsl), 96%);
        }
      }

      &#{$root}--secondary {
        --button-shine-alpha: 0.6;
        --button-text-color: var(--color-secondary-strong);
        --button-shine-color: var(--color-secondary-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-secondary-hsl), 90%);
        }
      }

      &#{$root}--failure {
        --button-shine-alpha: 0.06;
        --button-text-color: var(--color-failure-strong);
        --button-shine-color: var(--color-failure-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-failure-hsl), 96%);
        }
      }

      &#{$root}--warning {
        --button-shine-alpha: 0.1;
        --button-text-color: var(--color-warning-strong);
        --button-shine-color: var(--color-warning-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-warning-hsl), 96%);
        }
      }

      &#{$root}--success {
        --button-shine-alpha: 0.1;
        --button-text-color: var(--color-success-strong);
        --button-shine-color: var(--color-success-rgb);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-success-hsl), 96%);
        }
      }

      &:disabled {
        --button-text-color: #b9b9b9;
      }
    }

    &--outline {
      --button-shine-alpha: 0.1;
      --button-bg-color: transparent;

      &#{$root}--plain {
        --button-text-color: var(--color-plain-strong);
        --button-shine-color: var(--color-plain-rgb);
        --button-border-color: hsl(var(--color-plain-hsl), 85%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-plain-hsl), 96%);
        }
      }

      &#{$root}--primary {
        --button-text-color: var(--color-primary-strong);
        --button-shine-color: var(--color-primary-rgb);
        --button-border-color: hsl(var(--color-primary-hsl), 80%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-primary-hsl), 96%);
        }
      }

      &#{$root}--secondary {
        --button-shine-alpha: 0.6;
        --button-shine-color: var(--color-secondary-rgb);
        --button-text-color: var(--color-secondary-strong);
        --button-border-color: hsl(var(--color-secondary-hsl), 48%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-secondary-hsl), 88%);
        }
      }

      &#{$root}--failure {
        --button-text-color: var(--color-failure-strong);
        --button-shine-color: var(--color-failure-rgb);
        --button-border-color: hsl(var(--color-failure-hsl), 88%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-failure-hsl), 96%);
        }
      }

      &#{$root}--warning {
        --button-text-color: var(--color-warning-strong);
        --button-shine-color: var(--color-warning-rgb);
        --button-border-color: hsl(var(--color-warning-hsl), 88%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-warning-hsl), 96%);
        }
      }

      &#{$root}--success {
        --button-text-color: var(--color-success-strong);
        --button-shine-color: var(--color-success-rgb);
        --button-border-color: hsl(var(--color-success-hsl), 88%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-success-hsl), 96%);
        }
      }

      &:disabled {
        --button-text-color: #b9b9b9;
        --button-border-color: #eeeeee;
      }
    }

    &--fill {
      --button-shine-alpha: 0.15;

      &#{$root}--plain {
        --button-text-color: var(--color-plain-strong);
        --button-shine-color: var(--color-plain-rgb);
        --button-bg-color: hsl(var(--color-plain-hsl), 92%);
        --button-border-color: hsl(var(--color-plain-hsl), 92%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-plain-hsl), 85%);
        }
      }

      &#{$root}--primary {
        --button-text-color: var(--color-primary-strong);
        --button-shine-color: var(--color-primary-rgb);
        --button-bg-color: hsl(var(--color-primary-hsl), 92%);
        --button-border-color: hsl(var(--color-primary-hsl), 92%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-primary-hsl), 85%);
        }
      }

      &#{$root}--secondary {
        --button-shine-alpha: 0.7;
        --button-shine-color: var(--color-secondary-rgb);
        --button-text-color: var(--color-secondary-strong);
        --button-bg-color: hsl(var(--color-secondary-hsl), 88%);
        --button-border-color: hsl(var(--color-secondary-hsl), 88%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-secondary-hsl), 75%);
        }
      }

      &#{$root}--failure {
        --button-text-color: var(--color-failure-strong);
        --button-shine-color: var(--color-failure-rgb);
        --button-bg-color: hsl(var(--color-failure-hsl), 92%);
        --button-border-color: hsl(var(--color-failure-hsl), 92%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-failure-hsl), 86%);
        }
      }

      &#{$root}--warning {
        --button-shine-alpha: 0.2;

        --button-shine-color: var(--color-warning-rgb);
        --button-bg-color: hsl(var(--color-warning-hsl), 92%);
        --button-text-color: var(--color-warning-strong);
        --button-border-color: hsl(var(--color-warning-hsl), 92%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-warning-hsl), 86%);
        }
      }

      &#{$root}--success {
        --button-text-color: var(--color-success-strong);
        --button-shine-color: var(--color-success-rgb);
        --button-bg-color: hsl(var(--color-success-hsl), 92%);
        --button-border-color: hsl(var(--color-success-hsl), 92%);

        &:hover:not(:disabled) {
          --button-bg-color: hsl(var(--color-success-hsl), 86%);
        }
      }

      &:disabled {
        --button-text-color: #b9b9b9;
        --button-bg-color: #eeeeee;
        --button-border-color: #eeeeee;
      }
    }

    &--loading {
      cursor: wait !important;

      #{$root}__icon {
        animation-duration: 1s;
        animation-name: loader-spin;
        animation-fill-mode: forwards;
        animation-timing-function: linear;
        animation-iteration-count: infinite;
      }
    }

    &--icon {
      #{$root}__icon {
        margin-right: 0;
      }
    }

    &--small {
      padding: 4px;

      #{$root}__label {
        font-size: 12px;
      }

      #{$root}__icon {
        width: 14px;
      }
    }

    &--shine:not(&--disabled, &--loading) {
      @include shine(--button-shine-color, var(--button-shine-alpha));
    }

    @include focus(--button-border-color);

    @keyframes loader-spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }
  }
</style>
