<script lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";
  import type { TClipPatch } from "~/lib/clips/repository";
  import type { TLocale } from "~/lib/locale";
  import type { TOmniboxRequest, TRequestArea } from "~/lib/omnibox";

  import { tryCatch, tryCatchSync } from "@eoussama/core";
  import { onMount, untrack } from "svelte";
  import { browser } from "wxt/browser";
  import { copyImage, copyText } from "~/lib/clipboard";
  import { backupName, toBackup } from "~/lib/clips/backup";

  import { ClipStore } from "~/lib/clips/clips.svelte";
  import { createFileStore, FILE_LIMITS } from "~/lib/clips/files";
  import { isImageClip } from "~/lib/clips/model";
  import { createClipRepository } from "~/lib/clips/sync-repository";
  import Button from "~/lib/components/controls/button.svelte";
  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Loader from "~/lib/components/layout/loader.svelte";
  import SyncButton from "~/lib/components/layout/sync-button.svelte";
  import Tip from "~/lib/components/layout/tip.svelte";
  import Home from "~/lib/components/views/home.svelte";
  import { downloadBlob, downloadText } from "~/lib/download";
  import { browserLocale, i18n } from "~/lib/i18n";
  import { cacheLocale } from "~/lib/locale";
  import { takeOmniboxRequest } from "~/lib/omnibox";
  import { applyTheme } from "~/lib/theme";

  import { describeFile, toPng } from "./files";



  const store = new ClipStore(createClipRepository(), { session: browser.storage.session, files: createFileStore() });
  const version = browser.runtime.getManifest().version;
  // The browser's own language, marked among the choices in the settings.
  const browserLanguage = browserLocale();
  // Set just before the popup opens again in a language picked in the settings, to open them again.
  const REOPEN_KEY = "clave:reopen-settings";

  /**
   * Tells whether the popup was opened again in a language just picked, and forgets it.
   *
   * @returns Whether it was.
   */
  function reopening(): boolean {
    const [, value] = tryCatchSync(() => {
      const stored = globalThis.sessionStorage.getItem(REOPEN_KEY);

      globalThis.sessionStorage.removeItem(REOPEN_KEY);

      return stored;
    });

    return value !== null && value !== undefined;
  }

  // Read out by screen readers when it changes.
  let announcement = $state("");
  let helpOpen = $state(false);
  // Back from picking a language: the settings, as they were left.
  let settingsOpen = $state(reopening());
  // What the address bar asked to show, if the popup was opened from it.
  let request = $state<TOmniboxRequest | null>(null);

  // The picked scheme, on this page and remembered for the next opening (only when it changes, not on every reload).
  const theme = $derived(store.settings.theme);

  $effect(() => {
    if (store.ready) {
      applyTheme(document.documentElement, theme, globalThis.localStorage);
    }
  });

  // The language picked, kept for the next opening. One picked on another device since the last opening
  // shows as soon as the settings first load; picked while the popup is open, from the next opening, so
  // nothing being written is lost.
  let languageLoaded = false;

  $effect(() => {
    if (!store.ready) {
      return;
    }

    const language = store.settings.language;

    untrack(() => {
      if (cacheLocale(globalThis.localStorage, language) && !languageLoaded) {
        globalThis.location.reload();
      }

      languageLoaded = true;
    });
  });

  /**
   * Picks the language, on every device: once saved, the popup opens again in it, on the settings.
   *
   * @param language The language, or `null` for the browser's.
   * @returns Once saved, or right away when it couldn't be.
   */
  async function onLanguage(language: TLocale | null): Promise<void> {
    const [failure] = await tryCatch(async () => store.setLanguage(language));

    if (failure !== null) {
      announcement = i18n.t("common.failed");

      return;
    }

    cacheLocale(globalThis.localStorage, language);
    tryCatchSync(() => globalThis.sessionStorage.setItem(REOPEN_KEY, "1"));
    globalThis.location.reload();
  }

  onMount(() => {
    let stop: (() => void) | undefined;

    void store.start().then(unsubscribe => (stop = unsubscribe));
    void takeOmniboxRequest(browser.storage.session as unknown as TRequestArea, Date.now()).then(taken => (request = taken));

    return () => stop?.();
  });

  /**
   * Saves a new clip.
   *
   * @param fields The clip's fields.
   * @returns The new clip.
   */
  async function onCreate(fields: TClipFields): Promise<TClip> {
    const clip = await store.add(fields);

    announcement = i18n.t("announce.saved");

    return clip;
  }

  /**
   * Saves changes to a clip.
   *
   * @param id The clip ID.
   * @param patch The fields changed.
   * @returns Once saved.
   */
  async function onUpdate(id: string, patch: TClipPatch): Promise<void> {
    await store.update(id, patch);
    announcement = i18n.t("announce.updated");
  }

  /**
   * Deletes clips.
   *
   * @param ids The clip IDs.
   * @returns The clips deleted, to put back.
   */
  async function onDelete(ids: ReadonlyArray<string>): Promise<Array<TClip>> {
    const removed = await store.removeMany(ids);

    announcement = i18n.t("announce.deleted");

    return removed;
  }

  /**
   * Downloads a backup of the clips.
   *
   * @param clips The clips to export.
   */
  function onExport(clips: ReadonlyArray<TClip>): void {
    const now = new Date();

    downloadText(backupName(now), `${JSON.stringify(toBackup(clips, store.settings, now), null, 2)}\n`, "application/json");
    announcement = i18n.t("announce.exported", clips.length);
  }

  /**
   * Copies a clip's content to the clipboard: its text, or another form of it.
   * A file's goes as it is: an image as one, any other file saved, as no file
   * but an image can go on the clipboard from a page.
   *
   * @param clip The clip to copy.
   * @param text What to copy: its content, or another form of it.
   * @returns Whether it was copied (or saved).
   */
  async function onCopy(clip: TClip, text = clip.content): Promise<boolean> {
    const saves = clip.file !== null && !isImageClip(clip);
    const blob = clip.file === null ? null : await store.fileOf(clip.id);
    let done: boolean;

    if (clip.file === null) {
      done = await copyText(text);
    }
    else if (blob === null) {
      done = false;
    }
    else if (saves) {
      downloadBlob(clip.file.name, blob);
      done = true;
    }
    else {
      done = await copyImage(blob, toPng);
    }

    announcement = i18n.t(!done ? "announce.copyFailed" : saves ? "announce.downloaded" : "announce.copied");

    // Noted for the orders by use.
    if (done) {
      void store.markUsed(clip.id);
    }

    return done;
  }

  /**
   * Saves files as clips, on this device: each one described first (an image's
   * size and small picture), those too large left out.
   *
   * @param files The files.
   * @returns Those saved, and the names of those too large.
   */
  async function onFiles(files: ReadonlyArray<File>): Promise<{ saved: Array<TClip>; tooLarge: Array<string> }> {
    const saved: Array<TClip> = [];
    const tooLarge: Array<string> = [];

    for (const file of files) {
      if (file.size > FILE_LIMITS.maxBytes) {
        tooLarge.push(file.name);
        continue;
      }

      saved.push(await store.addFile(await describeFile(file), file));
    }

    if (saved.length > 0) {
      announcement = i18n.t("announce.saved");
    }

    return { saved, tooLarge };
  }
