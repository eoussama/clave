<script lang="ts">
  import { fly } from "svelte/transition";
  import { i18n } from "#i18n";

  import Button from "../../controls/button.svelte";
  import Check from "../../controls/check.svelte";
  import Icon from "../../icons/icon.svelte";
  import Tip from "../../layout/tip.svelte";



  type TProps = {
    /** The search term. */
    value?: string;
    /** Shows a button that deletes the selected clips. */
    deleteCtrl?: boolean;
    /** Shows a box that selects every clip. */
    checkCtrl?: boolean;
    /** Whether every clip is selected. */
    checked?: boolean;
    /** Called with the term as it is typed. */
    onsearch?: (term: string) => void;
    /** Called when the selected clips should be deleted. */
    ondelete?: () => void;
    /** Called with the new value of the select-all box. */
    oncheck?: (checked: boolean) => void;
  };

  let {
    value = $bindable(""),
    deleteCtrl = false,
    checkCtrl = false,
    checked = $bindable(false),
    onsearch,
    ondelete,
    oncheck,
  }: TProps = $props();
</script>

<div class="search">
  <div class="search__controls search__controls--left">
    {#if checkCtrl}
      <div class="search__control search__control--check" transition:fly={{ x: -5, duration: 200 }}>
        <Tip message={i18n.t("search.selectAll")} position="right">
          <Check ripple bind:value={checked} {oncheck} />
        </Tip>
      </div>
    {/if}
  </div>

  <div class="search__box">
    <input
      class="search__input"
      type="search"
      aria-label={i18n.t("search.label")}
      placeholder={i18n.t("search.placeholder")}
      bind:value
      oninput={() => onsearch?.(value)}
    />
    <div class="search__icon">
      <Icon name="search" />
    </div>
  </div>

  <div class="search__controls search__controls--right">
    {#if deleteCtrl}
      <div class="search__control search__control--delete" transition:fly={{ x: 5, duration: 200 }}>
        <Tip message={i18n.t("search.deleteSelected")} position="left">
          <Button shine ripple icon="delete" ariaLabel={i18n.t("search.deleteSelected")} size="small" variant="fill" color="failure" onclick={() => ondelete?.()} />
        </Tip>
      </div>
    {/if}
  </div>
</div>

<style lang="scss">
  .search {
    $root: &;

    display: flex;
    flex-direction: row;
    align-items: center;
    align-items: stretch;
    justify-content: center;

    border: 2px solid transparent;
    background-color: transparent;

    transition-duration: 0.2s;
    transition-property: border-color;

    background-color: hsl(var(--color-primary-hsl), var(--l95));

    &__box {
      flex: 1;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;

      #{$root}__input {
        outline-offset: -2px;
        appearance: textfield;

        flex: 1;
        padding: 10px 8px;

        border: none;
        outline: none;

        color: var(--color-primary-strong);
        background-color: transparent;

        font-size: 14px;
        font-weight: var(--font-weight-regular);
        font-family: var(--font-family-primary);

        &::-webkit-search-decoration,
        &::-webkit-search-cancel-button {
          appearance: none;
        }

        &::placeholder {
          font-size: 12px;
          color: var(--color-primary-text);
          font-weight: var(--font-weight-light);
        }
      }
    }

    &__controls {
      display: flex;
      align-items: stretch;

      &--right {
        margin-right: 6px;
      }

      #{$root}__control {
        margin-left: 6px;

        display: flex;
        align-items: center;
      }
    }

    &__icon {
      width: 22px;
      height: 22px;

      color: rgba(var(--color-primary-rgb), 0.4);
    }

    &:focus-within {
      border-color: rgba(var(--color-primary-rgb), 0.2);
    }
  }
</style>
