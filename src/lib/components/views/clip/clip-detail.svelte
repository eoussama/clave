<script lang="ts">
  import type { crossfade } from "svelte/transition";
  import type { TClip, TClipFields } from "../../../clips/model";
  import type { TInteraction } from "../../types";

  import { fade, fly } from "svelte/transition";
  import { i18n } from "#i18n";

  import { CLIP_LIMITS } from "../../../clips/limits";
  import { normalizeContent } from "../../../clips/model";
  import Button from "../../controls/button.svelte";
  import Input from "../../controls/input.svelte";
  import Tags from "../../controls/tags.svelte";
  import Toggle from "../../controls/toggle.svelte";
  import Tip from "../../layout/tip.svelte";



  type TTransition = ReturnType<typeof crossfade>[0];

  type TProps = {
    /** What the detail is for; viewing switches to updating on Edit. */
    mode?: TInteraction;
    /** The clip to show or change; `null` when saving a new one. */
    clip?: TClip | null;
    /** The outgoing half of the crossfade with the "new clip" action. */
    send?: TTransition;
    /** The incoming half of the crossfade with the "new clip" action. */
    receive?: TTransition;
    /** Called with the fields to save. */
    onsave?: (fields: TClipFields) => Promise<void>;
    onclose?: () => void;
    ondelete?: () => void;
    onvisibility?: () => void;
  };

  let {
    mode = $bindable("view"),
    clip = null,
    send = () => () => ({}),
    receive = () => () => ({}),
    onsave,
    onclose,
    ondelete,
    onvisibility,
  }: TProps = $props();

  /**
   * The fields the form starts from, and returns to on reset.
   *
   * @returns The clip's fields, or empty ones for a new clip.
   */
  function initialFields(): TClipFields {
    return {
      title: clip?.title ?? "",
      content: clip?.content ?? "",
      tags: [...(clip?.tags ?? [])],
      sensitive: clip?.sensitive ?? false,
    };
  }

  const initial = initialFields();

  let title = $state(initial.title);
  let content = $state(initial.content);
  let tags = $state([...initial.tags]);
  let sensitive = $state(initial.sensitive);
  let newTagText = $state("");
  let loading = $state(false);
  let validated = $state(false);
  let confirmingDelete = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  /** How long the delete button waits for the second click. */
  const CONFIRM_MS = 4_000;

  const TITLES: Record<TInteraction, string> = {
    creation: i18n.t("detail.titleCreate"),
    update: i18n.t("detail.titleUpdate"),
    view: i18n.t("detail.titleView"),
  };

  const ACTIONS: Record<TInteraction, string> = {
    creation: i18n.t("detail.actionCreate"),
    update: i18n.t("detail.actionUpdate"),
    view: i18n.t("detail.actionView"),
  };

  const readonly = $derived(mode === "view");
  const contentInvalid = $derived(validated && normalizeContent(content).length === 0);
  const dirty = $derived(title !== initial.title
    || content !== initial.content
    || sensitive !== initial.sensitive
    || tags.join("\n") !== initial.tags.join("\n")
    || newTagText.length > 0);
  // A new clip can be saved right away (empty content gets its error); a change needs something changed.
  const valid = $derived(mode === "creation" || dirty);

  /**
   * Deletes the clip on a second click: the first one only asks to confirm.
   */
  function onDelete(): void {
    clearTimeout(confirmTimer);

    if (confirmingDelete) {
      confirmingDelete = false;
      ondelete?.();

      return;
    }

    confirmingDelete = true;
    confirmTimer = setTimeout(() => (confirmingDelete = false), CONFIRM_MS);
  }

  /** Puts the form back the way it started. */
  function onReset(): void {
    title = initial.title;
    content = initial.content;
    tags = [...initial.tags];
    sensitive = initial.sensitive;
    newTagText = "";
    validated = false;
  }

  /**
   * Saves the clip once its content is filled in, then closes.
   *
   * @returns Once saved and closed, or right away when the content is missing.
   */
  async function onValidate(): Promise<void> {
    validated = true;

    if (normalizeContent(content).length === 0) {
      return;
    }

    try {
      loading = true;
      await onsave?.({ title, content, tags, sensitive });
      onclose?.();
    }
    finally {
      loading = false;
    }
  }
</script>

