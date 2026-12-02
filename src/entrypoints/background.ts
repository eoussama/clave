import { browser } from "wxt/browser";
import { i18n } from "#i18n";

import { FLUSH_ALARM } from "~/lib/clips/limits";
import { createClipRepository } from "~/lib/clips/sync-repository";
import { createSelectionMenu, saveSelection } from "~/lib/selection-menu";



/**
 * Runs without a popup open: writes pending changes to sync once the popup
 * has closed, retries when the write limits held them back, and saves text
 * selected on a page from its context menu.
 */
export default defineBackground(() => {
  const repository = createClipRepository();
  // Firefox for Android has no context menus.
  const menus = browser.contextMenus as typeof browser.contextMenus | undefined;

  const flush = (): void => {
    repository.flush().catch((error: unknown) => console.error("[clave] Could not write pending changes.", error));
  };

  const setUp = (): void => {
    flush();

    if (menus !== undefined) {
      createSelectionMenu(menus, i18n.t("menuSaveSelection")).catch((error: unknown) => console.error("[clave] Could not add the context menu.", error));
    }
  };

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM) {
      flush();
    }
  });

  menus?.onClicked.addListener((click) => {
    void saveSelection(click, async fields => repository.add(fields), browser.action);
  });

  browser.runtime.onInstalled.addListener(setUp);
  browser.runtime.onStartup.addListener(setUp);
});
