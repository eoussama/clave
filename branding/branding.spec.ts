import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { test } from "@playwright/test";
import sharp from "sharp";



// Store images for `branding/` and the website's link preview, made from the
// logo and the showcase screenshots. Run with `pnpm branding`, after
// `pnpm showcase` if the popup changed.

const ROOT = resolve(import.meta.dirname, "..");
const OUT = import.meta.dirname;
const LOGO = resolve(ROOT, "src/assets/icon.png");

/**
 * A file as a data URL, so the page needs no file access.
 *
 * @param path The file, from the repository root.
 * @param type Its media type.
 * @returns The data URL.
 */
function dataUrl(path: string, type: string): string {
  return `data:${type};base64,${readFileSync(resolve(ROOT, path)).toString("base64")}`;
}

/**
 * A showcase screenshot as a data URL.
 *
 * @param name Its file name, without the extension (`home-light`).
 * @returns The data URL.
 */
function shot(name: string): string {
  return dataUrl(`showcase/${name}.png`, "image/png");
}

const ICON = dataUrl("src/assets/icon.png", "image/png");

/**
 * Open Sans at one weight, as a font face.
 *
 * @param weight The weight.
 * @returns The `@font-face` rule.
 */
function openSans(weight: number): string {
  const url = dataUrl(`node_modules/@fontsource/open-sans/files/open-sans-latin-${weight}-normal.woff2`, "font/woff2");

  return `@font-face { font-family: "Open Sans"; src: url(${url}) format("woff2"); font-weight: ${weight}; }`;
}

// Clave's palette (src/style/vars/_color.scss): teal, cream and navy, on the popup's pale teal canvas.
const BASE = `
  ${[400, 600, 700, 800].map(openSans).join("\n")}
  :root {
    --teal: #61a3ba;
    --teal-deep: #315e6d;
    --teal-text: #3a7489;
    --cream: #ffffdd;
    --navy: #2d3250;
    --canvas: #f0f6f8;
  }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; }
  body {
    position: relative;
    font-family: "Open Sans", sans-serif;
    color: var(--navy);
    background:
      radial-gradient(60% 70% at 85% 30%, rgb(97 163 186 / 0.28), transparent 70%),
      radial-gradient(50% 60% at 10% 100%, rgb(255 255 221 / 0.9), transparent 70%),
      var(--canvas);
  }
  body.deep {
    color: var(--cream);
    background:
      radial-gradient(55% 80% at 80% 20%, rgb(97 163 186 / 0.55), transparent 70%),
      radial-gradient(45% 60% at 0% 100%, rgb(255 255 221 / 0.12), transparent 70%),
      linear-gradient(135deg, #2d3250 0%, #29495a 55%, #315e6d 100%);
  }
  .popup {
    position: absolute;
    border-radius: 14px;
    border: 1px solid rgb(45 50 80 / 0.1);
    box-shadow: 0 2px 6px rgb(45 50 80 / 0.08), 0 36px 70px -24px rgb(45 50 80 / 0.5);
  }
  .deep .popup { border-color: rgb(255 255 221 / 0.14); box-shadow: 0 40px 80px -24px rgb(0 0 0 / 0.6); }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand img { width: 56px; height: 56px; }
  .brand span { font-size: 26px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; }
  h1 { font-weight: 800; letter-spacing: -0.025em; line-height: 1.05; }
  .accent { color: var(--teal-text); }
  .deep .accent { color: #9fd0e0; }
  p { font-weight: 400; line-height: 1.5; }
  kbd {
    display: inline-block;
    min-width: 1.6em;
    padding: 0 0.4em;
    font: 700 0.78em "Open Sans", sans-serif;
    text-align: center;
    background: white;
    border: 1px solid rgb(45 50 80 / 0.2);
    border-bottom-width: 3px;
    border-radius: 6px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 18px;
    font-weight: 700;
    border-radius: 999px;
  }
`;

interface IPlace {
  x: number;
  y: number;
  h: number;
  r?: number;
  z?: number;
}

interface IImage {
  file: string;
  width: number;
  height: number;
  /** Navy and teal behind cream text, instead of the pale canvas. */
  deep?: boolean;
  html: string;
}

/**
 * A popup screenshot, placed and turned.
 *
 * @param name The showcase screenshot (`home-light`).
 * @param place Where it goes, its height, its turn in degrees and its stacking.
 * @returns The HTML.
 */
function popup(name: string, place: IPlace): string {
  const { x, y, h, r = 0, z = 1 } = place;

  return `<img class="popup" src="${shot(name)}" style="left:${x}px;top:${y}px;height:${h}px;transform:rotate(${r}deg);z-index:${z}" alt="">`;
}

/**
 * The logo and the name.
 *
 * @param size The logo's size, in pixels.
 * @returns The HTML.
 */
function brand(size = 56): string {
  return `<div class="brand"><img src="${ICON}" style="width:${size}px;height:${size}px" alt=""><span style="font-size:${Math.round(size * 0.46)}px">Clave</span></div>`;
}

