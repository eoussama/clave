<script lang="ts">
  import type { TInputType } from "../types";

  import { fly } from "../transitions";



  type TProps = {
    /** The placeholder. */
    label?: string;
    value?: string;
    type?: TInputType;
    name?: string;
    /** Rows of the editor. */
    rows?: number;
    /** Longest value accepted. */
    maxlength?: number;
    error?: boolean;
    /** Shown under the input while in error. */
    errorMsg?: string | null;
    disabled?: boolean;
    readonly?: boolean;
    /** Shows the text in a monospace font: it's code. */
    monospace?: boolean;
    /** Called with the lowercased key on every key release. */
    onkeyup?: (key: string) => void;
  };

  let {
    label = "",
    value = $bindable(""),
    type = "text",
    name,
    rows = 4,
    maxlength,
    error = false,
    errorMsg = null,
    disabled = false,
    readonly = false,
    monospace = false,
    onkeyup,
  }: TProps = $props();

  /**
   * Passes the released key on, unless the input can't be edited.
   *
   * @param event The key release.
   */
  function onKeyUp(event: KeyboardEvent): void {
    if (!disabled && !readonly) {
      onkeyup?.(event.key.toLowerCase());
    }
  }
</script>

<span
  class="input input--{type}"
  class:input--error={error}
  class:input--disabled={disabled}
  class:input--readonly={readonly}
  class:input--mono={monospace}
>
  <!-- Typed text runs its own way; empty, the field (and its placeholder) runs the popup's. -->
  {#if type === "editor"}
    <textarea
      {rows}
      {name}
      {maxlength}
      bind:value
      autocorrect="off"
      spellcheck="false"
      autocapitalize="off"
      class="input__input"
      dir={value.length > 0 ? "auto" : undefined}
      placeholder={label}
      disabled={disabled || readonly}
      onkeyup={onKeyUp}
    ></textarea>
  {:else}
    <input
      {name}
      {type}
      {maxlength}
      bind:value
      autocorrect="off"
      placeholder={label}
      autocapitalize="off"
      class="input__input"
      dir={value.length > 0 ? "auto" : undefined}
      disabled={disabled || readonly}
      onkeyup={onKeyUp}
    />
  {/if}

  {#if errorMsg !== null && error}
    <div class="input__error" transition:fly={{ x: 5, duration: 200 }}>{errorMsg}</div>
  {/if}
</span>

<style lang="scss">
  @use "../../../style/utils/focus" as *;

  .input {
    $root: &;

    --input-value-color: var(--color-primary-strong);
    --input-bg-color: hsl(var(--color-primary-hsl), var(--l95));
    --input-label-color: var(--color-primary-text);
    --input-border-color: hsl(var(--color-primary-hsl), var(--l93));

    cursor: text;

    &__input {
      border: none;
      padding: 8px 10px;
      border-radius: 4px;

      font-size: 14px;
      font-weight: var(--font-weight-regular);
      font-family: var(--font-family-primary);

      color: var(--input-value-color);
      caret-color: var(--input-value-color);
      background-color: var(--input-bg-color);

      width: 100%;
      border: 1px solid var(--input-border-color);

      transition-duration: 0.2s;
      transition-property: border-color;

      &::placeholder {
        color: var(--input-label-color);
        font-weight: var(--font-weight-light);
      }

      @include focus(--input-border-color);
    }

    &__error {
      padding: 0 5px;
      margin-top: 2px;

      font-size: 12px;
      color: var(--color-failure-strong);
    }

    &--error {
      --input-value-color: var(--color-failure-strong);
      --input-bg-color: hsl(var(--color-failure-hsl), var(--l95));
      --input-label-color: var(--color-failure-strong);
      --input-border-color: hsl(var(--color-failure-hsl), var(--l93));
    }

    &--disabled {
      --input-value-color: var(--disabled-text);
      --input-bg-color: var(--disabled-bg);
      --input-label-color: var(--disabled-text);
      --input-border-color: var(--disabled-bg);

      #{$root}__input {
        cursor: not-allowed;
      }

      #{$root}__error {
        display: none;
      }
    }

    &--mono #{$root}__input {
      font-size: 13px;
      font-family: var(--font-family-mono);
    }

    // Read only: nothing to type, so no text cursor on hover and no caret, even with caret browsing on.
    &--readonly {
      cursor: default;

      #{$root}__input {
        cursor: default;
        caret-color: transparent;
      }
    }

    &--editor {
      display: inline-block;

      #{$root}__input {
        resize: none;
        display: flex;
      }
    }
  }
</style>
