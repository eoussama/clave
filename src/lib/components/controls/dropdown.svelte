<script lang="ts">
  import type { TOption } from "../types";

  import { fly } from "svelte/transition";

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

      max-height: 37px;

      border: none;
      padding: 7px 6px;
      border-radius: 4px;

      font-size: 14px;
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