/**
 * A 1280x800 screenshot: a headline on the left, two popups on the right.
 *
 * @param title The headline.
 * @param body One or two sentences.
 * @param back The popup behind, on the right.
 * @param front The popup in front, on the left.
 * @returns The HTML.
 */
function feature(title: string, body: string, back: string, front: string): string {
  return `
    <div style="position:absolute;left:84px;top:0;bottom:0;width:500px;display:flex;flex-direction:column;justify-content:center;gap:28px">
      ${brand()}
      <h1 style="font-size:64px">${title}</h1>
      <p style="font-size:25px">${body}</p>
    </div>
    ${popup(back, { x: 905, y: 92, h: 600, r: 3, z: 1 })}
    ${popup(front, { x: 640, y: 120, h: 600, r: -2, z: 2 })}`;
}

/**
 * A web page with text selected and its right-click menu open on "Save as Clip".
 *
 * @param place Where the page goes and its width.
 * @param place.x Its left edge.
 * @param place.y Its top edge.
 * @param place.w Its width.
 * @returns The HTML.
 */
function pageWithMenu({ x, y, w }: { x: number; y: number; w: number }): string {
  const line = (width: number): string => `<div style="height:12px;width:${width}%;margin-top:14px;border-radius:6px;background:#e3e8ee"></div>`;

  return `
    <div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:560px;background:white;border-radius:14px;box-shadow:0 36px 70px -24px rgb(45 50 80 / 0.45);overflow:hidden;z-index:1">
      <div style="display:flex;align-items:center;gap:8px;height:44px;padding:0 16px;background:#eef2f5">
        <span style="width:12px;height:12px;border-radius:50%;background:#f17b6f"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#f6c454"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#62c98b"></span>
        <span style="margin-left:16px;flex:1;height:26px;border-radius:13px;background:white;font-size:13px;line-height:26px;padding-left:14px;color:#7a8394">example.com/docs/getting-started</span>
      </div>
      <div style="padding:34px 40px">
        <div style="height:22px;width:60%;border-radius:8px;background:#cfd8e0"></div>
        ${line(92)}${line(86)}${line(90)}
        <p style="margin-top:22px;font-size:19px;color:#3b4256">Your API key: <span style="padding:2px 4px;background:rgb(97 163 186 / 0.35);border-radius:3px">sk-live-7Hq2Rm4Wx9</span></p>
        ${line(88)}${line(70)}${line(84)}${line(60)}
      </div>
    </div>
    <div style="position:absolute;left:${x + 250}px;top:${y + 250}px;width:300px;padding:6px;background:white;border-radius:10px;box-shadow:0 18px 40px -12px rgb(45 50 80 / 0.45), 0 0 0 1px rgb(45 50 80 / 0.08);font-size:16px;z-index:3">
      <div style="padding:8px 14px;color:#3b4256">Copy</div>
      <div style="padding:8px 14px;color:#3b4256">Search the web for “sk-live…”</div>
      <div style="height:1px;margin:6px 8px;background:#e3e8ee"></div>
      <div style="display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:6px;background:rgb(97 163 186 / 0.16);font-weight:700">
        <img src="${ICON}" style="width:22px;height:22px" alt="">Save as Clip
      </div>
      <div style="padding:8px 14px;color:#3b4256">Inspect</div>
    </div>`;
}

