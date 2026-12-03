import { browser } from "wxt/browser";
import { i18n } from "#i18n";

import { createClipMenu, readField, saveFromMenu } from "~/lib/clip-menu";
import { FLUSH_ALARM } from "~/lib/clips/limits";
import { createClipRepository } from "~/lib/clips/sync-repository";



/**
 * Runs without a popup open: writes pending changes to sync once the popup
 * has closed, retries when the write limits held them back, and saves text
 * selected on a page, or what a field holds, from its context menu.
 */
export default defineBackground(() => {
  const repository = createClipRepository();
  // Firefox for Android has no context menus.
  const menus = browser.contextMenus as typeof browser.contextMenus | undefined;

  const flush = (): void => repository.flushInBackground();

  const setUp = (): void => {
    flush();

    if (menus !== undefined) {
      createClipMenu(menus, i18n.t("menuSaveClip")).catch((error: unknown) => console.error("[clave] Could not add the context menu.", error));
    }
  };

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM) {
      flush();
    }
  });

  menus?.onClicked.addListener((click, tab) => {
    void saveFromMenu(click, {
      add: async fields => repository.add(fields),
      badge: browser.action,
      // Picking the item lends this tab to the extension (activeTab), just long enough to read the field.
      readField: async (frameId) => {
        if (tab?.id === undefined) {
          return null;
        }

        const [injection] = await browser.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frameId] }, func: readField });

        return injection?.result ?? null;
      },
    });
  });

  browser.runtime.onInstalled.addListener(setUp);
  browser.runtime.onStartup.addListener(setUp);
});
