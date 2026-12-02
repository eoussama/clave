import { browser } from "wxt/browser";

import { FLUSH_ALARM } from "~/lib/clips/limits";
import { createClipRepository } from "~/lib/clips/sync-repository";



/**
 * Runs without a popup open: writes pending changes to sync once the popup
 * has closed, and retries when the write limits held them back.
 */
export default defineBackground(() => {
  const repository = createClipRepository();

  const flush = (): void => {
    repository.flush().catch((error: unknown) => console.error("[clave] Could not write pending changes.", error));
  };

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM) {
      flush();
    }
  });

  browser.runtime.onInstalled.addListener(flush);
  browser.runtime.onStartup.addListener(flush);
});
