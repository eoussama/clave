<script lang="ts">
  import type { TOption } from "../types";


  import { fly } from "../transitions";
  import Input from "./input.svelte";



  type TProps = {
    /** The empty choice, shown first. */
    label?: string;
    value?: string;
    options?: Array<TOption>;
    disabled?: boolean;
    readonly?: boolean;
    error?: boolean;
    /** Shown under the dropdown while in error. */
    errorMsg?: string;
    /** Leaves out the empty choice, when one of the options is always picked. */
    required?: boolean;
    /** Called with the value picked. */
    onchange?: (value: string) => void;
  };

  let {
    label = "",
    value = $bindable(""),
    options = [],
    disabled = false,
    readonly = false,
    error = false,
    errorMsg = "",
    required = false,
    onchange,
  }: TProps = $props();

  // Read-only, the dropdown shows the chosen option's label as plain text.
  const shown = $derived(options.find(option => option.value === value)?.label ?? value);
</script>

{#if !readonly}
  <div class="dropdown" class:dropdown--error={error} class:dropdown--disabled={disabled}>
    <select bind:value class="dropdown__select" aria-label={label} {disabled} onchange={() => onchange?.(value)}>
      {#if !required}
        <option class="dropdown__label" value="">
          {label}
        </option>
      {/if}

      {#each options as option (option.value)}
        <option class="dropdown__value" value={option.value}>
          {option.label}
        </option>
      {/each}
    </select>

    {#if errorMsg.length > 0 && error}
      <div class="dropdown__error" transition:fly={{ x: 5, duration: 200 }}>{errorMsg}</div>
    {/if}
  </div>
{:else}
  <Input {label} value={shown} {readonly} {disabled} {error} {errorMsg} />
{/if}

<style lang="scss">
  @use "../../../style/utils/focus" as *;

  .dropdown {
    $root: &;

    --dropdown-value-color: var(--color-primary-strong);
    --dropdown-bg-color: hsl(var(--color-primary-hsl), var(--l95));
    --dropdown-label-color: var(--color-primary-text);
    --dropdown-border-color: hsl(var(--color-primary-hsl), var(--l93));

    display: inline;

    &__select {
      cursor: pointer;

      // As tall as a small button, so stacked ones keep apart.
      max-height: 30px;
      // On one line, however long the choice: what sits beside it wraps instead.
      white-space: nowrap;

      border: none;
      padding: 3px 6px;
      border-radius: 4px;

      font-size: 13px;
      font-weight: var(--font-weight-light);
      font-family: var(--font-family-primary);

      color: var(--dropdown-label-color);
      background-color: var(--dropdown-bg-color);
      border: 1px solid var(--dropdown-border-color);

      transition-duration: 0.2s;
      transition-property: border-color;

      #{$root}__value {
        color: var(--dropdown-value-color);
      }

      &:disabled {
        opacity: 1;
      }

      @include focus(--dropdown-border-color);

      // Where the browser lets a select be styled whole (Chrome's customizable select), its list
      // opens as one of the app's cards rather than the system's menu.
      @supports (appearance: base-select) {
        &,
        &::picker(select) {
          appearance: base-select;
        }

        display: inline-flex;
        align-items: center;
        gap: 6px;

        padding-block: 3px;
        padding-inline: 10px 8px;

        &::picker-icon {
          color: var(--dropdown-label-color);

          transition-duration: 0.2s;
          transition-property: rotate;
        }

        &:open::picker-icon {
          rotate: 180deg;
        }

        &::picker(select) {
          margin-top: 4px;
          padding: 4px;

          border-radius: var(--radius-m);
          border: 1px solid var(--card-border);
          background-color: var(--surface);
          box-shadow: var(--card-shadow);

          opacity: 0;
          translate: 0 -4px;

          transition-duration: 0.15s;
          transition-behavior: allow-discrete;
          transition-property: opacity, translate, overlay, display;
        }

        &:open::picker(select) {
          opacity: 1;
          translate: 0 0;

          @starting-style {
            opacity: 0;
            translate: 0 -4px;
          }
        }

        #{$root}__value,
        #{$root}__label {
          display: flex;
          align-items: center;
          gap: 8px;

          padding: 6px 10px;
          border-radius: var(--radius-s);

          cursor: pointer;

          &:hover,
          &:focus-visible {
            outline: none;
            background-color: hsl(var(--color-primary-hsl), var(--l95));
          }

          &:checked {
            font-weight: var(--font-weight-bold);
          }

          &::checkmark {
            color: var(--color-primary-strong);
          }
        }
      }
    }

    &__error {
      padding: 0 5px;
      margin-top: 2px;

      font-size: 12px;
      color: var(--color-failure-strong);
    }

    &--disabled {
      --dropdown-bg-color: var(--disabled-bg);
      --dropdown-label-color: var(--disabled-text);
      --dropdown-value-color: var(--disabled-text);
      --dropdown-border-color: var(--disabled-bg);

      #{$root}__select {
        cursor: not-allowed;
      }

      #{$root}__error {
        display: none;
      }
    }

    &--error {
      --dropdown-value-color: var(--color-failure-strong);
      --dropdown-bg-color: hsl(var(--color-failure-hsl), var(--l95));
      --dropdown-label-color: var(--color-failure-strong);
      --dropdown-border-color: hsl(var(--color-failure-hsl), var(--l93));
    }
  }
</style>