</script>

<div class="root">
  <Loader loading={!store.ready}>
    <Head>
      {#snippet controls()}
        <SyncButton status={store.status} syncing={store.syncing} onsync={() => void store.sync()} />

        <Tip message={i18n.t("settings.title")} position="left">
          <Button
            ripple
            icon="settings"
            ariaLabel={i18n.t("settings.title")}
            size="small"
            variant="fill"
            color="primary"
            onclick={() => (settingsOpen = true)}
          />
        </Tip>

        <Tip message={i18n.t("shortcuts.title")} position="left">
          <Button
            ripple
            icon="keyboard"
            ariaLabel={i18n.t("shortcuts.title")}
            size="small"
            variant="fill"
            color="primary"
            onclick={() => (helpOpen = true)}
          />
        </Tip>
      {/snippet}
    </Head>

    <main class="body">
      <Home
        bind:helpOpen
        bind:settingsOpen
        clips={store.clips}
        locked={store.locked}
        pinSet={store.settings.pin !== null}
        oncreate={onCreate}
        onupdate={onUpdate}
        ondelete={onDelete}
        onrestore={async clips => store.restore(clips)}
        oncopy={onCopy}
        onfiles={onFiles}
        onfile={async id => store.fileOf(id)}
        sort={store.settings.sort}
        onsort={sort => void store.setSort(sort)}
        onreorder={async orders => store.reorder(orders)}
        expireDays={store.settings.expireDays}
        expireSensitiveDays={store.settings.expireSensitiveDays}
        onexpiry={(days, sensitiveDays) => void store.setExpiry(days, sensitiveDays)}
        onunlock={async pin => store.unlock(pin)}
        onsetpin={async (pin, current) => store.setPin(pin, current)}
        onremovepin={async current => store.removePin(current)}
        onresetpin={async () => store.resetPin()}
        status={store.status}
        onexport={onExport}
        onimport={() => void browser.tabs.create({ url: browser.runtime.getURL("/import.html") })}
        onsynced={async (id, synced) => store.setSynced(id, synced)}
        {theme}
        ontheme={theme => void store.setTheme(theme)}
        {request}
        language={store.settings.language}
        {browserLanguage}
        onlanguage={language => void onLanguage(language)}
        {version}
      />
    </main>
  </Loader>

  <Foot {version} />

  <div class="sr-only" role="status" aria-live="polite">{announcement}</div>
</div>

<style lang="scss">
  .root {
    position: relative;

    width: 100%;
    height: 100%;

    display: flex;
    flex-direction: column;

    .body {
      flex: 1;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 60px);

      padding: var(--spacing-padding);
    }
  }
</style>
