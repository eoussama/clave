<script lang="ts">
  import type { TBackupPreview } from "../../clips/backup";
  import type { TImportMode, TImportResult } from "../../clips/repository";

  import { tryCatch } from "@eoussama/core";
  import { i18n } from "~/lib/i18n";

  import Button from "../controls/button.svelte";
  import Icon from "../icons/icon.svelte";



  type TProps = {
    /** Reads a file's text as a backup. @throws when it isn't one. */
    parse: (text: string) => TBackupPreview;
    /** Imports the clips read. @returns what was added, skipped and removed. */
    onimport: (preview: TBackupPreview, mode: TImportMode) => Promise<TImportResult>;
  };

  const { parse, onimport }: TProps = $props();

  let preview = $state<TBackupPreview | null>(null);
  let fileName = $state("");
  let invalid = $state(false);
  let failed = $state(false);
  let mode = $state<TImportMode>("merge");
  let confirmingReplace = $state(false);
  let importing = $state(false);
  let result = $state<TImportResult | null>(null);
  let dragging = $state(false);

  /**
   * Reads a file picked or dropped.
   *
   * @param file The file.
   * @returns Once read.
   */
  async function read(file: File | undefined): Promise<void> {
    if (file === undefined) {
      return;
    }

    fileName = file.name;
    result = null;
    confirmingReplace = false;

    try {
      preview = parse(await file.text());
      invalid = false;
    }
    catch {
      preview = null;
      invalid = true;
    }
  }

  /**
   * Imports, once replacing is confirmed with a second click.
   *
   * @returns Once imported.
   */
  async function onImport(): Promise<void> {
    if (preview === null) {
      return;
    }

    if (mode === "replace" && !confirmingReplace) {
      confirmingReplace = true;

      return;
    }

    importing = true;

    const [error, done] = await tryCatch(async () => onimport(preview!, mode));

    importing = false;
    // Failed, the preview stays, to try again.
    failed = error !== null;

    if (error !== null) {
      return;
    }

    result = done;
    confirmingReplace = false;
    preview = null;
  }
</script>

<main class="import">
  <header class="import__head">
    <img class="import__logo" src="/images/logo.png" alt={i18n.t("common.logo")} />
    <div>
      <h1 class="import__title">{i18n.t("import.title")}</h1>
      <p class="import__hint">{i18n.t("import.hint")}</p>
    </div>
  </header>

  <label
    class="import__drop"
    class:import__drop--over={dragging}
    ondragover={(event) => {
      event.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={(event) => {
      event.preventDefault();
      dragging = false;
      void read(event.dataTransfer?.files[0]);
    }}
  >
    <span class="import__drop-icon"><Icon name="fileUpload" /></span>
    <span>{i18n.t(fileName === "" ? "import.pick" : "import.picked", [fileName])}</span>
    <input class="sr-only" type="file" accept=".json,application/json" onchange={event => void read(event.currentTarget.files?.[0])} />
  </label>

  {#if invalid}
    <p class="import__error" role="alert">{i18n.t("import.invalid")}</p>
  {/if}

  {#if failed}
    <p class="import__error" role="alert">{i18n.t("common.failed")}</p>
  {/if}

  {#if preview !== null}
    <section class="import__preview" aria-live="polite">
      <p>
        {i18n.t(preview.source === "clave" ? "import.foundClave" : "import.foundSwiftTodo", preview.clips.length)}
        {#if preview.skipped > 0}
          {i18n.t("import.unreadable", preview.skipped)}
        {/if}
      </p>

      <fieldset class="import__modes">
        <legend class="sr-only">{i18n.t("import.how")}</legend>

        <label class="import__mode">
          <input type="radio" name="mode" value="merge" bind:group={mode} onchange={() => (confirmingReplace = false)} />
          <span><strong>{i18n.t("import.merge")}</strong> {i18n.t("import.mergeHint")}</span>
        </label>

        <label class="import__mode">
          <input type="radio" name="mode" value="replace" bind:group={mode} />
          <span><strong>{i18n.t("import.replace")}</strong> {i18n.t("import.replaceHint")}</span>
        </label>
      </fieldset>

      <div class="import__actions">
        <Button
          icon="fileUpload"
          variant="fill"
          color={mode === "replace" ? "failure" : "primary"}
          shine={confirmingReplace}
          loading={importing}
          label={confirmingReplace ? i18n.t("import.replaceConfirm") : i18n.t("import.go", preview.clips.length)}
          disabled={preview.clips.length === 0}
          onclick={() => void onImport()}
        />
      </div>
    </section>
  {/if}

  {#if result !== null}
    <p class="import__done" role="status">
      {i18n.t("import.added", result.added)}
      {#if result.skipped > 0}
        {i18n.t("import.skipped", result.skipped)}
      {/if}
      {#if result.removed > 0}
        {i18n.t("import.removed", result.removed)}
      {/if}
      {i18n.t("import.back")}
    </p>
  {/if}
</main>

<style lang="scss">
  .import {
    display: flex;
    flex-direction: column;
    gap: 16px;

    max-width: 460px;
    margin: 48px auto;
    padding: 24px;

    border-radius: 6px;
    background-color: var(--surface);
    box-shadow: 0 0 20px 0 var(--shadow-color);

    &__head {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    &__logo {
      width: 44px;
    }

    &__title {
      font-size: 16px;
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
    }

    &__hint,
    &__preview p {
      font-size: 13px;
      color: var(--color-text);
    }

    &__drop {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;

      padding: 28px 16px;
      cursor: pointer;

      font-size: 13px;
      text-align: center;
      color: var(--color-primary-text);

      border-radius: 6px;
      border: 2px dashed hsl(var(--color-primary-hsl), var(--l80));
      background-color: hsl(var(--color-primary-hsl), var(--l97));

      transition-duration: 0.2s;
      transition-property: background-color, border-color;

      &:hover,
      &:focus-within,
      &--over {
        border-color: var(--color-primary);
        background-color: hsl(var(--color-primary-hsl), var(--l95));
      }

      &:focus-within {
        outline: 1px solid hsl(var(--color-primary-hsl), var(--l70));
        outline-offset: 1px;
      }

      &-icon {
        display: flex;
        width: 28px;
        height: 28px;
      }
    }

    &__error {
      font-size: 13px;
      color: var(--color-failure-strong);
    }

    &__modes {
      display: flex;
      flex-direction: column;
      gap: 8px;

      margin: 12px 0;
      padding: 0;
      border: none;
    }

    &__mode {
      display: flex;
      align-items: flex-start;
      gap: 8px;

      font-size: 13px;
      color: var(--color-text);
      cursor: pointer;

      input {
        margin-top: 3px;
        accent-color: var(--color-primary);
      }

      strong {
        font-weight: var(--font-weight-bold);
      }
    }

    &__actions {
      display: flex;
      justify-content: flex-end;
    }

    &__done {
      font-size: 13px;
      color: var(--color-success-strong);
    }
  }
</style>
