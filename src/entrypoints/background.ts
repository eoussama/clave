import { browser } from "wxt/browser";
import { i18n } from "#i18n";

import { createClipMenus, readField, saveFromMenu } from "~/lib/clip-menu";
import { FLUSH_ALARM } from "~/lib/clips/limits";
import { createClipRepository } from "~/lib/clips/sync-repository";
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
  // Firefox for Android has no context menus, and no address bar keywords.
  const menus = browser.contextMenus as typeof browser.contextMenus | undefined;
  const omnibox = browser.omnibox as typeof browser.omnibox | undefined;

  let menuTimer: ReturnType<typeof setTimeout> | undefined;
  // The clips the paste menu offers now, so it's only made again when they change.
  let offered = "";

  const flush = (): void => repository.flushInBackground();

  const refreshMenus = async (force: boolean): Promise<void> => {
    if (menus === undefined) {
      return;
    }

    const choices = pasteChoices((await repository.load()).clips);
    const key = JSON.stringify(choices);

    if (force || key !== offered) {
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

  // Chrome reads suggestions as markup; Firefox shows them as they are.
  omnibox?.setDefaultSuggestion({ description: i18n.t("omniboxDefault") });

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
