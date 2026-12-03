import detailDark from "../../showcase/detail-dark.png?webp";
import detailLight from "../../showcase/detail-light.png?webp";
import homeAr from "../../showcase/home-ar.png?webp";
import homeDark from "../../showcase/home-dark.png?webp";
import homeFr from "../../showcase/home-fr.png?webp";
import homeLight from "../../showcase/home-light.png?webp";
import menuAr from "../../showcase/menu-ar.png?webp";
import menuDark from "../../showcase/menu-dark.png?webp";
import menuFr from "../../showcase/menu-fr.png?webp";
import menuLight from "../../showcase/menu-light.png?webp";
import pinDark from "../../showcase/pin-dark.png?webp";
import pinLight from "../../showcase/pin-light.png?webp";
import qrDark from "../../showcase/qr-dark.png?webp";
import qrLight from "../../showcase/qr-light.png?webp";
import selectDark from "../../showcase/select-dark.png?webp";
import selectLight from "../../showcase/select-light.png?webp";
import settingsDark from "../../showcase/settings-dark.png?webp";
import settingsLight from "../../showcase/settings-light.png?webp";
import settingsPinDark from "../../showcase/settings-pin-dark.png?webp";
import settingsPinLight from "../../showcase/settings-pin-light.png?webp";
import snippetDark from "../../showcase/snippet-dark.png?webp";
import snippetLight from "../../showcase/snippet-light.png?webp";
import sortDark from "../../showcase/sort-dark.png?webp";
import sortLight from "../../showcase/sort-light.png?webp";
import undoDark from "../../showcase/undo-dark.png?webp";
import undoLight from "../../showcase/undo-light.png?webp";



/** A showcase scene, as WebP, in each color scheme. */
export type TShot = { light: string; dark: string };

/**
 * The showcase screenshots the site shows (`pnpm showcase` takes them), each
 * in light and dark; the page shows the one matching the visitor's scheme.
 */
export const SHOTS = {
  detail: { light: detailLight, dark: detailDark },
  home: { light: homeLight, dark: homeDark },
  menu: { light: menuLight, dark: menuDark },
  pin: { light: pinLight, dark: pinDark },
  qr: { light: qrLight, dark: qrDark },
  select: { light: selectLight, dark: selectDark },
  settings: { light: settingsLight, dark: settingsDark },
  settingsPin: { light: settingsPinLight, dark: settingsPinDark },
  snippet: { light: snippetLight, dark: snippetDark },
  sort: { light: sortLight, dark: sortDark },
  undo: { light: undoLight, dark: undoDark },
} as const satisfies Record<string, TShot>;

/** The same popup in French (light) and in Arabic (dark, right to left). */
export const LANGUAGE_SHOTS = {
  home: { fr: homeFr, ar: homeAr },
  menu: { fr: menuFr, ar: menuAr },
} as const;

/** The popup's size, in CSS pixels; the shots have twice the pixels. */
export const POPUP = { width: 380, height: 520 };
