/// <reference types="vite/client" />

/** A PNG served as WebP by `vite.config.ts`: its URL. */
declare module "*.png?webp" {
  const src: string;

  export default src;
}

/** The extension's version, set by `vite.config.ts`. */
declare const __VERSION__: string;

/** The store pages from `site/stores.json`, set by `vite.config.ts`; `""` for a store not live yet, `"soon"` for one coming soon. */
declare const __STORES__: Record<"chrome" | "edge" | "firefox", string>;

/** Whether `branding/video` has the trailer, and its poster's URL on the site if it has one, set by `vite.config.ts`. */
declare const __TRAILER__: { video: boolean; poster: string | null };
