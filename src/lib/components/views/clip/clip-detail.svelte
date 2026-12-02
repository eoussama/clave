<script lang="ts">
  import type { TClip, TClipFields } from "../../../clips/model";
  import type { TFlip } from "../../flip";
  import type { TInteraction } from "../../types";

  import { fly } from "svelte/transition";
  import { i18n } from "#i18n";

  import { CLIP_LIMITS } from "../../../clips/limits";
  import { normalizeContent } from "../../../clips/model";
  import { shortcutFor } from "../../../shortcuts";
  import Button from "../../controls/button.svelte";
  import Input from "../../controls/input.svelte";
  import Tags from "../../controls/tags.svelte";
  import Toggle from "../../controls/toggle.svelte";
  import { NEW_CLIP_KEY, NO_FLIP } from "../../flip";
  import Tip from "../../layout/tip.svelte";
  import Modal from "../modal.svelte";



  type TProps = {
    /** What the detail is for; viewing switches to updating on Edit. */
    mode?: TInteraction;
    /** The clip to show or change; `null` when saving a new one. */
    clip?: TClip | null;
    /** The outgoing half of the crossfade with the clip's row, or the "new clip" action. */
    send?: TFlip;
    /** The incoming half of the crossfade with the clip's row, or the "new clip" action. */
    receive?: TFlip;
    /** Called with the fields to save. */
    onsave?: (fields: TClipFields) => Promise<void>;
    onclose?: () => void;
    ondelete?: () => void;
    onvisibility?: () => void;
  };

  let {
    mode = $bindable("view"),
    clip = null,
    send = NO_FLIP,
    receive = NO_FLIP,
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

  /**
   * Saves with Ctrl+Enter (Cmd+Enter on a Mac) while writing.
   *
   * @param event The key press.
   */
  function onKeyDown(event: KeyboardEvent): void {
    if (!readonly && valid && !loading && shortcutFor(event, { typing: true, dialog: true }) === "save") {
      event.preventDefault();
      void onValidate();
    }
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

<svelte:window onkeydown={onKeyDown} />

{#snippet actions()}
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
{/snippet}

<Modal title={TITLES[mode]} {send} {receive} flipKey={clip?.id ?? NEW_CLIP_KEY} foot={readonly ? undefined : actions} onclose={() => onclose?.()}>
  {#snippet controls()}
    {#if readonly}
      <div class="modal__control modal__control--delete" transition:fly={{ x: -5, duration: 200 }}>
        <Tip message={i18n.t(confirmingDelete ? "detail.deleteConfirm" : "detail.delete")} position="top">
          <Button
            ripple
            shine={confirmingDelete}
            icon="delete"
            ariaLabel={i18n.t(confirmingDelete ? "detail.deleteConfirm" : "detail.delete")}
            size="small"
            variant="fill"
            color="failure"
            onclick={onDelete}
          />
        </Tip>
      </div>

      <div class="modal__control modal__control--edit" transition:fly={{ x: -5, duration: 200, delay: 50 }}>
        <Tip message={i18n.t("detail.edit")} position="top">
          <Button ripple icon="edit" ariaLabel={i18n.t("detail.edit")} size="small" variant="fill" color="primary" onclick={() => (mode = "update")} />
        </Tip>
      </div>

      {#if sensitive}
        <div class="modal__control modal__control--visibility" transition:fly={{ x: -5, duration: 200, delay: 150 }}>
          <Tip message={i18n.t("item.visibility")} position="top">
            <Button
              ripple
              disabled={loading}
              icon="visibility"
              ariaLabel={i18n.t("item.visibility")}
              size="small"
              variant="fill"
              color="primary"
              onclick={() => onvisibility?.()}
            />
          </Tip>
        </div>
      {/if}
    {/if}
  {/snippet}

  <div class="detail">
    <div class="detail__input detail__input--title">
      <Input
        name="title"
        disabled={loading}
        {readonly}
        label={i18n.t("detail.titleLabel")}
        maxlength={CLIP_LIMITS.maxTitleLength}
        bind:value={title}
      />
    </div>

    <div class="detail__input detail__input--content">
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
      <div class="detail__input detail__input--sensitive" transition:fly={{ x: 5, duration: 200 }}>
        <Toggle label={i18n.t("detail.sensitive")} disabled={loading} {readonly} bind:value={sensitive} />
      </div>
    {/if}

    <div class="detail__input detail__input--tags">
      <Tags label={i18n.t("detail.tags")} disabled={loading} {readonly} bind:newTagText bind:value={tags} />
    </div>
  </div>

</Modal>

<style lang="scss">
  .detail {
    $spacing: 16px;

    &__input {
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
</style>
