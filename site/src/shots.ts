import createDark from "../../showcase/create-dark.png?webp";
import createLight from "../../showcase/create-light.png?webp";
import detailDark from "../../showcase/detail-dark.png?webp";
import detailLight from "../../showcase/detail-light.png?webp";
import homeDark from "../../showcase/home-dark.png?webp";
import homeLight from "../../showcase/home-light.png?webp";
import pinDark from "../../showcase/pin-dark.png?webp";
import pinLight from "../../showcase/pin-light.png?webp";
import searchDark from "../../showcase/search-dark.png?webp";
import searchLight from "../../showcase/search-light.png?webp";
import settingsDark from "../../showcase/settings-dark.png?webp";
import settingsLight from "../../showcase/settings-light.png?webp";
import shortcutsDark from "../../showcase/shortcuts-dark.png?webp";
import shortcutsLight from "../../showcase/shortcuts-light.png?webp";



/** A showcase scene, as WebP, in each color scheme. */
export type TShot = { light: string; dark: string };

/**
 * The showcase screenshots the site shows (`pnpm showcase` takes them), each
 * in light and dark; the page shows the one matching the visitor's scheme.
 */
export const SHOTS = {
  create: { light: createLight, dark: createDark },
  detail: { light: detailLight, dark: detailDark },
  home: { light: homeLight, dark: homeDark },
  pin: { light: pinLight, dark: pinDark },
  search: { light: searchLight, dark: searchDark },
  settings: { light: settingsLight, dark: settingsDark },
  shortcuts: { light: shortcutsLight, dark: shortcutsDark },
} as const satisfies Record<string, TShot>;

/** The popup's size, in CSS pixels; the shots have twice the pixels. */
export const POPUP = { width: 380, height: 520 };
