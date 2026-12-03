<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import { CLIP_LIMITS } from "../../clips/limits";
  import { normalizeTag } from "../../clips/model";
  import Tip from "../layout/tip.svelte";
  import { fly } from "../transitions";
  import Button from "./button.svelte";
  import Input from "./input.svelte";
  import Tag from "./tag.svelte";



  type TProps = {
    /** The placeholder of the new-tag input, and the heading when read-only. */
    label?: string;
    /** The tags, lowercase. */
    value?: Array<string>;
    /** The tag being typed. */
    newTagText?: string;
    disabled?: boolean;
    readonly?: boolean;
  };

  let {
    label = i18n.t("tags.placeholder"),
    value = $bindable([]),
    newTagText = $bindable(""),
    disabled = false,
    readonly = false,
  }: TProps = $props();

  let errorMsg = $state("");

  /** Adds the typed tag, unless it's already there. */
  function onAdd(): void {
    const tag = normalizeTag(newTagText);

    if (tag.length === 0) {
      return;
    }

    if (value.includes(tag)) {
      errorMsg = i18n.t("tags.exists");

      return;
    }

    value = [...value, tag].slice(0, CLIP_LIMITS.maxTags);
    newTagText = "";
    errorMsg = "";
  }

  /**
   * Adds the tag when a separator or Enter is released.
   *
   * @param key The released key, lowercased.
   */
  function onKeyUp(key: string): void {
    if (key === "," || key === ";" || key === "enter") {
      onAdd();
    }
  }

  /**
   * Removes a tag.
   *
   * @param tag The tag to remove.
   */
  function onRemove(tag: string): void {
    value = value.filter(item => item !== tag);
  }
</script>

<span class="tags" class:tags--readonly={readonly}>
  <div class="tags__wrapper">
    {#if !readonly}
      <div class="tags__input" out:fly={{ x: -5, duration: 200 }} in:fly={{ x: 5, duration: 200, delay: 200 }}>
        <Input
          {label}
          {disabled}
          error={errorMsg.length > 0}
          {errorMsg}
          name="tags-input"
          maxlength={CLIP_LIMITS.maxTagLength}
          onkeyup={onKeyUp}
          bind:value={newTagText}
        />

        <div class="tags__btn">
          <Tip message={i18n.t("tags.add")} position="left" disabled={disabled || newTagText.length === 0}>
            <Button
              icon="add"
              ariaLabel={i18n.t("tags.add")}
              ripple
              size="small"
              variant="text"
              color="primary"
              disabled={disabled || newTagText.length === 0}
              onclick={onAdd}
            />
          </Tip>
        </div>
      </div>
    {:else}
      <h2 class="tags__label" out:fly={{ x: -5, duration: 200 }} in:fly={{ x: 5, duration: 200, delay: 200 }}>
        {label}
      </h2>
    {/if}
  </div>

  <ul class="tags__list">
    {#each value as tag (tag)}
      <li class="tags__item">
        <Tag {tag} {disabled} {readonly} onremove={onRemove} />
      </li>
    {/each}
  </ul>
</span>

<style lang="scss">
  .tags {
    $root: &;

    --tags-label-color: var(--color-primary-text);

    &__input {
      position: relative;
      width: 100%;

      #{$root}__btn {
        position: absolute;
        inset-inline-end: 7px;
        top: 7px;
      }

      :global(.input__input) {
        padding-inline-end: 35px;
      }
    }

    &__wrapper {
      height: 37px;
      position: relative;

      display: flex;
      align-items: end;

      transition-duration: 0.2s;
      transition-property: height;
    }

    &__label {
      font-size: 14px;
      color: var(--tags-label-color);
      font-weight: var(--font-weight-light);
    }

    &__list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;

      padding: 0;
      margin: 6px 0 0 0;

      list-style-type: none;

      #{$root}__item {
        display: flex;
      }
    }

    &--readonly {
      #{$root}__wrapper {
        height: 22px;
      }
    }
  }
</style>
