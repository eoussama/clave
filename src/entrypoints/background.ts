import type { TLocale } from "~/lib/locale";

import { browser } from "wxt/browser";
import { createClipMenus, readField, saveFromMenu } from "~/lib/clip-menu";

import { createFileStore, FILE_GRACE_MS } from "~/lib/clips/files";
import { FLUSH_ALARM } from "~/lib/clips/limits";
import { createClipRepository } from "~/lib/clips/sync-repository";
import { i18n, loadLocale } from "~/lib/i18n";
import { OMNIBOX_REQUEST, omniboxRequest, suggestClips } from "~/lib/omnibox";
import { insertText, pasteChoices, pastedClipId, pasteFromMenu } from "~/lib/paste-menu";



// How long the paste menu waits for clips to settle before it's made again.
const MENU_DEBOUNCE_MS = 500;
// Once an hour, so clips past their time go even with the popup never opened.
const TIDY_ALARM = "clave:tidy";

/**
 * Runs without a popup open: writes pending changes to sync once the popup
 * has closed, retries when the write limits held them back, and deletes clips
 * past their time. It also runs the context menu (saving selected text or a
 * field as a clip, pasting a clip into a field) and the address bar's `clave`
 * keyword, which suggests clips and opens the popup on the one picked.
 */
export default defineBackground(() => {
  const repository = createClipRepository();
  const files = createFileStore();
  // Firefox for Android has no context menus, and no address bar keywords.
  const menus = browser.contextMenus as typeof browser.contextMenus | undefined;
  const omnibox = browser.omnibox as typeof browser.omnibox | undefined;

  let menuTimer: ReturnType<typeof setTimeout> | undefined;
  // The clips the paste menu offers now, so it's only made again when they change.
  let offered = "";
  // The language picked in the settings, which the menus and the address bar's hint follow; unknown until read.
  let language: TLocale | null | undefined;

  const flush = (): void => repository.flushInBackground();

  /**
   * Follows the language picked in the settings.
   *
   * @param picked The language, or `null` for the browser's.
   * @returns Whether it changed, so the menus are named again.
   */
  const followLanguage = async (picked: TLocale | null): Promise<boolean> => {
    if (picked === language) {
      return false;
    }

    language = picked;
    await loadLocale(picked);
    // Chrome reads suggestions as markup; Firefox shows them as they are.
    omnibox?.setDefaultSuggestion({ description: i18n.t("omniboxDefault") });

    return true;
  };

  const refreshMenus = async (force: boolean): Promise<void> => {
    const { clips, settings } = await repository.load();
    const renamed = await followLanguage(settings.language);

    if (menus === undefined) {
      return;
    }

    const choices = pasteChoices(clips);
    const key = JSON.stringify(choices);

    if (force || renamed || key !== offered) {
      offered = key;
      await createClipMenus(menus, { save: i18n.t("menuSaveClip"), paste: i18n.t("menuPasteClip") }, choices);
    }
  };

  const queueMenus = (force = false): void => {
    clearTimeout(menuTimer);
    menuTimer = setTimeout(() => void refreshMenus(force).catch((error: unknown) => console.error("[clave] Could not update the context menu.", error)), MENU_DEBOUNCE_MS);
  };

  const setUp = (): void => {
    flush();
    queueMenus(true);
    void browser.alarms.create(TIDY_ALARM, { periodInMinutes: 60 });
  };

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM || alarm.name === TIDY_ALARM) {
      flush();
    }

    // The bytes of files deleted (or past their time) a while ago go too.
    if (alarm.name === TIDY_ALARM) {
      void repository.load()
        .then(async ({ clips }) => files.prune(new Set(clips.map(clip => clip.id)), Date.now() - FILE_GRACE_MS))
        .catch((error: unknown) => console.error("[clave] Could not tidy the files kept.", error));
    }
  });

  // Clips changed (here, in the popup, or on another device): the paste menu follows.
  repository.subscribe(() => queueMenus());

  menus?.onClicked.addListener((click, tab) => {
    // Picking an item lends this tab to the extension (activeTab), just long enough to read or fill the field.
    const inFrame = async <T>(frameId: number, run: () => Promise<T>): Promise<T | null> => (tab?.id === undefined ? null : run());

    if (pastedClipId(click.menuItemId) !== null) {
      void pasteFromMenu(click, {
        clip: async id => (await repository.load()).clips.find(clip => clip.id === id),
        insert: async (frameId, text) => (await inFrame(frameId, async () => {
          const [injection] = await browser.scripting.executeScript({ target: { tabId: tab!.id!, frameIds: [frameId] }, func: insertText, args: [text] });

          return injection?.result ?? false;
        })) ?? false,
        used: async id => repository.markUsed(id),
        badge: browser.action,
      });

      return;
    }

    void saveFromMenu(click, {
      add: async fields => repository.add(fields),
      badge: browser.action,
      readField: async frameId => inFrame(frameId, async () => {
        const [injection] = await browser.scripting.executeScript({ target: { tabId: tab!.id!, frameIds: [frameId] }, func: readField });

        return injection?.result ?? null;
      }),
    });
  });

  // The address bar's hint, in the language picked (this runs each time the background wakes).
  void repository.load().then(async ({ settings }) => followLanguage(settings.language)).catch((error: unknown) => console.error("[clave] Could not read the language picked.", error));

  omnibox?.onInputChanged.addListener((text, suggest) => {
    void repository.load().then(({ clips }) => suggest(suggestClips(clips, text, !import.meta.env.FIREFOX)));
  });

  // The popup opens on what was picked, or searched; Enter there copies it.
  omnibox?.onInputEntered.addListener((text) => {
    void browser.storage.session.set({ [OMNIBOX_REQUEST]: omniboxRequest(text, Date.now()) }).then(async () => {
      try {
        await browser.action.openPopup();
      }
      catch {
        await browser.tabs.create({ url: browser.runtime.getURL("/popup.html") });
      }
    });
  });

  browser.runtime.onInstalled.addListener(setUp);
  browser.runtime.onStartup.addListener(setUp);
});