const IMAGES: Array<IImage> = [
  // Screenshots, 1280x800 for all three stores.
  {
    file: "screenshots/1-overview.png",
    width: 1280,
    height: 800,
    html: feature(
      `The only clipboard manager <span class="accent">that matters</span>`,
      `Save what you copy, find it in a keystroke, and copy it back with a click. Open it with <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>.`,
      "home-dark",
      "home-light",
    ),
  },
  {
    file: "screenshots/2-search.png",
    width: 1280,
    height: 800,
    html: feature(
      `Find any clip <span class="accent">in a keystroke</span>`,
      `Search titles, tags and content as you type. Links, emails, numbers and passwords are tagged for you.`,
      "create-light",
      "search-light",
    ),
  },
  {
    file: "screenshots/3-sensitive.png",
    width: 1280,
    height: 800,
    html: feature(
      `Secrets stay <span class="accent">secret</span>`,
      `Sensitive clips stay hidden behind your PIN, and lock again after 15 minutes.`,
      "home-dark",
      "pin-light",
    ),
  },
  {
    file: "screenshots/4-save-from-pages.png",
    width: 1280,
    height: 800,
    html: `
      <div style="position:absolute;left:84px;top:56px;width:1112px;display:flex;align-items:flex-end;justify-content:space-between;gap:40px">
        <div>
          ${brand()}
          <h1 style="margin-top:22px;font-size:60px">Save from <span class="accent">any page</span></h1>
        </div>
        <p style="width:440px;font-size:23px">Right-click selected text or a field and pick <b>Save as Clip</b>. A password field's clip is saved as sensitive.</p>
      </div>
      ${pageWithMenu({ x: 84, y: 250, w: 720 })}
      ${popup("home-light", { x: 860, y: 230, h: 520, r: 2, z: 2 })}`,
  },
  {
    file: "screenshots/5-sync-privacy.png",
    width: 1280,
    height: 800,
    html: feature(
      `On every device, <span class="accent">nowhere else</span>`,
      `Synced through your browser account. No sign-up, no servers, no tracking. Export a backup whenever you like.`,
      "shortcuts-light",
      "settings-light",
    ),
  },

  // Promo tiles: Chrome's small and marquee images, Edge's small and large tiles.
  {
    file: "promo/promo-small-440x280.png",
    width: 440,
    height: 280,
    deep: true,
    html: `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center">
        <img src="${ICON}" style="width:108px;height:108px;filter:drop-shadow(0 12px 18px rgb(0 0 0 / 0.35))" alt="">
        <div style="font-size:40px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase">Clave</div>
        <div style="font-size:16px;font-weight:600;opacity:0.85">The only clipboard manager that matters.</div>
      </div>`,
  },
  {
    file: "promo/promo-marquee-1400x560.png",
    width: 1400,
    height: 560,
    deep: true,
    html: `
      <div style="position:absolute;left:96px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:26px">
        ${brand(96)}
        <h1 style="font-size:60px">The only clipboard manager <span class="accent">that matters.</span></h1>
        <p style="font-size:24px;opacity:0.85">Save, search and copy back what you copy. Synced, private, free.</p>
      </div>
      ${popup("home-dark", { x: 1080, y: 70, h: 580, r: 4, z: 1 })}
      ${popup("home-light", { x: 820, y: 52, h: 580, r: -3, z: 2 })}`,
  },

  // The website's link preview (Open Graph).
  {
    file: "../site/public/og.png",
    width: 1280,
    height: 720,
    html: `
      <div style="position:absolute;left:80px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:30px">
        ${brand(84)}
        <h1 style="font-size:76px">The only clipboard manager <span class="accent">that matters.</span></h1>
        <div style="display:flex;gap:14px">
          <span class="pill" style="font-size:24px;color:var(--cream);background:linear-gradient(to right, #315e6d, #407e94)">Free for Chrome, Edge &amp; Firefox</span>
          <span class="pill" style="font-size:24px;background:white;box-shadow:0 0 0 1px rgb(45 50 80 / 0.12)">clave.ouss.es</span>
        </div>
      </div>
      ${popup("home-dark", { x: 1010, y: 70, h: 620, r: 4, z: 1 })}
      ${popup("home-light", { x: 760, y: 50, h: 620, r: -3, z: 2 })}`,
  },
];

for (const image of IMAGES) {
  test(image.file, async ({ page }) => {
    await page.setViewportSize({ width: image.width, height: image.height });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${BASE}</style></head><body class="${image.deep === true ? "deep" : ""}">${image.html}</body></html>`);
    await page.evaluate(async () => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every(img => img.complete));
    await page.screenshot({ path: resolve(OUT, image.file) });
  });
}

// Icons, from the logo's art without the empty space around it. Chrome wants
// 96 pixels of art in its 128-pixel icon; Edge recommends 300 by 300.
const ICONS: Array<{ size: number; art: number }> = [
  { size: 128, art: 96 },
  { size: 300, art: 268 },
  { size: 512, art: 464 },
];

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/**
 * The logo's art, trimmed of the space around it, fitted in a square and centered on a larger one.
 *
 * @param size The square's size.
 * @param art The art's size within it.
 * @param background What's behind the art.
 * @param background.r Red.
 * @param background.g Green.
 * @param background.b Blue.
 * @param background.alpha Opacity, from 0 to 1.
 * @returns The PNG.
 */
async function icon(size: number, art: number, background = CLEAR): Promise<ReturnType<typeof sharp>> {
  const trimmed = await sharp(LOGO).trim().toBuffer();
  const fitted = await sharp(trimmed).resize(art, art, { fit: "contain", background: CLEAR }).toBuffer();
  const border = (size - art) / 2;

  return sharp(fitted).extend({ top: border, bottom: border, left: border, right: border, background: CLEAR }).flatten(background.alpha === 0 ? false : { background }).png();
}

for (const { size, art } of ICONS) {
  test(`icons/icon-${size}.png`, async () => {
    await (await icon(size, art)).toFile(resolve(OUT, `icons/icon-${size}.png`));
  });
}

// The website's tab icon, and the one phones put on their home screen (opaque, on the site's canvas).
test("site icons", async () => {
  await (await icon(64, 60)).toFile(resolve(ROOT, "site/public/favicon.png"));
  await (await icon(180, 136, { r: 240, g: 246, b: 248, alpha: 1 })).toFile(resolve(ROOT, "site/public/apple-touch-icon.png"));
});
