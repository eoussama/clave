<script lang="ts">
  import type { TClipKind } from "../../../clips/detect";
  import type { TClip, TClipFields } from "../../../clips/model";
  import type { TClipPatch } from "../../../clips/repository";
  import type { TMorphFrom } from "../../morph";
  import type { TInteraction } from "../../types";

  import { tryCatch } from "@eoussama/core";
  import { untrack } from "svelte";
  import { i18n } from "~/lib/i18n";

  import { detectKind, retag } from "../../../clips/detect";
  import { CLIP_LIMITS } from "../../../clips/limits";
  import { isImageClip, maskContent, normalizeContent, normalizeTag } from "../../../clips/model";
  import { shortcutFor } from "../../../shortcuts";
  import { formatMoment, wasEdited } from "../../../time";
  import Button from "../../controls/button.svelte";
  import Input from "../../controls/input.svelte";
  import Tags from "../../controls/tags.svelte";
  import Toggle from "../../controls/toggle.svelte";
  import Tip from "../../layout/tip.svelte";
  import { fly } from "../../transitions";
  import Modal from "../modal.svelte";
  import FilePreview from "./file-preview.svelte";



  type TProps = {
    /** What the detail is for; viewing switches to updating on Edit. */
    mode?: TInteraction;
    /** The clip to show or change; `null` when saving a new one. */
    clip?: TClip | null;
    /** What a new clip starts out holding, such as text just pasted. */
    draft?: string;
    /** What the detail grows out of (a clip's row, the new clip action), and shrinks back into. */
    morphFrom?: TMorphFrom | null;
    /** Called with the fields to save. */
    onsave?: (fields: TClipFields, changed: TClipPatch) => Promise<void>;
    onclose?: () => void;
    ondelete?: () => void;
    /** Asks for the PIN before sensitive content is shown. @returns whether it may be. */
    onreveal?: () => Promise<boolean>;
    /** Copies the clip's content (a file's: an image as one, any other file saved). @returns whether it did, when it can tell. */
    oncopy?: () => Promise<boolean> | void;
    /** Reads a file clip's bytes, for its preview. */
    onfile?: () => Promise<Blob | null>;
    /** Keeps the clip on this device, or syncs it. @returns why it couldn't be, if it couldn't. */
    onsynced?: (synced: boolean) => Promise<"sync-full" | "sync-unavailable" | null>;
  };

  let {
    mode = $bindable("view"),
    clip = null,
    draft = "",
    morphFrom = null,
    onsave,
    onclose,
    ondelete,
    onreveal,
    oncopy,
    onfile,
    onsynced,
  }: TProps = $props();

  // A file or screenshot: shown whole rather than as text, kept on the device, never sensitive.
  const file = $derived(clip?.file ?? null);
  // Any file but an image can't go on the clipboard: it's saved instead.
  const saves = $derived(file !== null && clip !== null && !isImageClip(clip));

  /**
   * The fields the form starts from, and returns to on reset.
   *
   * @returns The clip's fields, or empty ones for a new clip.
   */
  function initialFields(): TClipFields {
    return {
      title: clip?.title ?? "",
      content: clip?.content ?? draft,
      tags: [...(clip?.tags ?? [])],
      sensitive: clip?.sensitive ?? false,
    };
  }

  const start = initialFields();
  let initial = $state.raw(start);

  /**
   * What the content holds to begin with, as far as detection is concerned:
   * nothing for a new clip, so text it starts out with gets its tag too.
   *
   * @returns The kind.
   */
  function initialKind(): TClipKind | null {
    return mode === "creation" ? null : detectKind(initial.content);
  }

  /**
   * Whether sensitive content starts out shown: only when opened to be changed, which already asked for the PIN.
   *
   * @returns Whether it is shown.
   */
  function initiallyRevealed(): boolean {
    return mode !== "view";
  }

  let title = $state(start.title);
  let content = $state(start.content);
  let tags = $state([...start.tags]);
  let sensitive = $state(start.sensitive);

  // A sealed clip, opened while it's shown (its PIN just given): its content comes in.
  $effect(() => {
    const opened = clip?.content ?? "";

    untrack(() => {
      if (mode !== "creation" && initial.content.length === 0 && opened.length > 0) {
        initial = { ...initial, content: opened };
        content = opened;
      }
    });
  });
  let newTagText = $state("");
  let loading = $state(false);
  let validated = $state(false);
  let syncProblem = $state<"sync-full" | "sync-unavailable" | null>(null);
  let movingSync = $state(false);
  // Copied a moment ago: the button says so.
  let copied = $state(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  // A save or a move to or from sync that failed; the dialog stays open to try again.
  let failed = $state(false);
  let revealed = $state(initiallyRevealed());
  // What the content holds, as last detected; its tag is the one detection may take back off.
  let detected = $state(initialKind());
  let sensitiveTouched = $state(false);
  // What detection just did, said to screen readers, which don't see a tag or the switch change while typing.
  let detection = $state("");

  const TITLES: Record<TInteraction, string> = {
    creation: i18n.t("detail.titleCreate"),
    update: i18n.t("detail.titleUpdate"),
    view: i18n.t("detail.titleView"),
  };

  const readonly = $derived(mode === "view");
  // Sensitive content shows as dots until revealed.
  const hidden = $derived(initial.sensitive && !revealed);
  // Code reads in a monospace font, here as in the list.
  const isCode = $derived(detectKind(content) === "code");
  const contentInvalid = $derived(validated && normalizeContent(content).length === 0);
  const dirty = $derived(title !== initial.title
    || content !== initial.content
    || sensitive !== initial.sensitive
    || tags.join("\n") !== initial.tags.join("\n")
    || newTagText.length > 0);
  // A new clip can be saved right away (empty content gets its error); a change needs something changed.
  const valid = $derived(mode === "creation" || dirty);

  // While writing, the content's kind becomes a tag, and a new clip is sensitive while it holds a password
  // (until the switch is set by hand), so a word that only looks like one while being typed doesn't stay hidden.
  $effect(() => {
    if (readonly) {
      return;
    }

    const next = detectKind(content);

    untrack(() => applyKind(next));
  });

  /**
   * Brings the tags and sensitivity up to date with what the content holds.
   *
   * @param next The kind detected now.
   */
  function applyKind(next: TClipKind | null): void {
    if (next === detected) {
      return;
    }

    tags = retag(tags, detected, next);

    const marked = mode === "creation" && !sensitiveTouched && next === "password";

    if (mode === "creation" && !sensitiveTouched) {
      sensitive = marked;
    }

    detection = next === null ? "" : marked ? i18n.t("detail.detectedSensitive", [next]) : i18n.t("detail.detected", [next]);
    detected = next;
  }

  /**
   * Copies the clip's content, then says so on the button for a second.
   *
   * @returns Once copied, or right away when the PIN wasn't given.
   */
  async function onCopy(): Promise<void> {
    // A sensitive clip not shown yet asks for the PIN first.
    if (initial.sensitive && !revealed && !((await onreveal?.()) ?? true)) {
      return;
    }

    // Said on the button only once it's done: an image's copy can fail.
    if ((await oncopy?.()) === false) {
      return;
    }

    copied = true;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied = false), 1_000);
  }

  /**
   * Shows or hides sensitive content; showing it asks for the PIN.
   *
   * @returns Once done.
   */
  async function onToggleReveal(): Promise<void> {
    if (revealed) {
      revealed = false;
    }
    else {
      revealed = (await onreveal?.()) ?? true;
    }
  }

  /**
   * Keeps the clip on this device, or syncs it again.
   *
   * @param synced Whether it should be synced.
   * @returns Once moved, or once it is clear it can't be.
   */
  async function onSynced(synced: boolean): Promise<void> {
    movingSync = true;

    const [error, problem] = await tryCatch(async () => onsynced?.(synced));

    movingSync = false;
    failed = error !== null;
    syncProblem = problem ?? null;
  }

  /**
   * Switches to editing; a hidden sensitive clip asks for the PIN first.
   *
   * @returns Once switched, or right away when the PIN wasn't given.
   */
  async function onEdit(): Promise<void> {
    if (hidden && !((await onreveal?.()) ?? true)) {
      return;
    }

    revealed = true;
    mode = "update";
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

    // The content may be what it was (a pasted password): detect it again from the start.
    detected = initialKind();
    sensitiveTouched = false;

    if (!readonly) {
      applyKind(detectKind(content));
    }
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

    // A tag typed but not added yet is saved too, as the button it enabled promises.
    const pending = normalizeTag(newTagText);
    const saved = pending.length === 0 || tags.includes(pending) ? tags : [...tags, pending].slice(0, CLIP_LIMITS.maxTags);

    try {
      loading = true;
      // What changed, apart: an update sends only that, so what another device changed meanwhile stays.
      const changed: TClipPatch = {
        ...(title === initial.title ? {} : { title }),
        ...(content === initial.content ? {} : { content }),
        ...(saved.join(",") === initial.tags.join(",") ? {} : { tags: saved }),
        ...(sensitive === initial.sensitive ? {} : { sensitive }),
      };

      await onsave?.({ title, content, tags: saved, sensitive }, changed);
      onclose?.();
    }
    catch {
      failed = true;
    }
    finally {
      loading = false;
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

{#snippet copying()}
  <div class="modal__control modal__control--copy">
    <Button
      ripple
      icon={copied ? "check" : saves ? "fileDownload" : "contentCopy"}
      label={i18n.t(saves ? (copied ? "item.downloaded" : "item.download") : copied ? "item.copied" : "item.copy")}
      variant="fill"
      color="primary"
      onclick={() => void onCopy()}
    />
  </div>
{/snippet}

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
      label={mode === "creation" ? i18n.t("detail.actionCreate") : i18n.t("detail.actionUpdate")}
      type="submit"
      variant="fill"
      color="primary"
      disabled={!valid}
      onclick={() => void onValidate()}
    />
  </div>
{/snippet}

<Modal title={TITLES[mode]} {morphFrom} foot={readonly ? copying : actions} onclose={() => onclose?.()}>
  {#snippet controls()}
    {#if readonly}
      <div class="modal__control modal__control--delete" transition:fly={{ x: -5, duration: 200 }}>
        <!-- Deleted at once: the popup offers to undo it. -->
        <Tip message={i18n.t("detail.delete")} position="bottom">
          <Button
            ripple
            icon="delete"
            ariaLabel={i18n.t("detail.delete")}
            size="small"
            variant="fill"
            color="failure"
            onclick={() => ondelete?.()}
          />
        </Tip>
      </div>

      {#if clip !== null && file === null}
        <div class="modal__control modal__control--sync" transition:fly={{ x: -5, duration: 200, delay: 50 }}>
          <Tip message={i18n.t(clip.location === "sync" ? "detail.keepOnDevice" : "detail.syncIt")} position="bottom">
            <Button
              ripple
              icon={clip.location === "sync" ? "smartphone" : "sync"}
              ariaLabel={i18n.t(clip.location === "sync" ? "detail.keepOnDevice" : "detail.syncIt")}
              size="small"
              variant="fill"
              color="primary"
              loading={movingSync}
              onclick={() => void onSynced(clip.location !== "sync")}
            />
          </Tip>
        </div>
      {/if}

      <div class="modal__control modal__control--edit" transition:fly={{ x: -5, duration: 200, delay: 100 }}>
        <Tip message={i18n.t("detail.edit")} position="bottom">
          <Button ripple icon="edit" ariaLabel={i18n.t("detail.edit")} size="small" variant="fill" color="primary" onclick={() => void onEdit()} />
        </Tip>
      </div>

      {#if initial.sensitive}
        <div class="modal__control modal__control--visibility" transition:fly={{ x: -5, duration: 200, delay: 150 }}>
          <Tip message={i18n.t("item.visibility")} position="bottom">
            <Button
              ripple
              disabled={loading}
              icon={revealed ? "visibilityOff" : "visibility"}
              ariaLabel={i18n.t("item.visibility")}
              size="small"
              variant="fill"
              color="primary"
              onclick={() => void onToggleReveal()}
            />
          </Tip>
        </div>
      {/if}
    {/if}
  {/snippet}

  <div class="detail">
    <!-- Read only, a clip without a title shows no empty field for one. -->
    {#if !readonly || title.length > 0}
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
    {/if}

    <div class="detail__input detail__input--content">
      {#if file !== null}
        <FilePreview {file} load={onfile} />
      {:else if hidden}
        <Input name="content" readonly type="editor" label={i18n.t("item.hiddenContent")} value={maskContent(initial.content)} />
      {:else}
        <Input
          name="content"
          disabled={loading}
          {readonly}
          type="editor"
          error={contentInvalid}
          errorMsg={i18n.t("detail.contentRequired")}
          label={i18n.t("detail.contentLabel")}
          monospace={isCode}
          maxlength={CLIP_LIMITS.maxContentLength}
          bind:value={content}
        />
      {/if}
    </div>

    {#if !readonly && file === null}
      <div class="detail__input detail__input--sensitive" transition:fly={{ x: 5, duration: 200 }}>
        <Toggle label={i18n.t("detail.sensitive")} disabled={loading} {readonly} bind:value={sensitive} ontoggle={() => (sensitiveTouched = true)} />
      </div>
    {/if}

    <!-- Read only, a clip without tags has no tags to show, nor a heading for them. -->
    {#if !readonly || tags.length > 0}
      <div class="detail__input detail__input--tags">
        <Tags label={i18n.t("detail.tags")} disabled={loading} {readonly} bind:newTagText bind:value={tags} />
      </div>
    {/if}

    {#if readonly && clip !== null}
      <p class="detail__sync">
        {i18n.t(file !== null ? "detail.fileKept" : clip.location === "sync" ? "detail.synced" : clip.keepOnDevice ? "detail.kept" : "detail.waiting")}
      </p>

      {#if syncProblem !== null}
        <p class="detail__problem" role="alert">{i18n.t(syncProblem === "sync-full" ? "detail.syncFull" : "detail.syncOff")}</p>
      {/if}

      {#if failed}
        <p class="detail__problem" role="alert">{i18n.t("common.failed")}</p>
      {/if}

      <p class="detail__meta">
        <span>{i18n.t("detail.saved", [formatMoment(clip.createdAt, i18n.t("meta.lang"))])}</span>
        {#if wasEdited(clip.createdAt, clip.updatedAt)}
          <span>{i18n.t("detail.edited", [formatMoment(clip.updatedAt, i18n.t("meta.lang"))])}</span>
        {/if}
      </p>
    {/if}

    <p class="sr-only" role="status">{detection}</p>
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

    &__sync {
      margin: 0 0 6px 0;

      font-size: 11px;
      color: var(--color-primary-text);
    }

    &__problem {
      margin: -2px 0 8px 0;

      font-size: 11px;
      color: var(--color-failure-strong);
    }

    &__meta {
      display: flex;
      flex-direction: column;

      margin: -6px 0 $spacing 0;

      font-size: 11px;
      color: var(--color-primary-text);
    }
  }
</style>
