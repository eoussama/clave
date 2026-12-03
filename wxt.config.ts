import { defineConfig } from "wxt";



export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  modules: [
    "@wxt-dev/module-svelte",
    "@wxt-dev/i18n/module",
    "@wxt-dev/auto-icons",
  ],
  // Components build their DOM node by node rather than through innerHTML, so
  // the add-on holds no innerHTML assignments (Mozilla's linter flags them).
  svelte: {
    vite: { compilerOptions: { fragments: "tree" } },
  },
  autoIcons: {
    sizes: [128, 96, 48, 32, 16],
  },
  zip: {
    // The sources zip is for Firefox reviewers rebuilding the add-on; leave out local reports and Storybook.
    excludeSources: ["coverage/**", "playwright-report/**", "test-results/**", "storybook-static/**", "reports/**", ".stryker-tmp/**", ".vscode/**", "site/**", "showcase/**", "branding/**"],
  },
  manifest: ({ browser }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    homepage_url: "https://clave.ouss.es",
    action: {
      default_title: "__MSG_extName__",
    },
    // None shows an install warning: clips live in extension storage, the alarm flushes them to sync,
    // and the context menu saves selected text (Firefox for Android has no context menus, and goes without).
    // activeTab and scripting read a field right-clicked for "Save as Clip", or put a clip in it for "Paste a Clip",
    // only when one of those is picked; neither warns at install. In Chrome and Edge, unlimitedStorage keeps the
    // files and screenshots saved as clips (in IndexedDB) from being cleared when the disk runs low; it warns in
    // neither. Firefox keeps an extension's data anyway, and would warn for it, so it goes without.
    permissions: ["storage", "alarms", "contextMenus", "activeTab", "scripting", ...(browser === "firefox" ? [] : ["unlimitedStorage"])],
    // Typing "clave" then a search in the address bar suggests clips (no permission needed).
    omnibox: { keyword: "clave" },
    // Tighter than the default: scripts only from the extension itself, and no plugins or base URL.
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none'",
    },
    commands: {
      _execute_action: {
        description: "__MSG_commandOpen__",
        // Can be changed on the extension shortcuts page of the browser.
        suggested_key: { default: "Alt+Shift+C" },
      },
    },
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "clave@ouss.es",
          strict_min_version: "140.0",
          data_collection_permissions: { required: ["none"] },
        },
        gecko_android: {
          strict_min_version: "142.0",
        },
      },
    }),
  }),
});