<div class="modal">
  <div class="modal__box" out:send={{ key: "clipflip", duration: 400 }} in:receive={{ key: "clipflip", duration: 400 }}>
    <div class="modal__head">
      <h3 class="modal__title">{TITLES[mode]}</h3>

      <div class="modal__controls">
        {#if readonly}
          <div class="modal__control modal__control--delete" transition:fly={{ x: -5, duration: 200 }}>
            <Tip message={i18n.t(confirmingDelete ? "detail.deleteConfirm" : "detail.delete")} position="top">
              <Button ripple shine={confirmingDelete} icon="delete" size="small" variant="fill" color="failure" onclick={onDelete} />
            </Tip>
          </div>

          <div class="modal__control modal__control--edit" transition:fly={{ x: -5, duration: 200, delay: 50 }}>
            <Tip message={i18n.t("detail.edit")} position="top">
              <Button ripple icon="edit" size="small" variant="fill" color="primary" onclick={() => (mode = "update")} />
            </Tip>
          </div>

          <div
            class:modal__control--hide={!sensitive}
            class="modal__control modal__control--visibility"
            transition:fly={{ x: -5, duration: 200, delay: 150 }}
          >
            <Tip message={i18n.t("detail.edit")} position="top">
              <Button
                ripple
                disabled={loading}
                icon="visibility"
                size="small"
                variant="fill"
                color="primary"
                onclick={() => onvisibility?.()}
              />
            </Tip>
          </div>
        {/if}

        <div class="modal__control modal__control--close" in:fade={{ duration: 200 }}>
          <Tip message={i18n.t("common.close")} position="top">
            <Button ripple icon="close" size="small" variant="fill" color="primary" onclick={() => onclose?.()} />
          </Tip>
        </div>
      </div>
    </div>

    <div class="modal__body">
      <div class="modal__input modal__input--title">
        <Input
          name="title"
          disabled={loading}
          {readonly}
          label={i18n.t("detail.titleLabel")}
          maxlength={CLIP_LIMITS.maxTitleLength}
          bind:value={title}
        />
      </div>

      <div class="modal__input modal__input--content">
        <Input
          name="content"
          disabled={loading}
          {readonly}
          type="editor"
          error={contentInvalid}
          errorMsg={i18n.t("detail.contentRequired")}
          label={i18n.t("detail.contentLabel")}
          maxlength={CLIP_LIMITS.maxContentLength}
          bind:value={content}
        />
      </div>

      {#if !readonly}
        <div class="modal__input modal__input--sensitive" transition:fly={{ x: 5, duration: 200 }}>
          <Toggle label={i18n.t("detail.sensitive")} disabled={loading} {readonly} bind:value={sensitive} />
        </div>
      {/if}

      <div class="modal__input modal__input--tags">
        <Tags label={i18n.t("detail.tags")} disabled={loading} {readonly} bind:newTagText bind:value={tags} />
      </div>
    </div>

    {#if !readonly}
      <div class="modal__foot">
        <div class="modal__control modal__control--reset">
          <Button
            ripple
            label={i18n.t("detail.reset")}
            icon="notInterested"
            color="plain"
            disabled={!dirty || loading}
            onclick={onReset}
          />
        </div>

        <div class="modal__control modal__control--validate">
          <Button
            ripple
            {loading}
            icon="check"
            label={ACTIONS[mode]}
            type="submit"
            variant="fill"
            color="primary"
            disabled={!valid}
            onclick={() => void onValidate()}
          />
        </div>
      </div>
    {/if}
  </div>
</div>

<style lang="scss">
  .modal {
    $root: &;

    z-index: 10;
    position: relative;

    display: flex;
    align-items: center;
    justify-content: center;

    width: 85%;
    height: 100%;

    margin: auto;
    max-width: 350px;

    &__box {
      $spacing: 16px;

      border-radius: 6px;
      background-color: #ffffff;
      box-shadow: 0 0 20px 0 rgba(0, 0, 0, 0.2);

      display: flex;
      flex-direction: column;

      width: 100%;
      height: auto;

      #{$root}__head {
        padding: $spacing $spacing 0 $spacing;

        display: flex;
        flex-direction: row;
        align-items: center;

        #{$root}__title {
          font-size: 16px;
          text-transform: capitalize;
          font-weight: var(--font-weight-bold);

          color: var(--color-primary);
        }

        #{$root}__controls {
          margin-left: auto;

          display: flex;
          align-items: center;
          justify-content: center;

          #{$root}__control {
            margin-left: 4px;
            display: inline-block;

            &--hide {
              display: none;
            }
          }
        }
      }

      #{$root}__body {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;

        padding: $spacing $spacing 0 $spacing;

        #{$root}__input {
          margin-bottom: $spacing;

          :global(.input),
          :global(.toggle) {
            width: 100%;
            height: 100%;
          }

          &--content {
            margin-bottom: $spacing * 0.5;
          }
        }
      }

      #{$root}__foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;

        padding: $spacing;

        #{$root}__control {
          margin-left: $spacing;
        }
      }
    }
  }
</style>
