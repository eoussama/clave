# Trailer

| File | Size | Use |
| --- | --- | --- |
| `trailer.mp4` | 1920 × 1080, 60 fps, 44 s, H.264 + AAC | For YouTube, then the Chrome and Edge listings (both take a YouTube link), the README and the website. |
| `thumbnail.png` | 1280 × 720 | The YouTube thumbnail. |

**Status: in progress.** The pipeline, the music cut and its beat map, the sound, the motion language, the cold open, the drop and the end card are done. The product shots (bars 3 to 11 below) are placeholders until the extension's UI is final. `pnpm render` makes a draft in `.render/`. `trailer.mp4` and `thumbnail.png` aren't committed yet.

The trailer is one continuous piece of motion design, rendered from code: an HTML composition on a seekable timeline ([GSAP](https://gsap.com)), captured frame by frame in Chromium ([Playwright](https://playwright.dev)) and encoded with ffmpeg ([ffmpeg-static](https://github.com/eugeneware/ffmpeg-static)). Nothing in it is a screenshot. The interface is rebuilt in HTML and CSS from the extension's own sources: its palette comes from `src/style/vars/_color.scss`, its icons from `src/lib/components/icons/icons.ts` and its logo from `src/assets/icon.png`, all read at render time. Every move is placed on the music's beat grid.

## Storyboard

Times are in seconds from the start. Bars are the music's, from the drop (see [Beat map](#beat-map)).

| When | Music | Shot |
| --- | --- | --- |
| 0.00 | Intro, plucked arpeggios, no drums | **Cold open: "Your clipboard forgets."** In the dark, <kbd>Ctrl</kbd> + <kbd>C</kbd> rise. On the 3rd beat they're pressed and a copied link lands in a single slot. "Copy *something.*" |
| 2.24 | Intro bar 2 | <kbd>Ctrl</kbd>+<kbd>C</kbd> again: an email knocks the link out of the slot, and it tumbles away into the dark. "Copy something *else.*" Then a phone number and a password, each knocking out the last. |
| 4.49 | Intro bar 3 | Copies on every beat, then every half and quarter beat. Each one lost spins off into depth of field. "Copy. Copy. *Copy.*", a word per beat. |
| 6.73 | Intro bar 4 (3 beats) | The camera pulls back on a field of everything lost, forty snippets drifting in the dark. "Your clipboard *forgets.*" |
| 8.41 | The break: 3 beats of near silence | Everything spirals into one point. The logo's outline draws itself in light where it's gone, over a long reverse whoosh. |
| **10.18** | **The drop**: the drums come in (bar 1) | The real logo lands with a soft boom. Day breaks from the center as the frame turns from the dark theme to the light one. "Clave" falls in, letter by letter. |
| 11.35 | Bar 1, backbeat | "*remembers.*" completes the line: "Clave remembers." |
| 12.53 | Bar 2 | *Final:* the logo flies into the popup's header (a match cut). The popup builds itself around it, and the lost snippets from the open snap into place as its rows: chaos into order. *Draft:* the lockup holds. |
| 14.88 | Bar 3 (F) | **Save.** A web page: text selected, right-click, *Save as Clip*. The selection lifts off the page and flies into the popup as the new top row, which flashes. Its kind is detected and its tile turns to a link or an email. A paste (<kbd>Ctrl</kbd>+<kbd>V</kbd>) in the popup does the same. |
| 17.24 | Bar 4, the fill (C) | **Lock.** A password field, right-click, *Save as Clip*: it's saved as sensitive, with an amber lock tile and its content masked. A padlock snaps shut on the fill's accent. The PIN prompt, dots filling; "Encrypted". |
| 19.59 | Bar 5: the melody comes in | **Find.** "inv" typed in the search: the list filters as it's typed, the rows that no longer match sliding away. The same search from the address bar with the `clave` keyword. |
| 21.94 | Bar 6 | **Organize.** A clip pinned to the top (the pin lands on the downbeat), the sort menu, a row dragged by its handle while the others make room, a few rows selected with the action bar. |
| 24.30 | Bar 7 (F) | **Paste anywhere.** The right-click menu on a clip (Copy, Copy as, Open, Edit, Pin, QR, Delete). Then, from a page's own right-click menu, a clip pasted straight into a field. A delete, and its undo. |
| 26.65 | Bar 8 (F) | **Snippets.** "Hi {name}, your order ships {date}": {date} fills itself in, {name} is typed into its field, and the result is copied. |
| 29.00 | Bar 9 (Am) | **Everywhere.** The camera pulls back on a laptop and a phone (Firefox or Edge for Android). A clip travels from one to the other through the browser's sync. "No sign-up. No server. No tracking." The QR code dialog sends a clip to the phone. |
| 31.35 | Bar 10 (F) | **Light, dark, your language.** A diagonal wipe turns the popup dark on the downbeat. On the next beats its labels change language. |
| 33.71 | Bar 11 (C) | **"And so much more."** A wall of features flies past in 3D, each a small loop: no duplicates, auto-expiry, export and import, keyboard shortcuts, copy transforms, smart previews (links, colors, code), recently and most used. |
| 36.06 | Bar 12, the last fill | The camera swings down. <kbd>Alt</kbd>, <kbd>Shift</kbd> and <kbd>C</kbd> come up, one on each beat, and are pressed together just after the 4th. |
| **38.41** | **The closing chord** (bar 13) | **End card.** The logo, "Clave", "The only clipboard manager that matters.", <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>, **clave.ouss.es**, and "Free and open source · Chrome · Edge · Firefox". It holds while the chord rings out, then fades to black by 44.0. |

### What each product shot needs from the final UI

The recreation in `src/lib/ui.js` and `src/style.css` follows the components' markup and styles (class names included), so each change can be carried over. New icons added to `icons.ts` are picked up on their own.

| Bar | Shot | Needs |
| --- | --- | --- |
| 2 | Popup assembles | The final popup: head (logo, name, tagline, buttons), the *Save a new clip...* action, the search bar with its sort button, the row (tile, title, tags, content, age, pin mark, grab handle, controls), the foot. |
| 3 | Save | The page's right-click menu entry (*Save as Clip*), the toolbar badge (*+1*), the new row's highlight, the kind tiles. |
| 4 | Lock | A sensitive row, the PIN prompt, how encryption shows (if it does), how long it stays unlocked. |
| 5 | Find | The search results and match highlighting (if any). The address-bar suggestion for `clave` (its wording). |
| 6 | Organize | The pin icon and where pinned clips sit, the sort menu and its options, the grab handle and a row being dragged, multi-select (checkboxes, action bar). |
| 7 | Paste anywhere | The clip's right-click menu (items, icons, *Copy as* and its transforms), the page's right-click entry for pasting a clip, the undo toast. |
| 8 | Snippets | The placeholder syntax (`{date}`, fill-in fields) and the dialog that fills them. |
| 9 | Everywhere | The sync button's states, *on this device only*, the QR code dialog, the popup on a phone (full screen). |
| 10 | Light, dark, languages | The dark popup, the languages shipped, and the action and tagline in each. |
| 11 | More | The exact names and looks of: no duplicates, auto-expiry, export and import, shortcuts, copy transforms, smart previews, recently and most used. |
| 13 | End card | Confirm <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>, clave.ouss.es, and the browsers. |

## Beat map

The music is cut once, in the main section, a half-phrase on, F to C. Everything from that fill to the end is the track as written. `pnpm beats` measures and checks all of this.

| Section | Tempo | Times (s) |
| --- | --- | --- |
| Intro | 107 BPM, beat 0.561 s | bars at 0.000, 2.243, 4.486, 6.729 (the 4th is 3 beats long) |
| Break | 102 BPM | 8.411, 9.000, 9.588 |
| Main | 102 BPM, beat 0.588 s, bar 2.353 s | see below |

| Bar | Source bar (chord) | Beat 1 | Beat 2 | Beat 3 | Beat 4 |
| --- | --- | --- | --- | --- | --- |
| 1 | A1 (C), **drop** | 10.176 | 10.764 | 11.353 | 11.941 |
| 2 | A2 (C) | 12.529 | 13.117 | 13.706 | 14.294 |
| 3 | A3 (F) | 14.882 | 15.470 | 16.059 | 16.647 |
| 4 | A8, fill (C), after the splice | 17.235 | 17.823 | 18.412 | 19.000 |
| 5 | B1 (C), melody | 19.588 | 20.176 | 20.765 | 21.353 |
| 6 | B2 (C) | 21.941 | 22.530 | 23.118 | 23.706 |
| 7 | B3 (F) | 24.294 | 24.883 | 25.471 | 26.059 |
| 8 | B4 (F) | 26.647 | 27.236 | 27.824 | 28.412 |
| 9 | B5 (Am) | 29.000 | 29.589 | 30.177 | 30.765 |
| 10 | B6 (F) | 31.353 | 31.942 | 32.530 | 33.118 |
| 11 | B7 (C) | 33.706 | 34.295 | 34.883 | 35.471 |
| 12 | B8, fill (C) | 36.060 | 36.648 | 37.236 | 37.824 |
| 13 | Outro: the closing chord | **38.413** | | | |

In the main section the 4th beat of each bar drops out (about 6 dB down), so the motion winds up on it and lands on the next downbeat. The 3rd beat is the loudest, the backbeat. The grid was fitted on the track's onsets (within 2 ms over 64 beats), then moved 29 ms later onto the drums' actual transients. On the cut music, one grid runs from the drop to the closing chord across the splice: 48 beats, 1.5 ms RMS, 3 ms at worst.

## Sound

- **Music:** "Elevate Inspirate" by Bryan Teoh ([FreePD](https://freepd.com)), dedicated to the public domain in 2020 (CC0). The file comes from [SoundSafari/CC0-1.0-Music](https://github.com/SoundSafari/CC0-1.0-Music/blob/main/freepd.com/Elevate%20Inspirate.mp3) and is unchanged, in `audio/music/` with that repository's [CC0 1.0](audio/music/LICENSE) text. It's in C major, with a calm plucked intro, a stop, and a confident drop.
- **Sound effects:** [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit) (CC0), in `audio/sfx/` with its [license](audio/sfx/LICENSE). Each is placed so that its sync point (from the kit's data) lands on its moment. The tuned ones are in C, like the music. In the draft: keyboard presses, pops, whooshes and swishes in the cold open, a reverse whoosh into the drop, a soft boom and a shimmer on the logo, keys and a shimmer on the end card. The rest (a tap, a zip, a light impact, a lock, a send and a morph) are there for the product shots.

Both are free for any use, commercial included, and need no credit. The soundtrack is mixed to -14 LUFS integrated with a true peak under -1.5 dB, YouTube's loudness. The intro is lifted 6 dB, since it sits about 16 dB under the drums.

## Motion language

- **One camera, one world.** Sets, cards and type sit in a 3D world. One camera (`src/lib/camera.js`) orbits, pushes and pulls through it. It never cuts: it drifts as if hand-held, jolts on hits, and blurs what is off its focal plane.
- **Eases** (`src/lib/time.js`): things arrive fast and land slowly (`clave`). UI settles with the slightest overshoot (`settle`). The camera glides between sets (`glide`). A wind-up pulls back before it goes (`windup`). Only the drift moves linearly.
- **On the beat:** hits land on downbeats and on the backbeat (beat 3). Moves wind up on the quiet 4th beat. Fills carry the keys and the locks.
- **Type** (`src/lib/type.js`): Open Sans, the extension's typeface, variable in weight and width. Words rise from behind masks and open from condensed to normal width as they land. Letters fall into the name. Lines leave by lifting away out of focus. One accent word in teal.
- **Color:** the extension's dark theme before the drop and its light theme after, with its teal as the accent throughout.
- **Motion blur:** the final render captures 4 sub-frames per frame over a 180° shutter and averages them.

## Making it again

```bash
pnpm trailer                                 # from the repository: installs, then renders trailer.mp4 and thumbnail.png (20 to 25 minutes)
```

Or, in `branding/video` (`pnpm install` first: the trailer's tools have their own package, apart from the extension's):

```bash
pnpm dev                                     # serves the composition: scrub and play it in a browser
pnpm render                                  # a draft, no motion blur: .render/trailer.mp4 (about 4 minutes)
pnpm render --final                          # trailer.mp4 and thumbnail.png, with motion blur
pnpm render --from 14 --to 18 && pnpm render --encode   # re-render some seconds, then re-encode
pnpm preview 10.2 38.5                       # stills; --sheet for a contact sheet, --strip 10.1 for 12 frames in a row
pnpm beats                                   # measures the beat grid and checks the cut
pnpm determinism                             # checks every frame comes out the same however it's reached
```

- `src/score.js`: the music, the cut, the beat grid, the cues and the sound effects' sync points. Shots are placed in bars and beats, so they move with the music.
- `src/shots/`: the shots, each placing itself on the timeline, its sounds included.
- `src/lib/`: the camera, type, timing, tokens and the rebuilt UI.
- `scripts/`: rendering, mixing, the beat analysis and the checks.

Each frame is a pure function of its time, which lets 8 pages render in parallel, each on its own run of frames. GSAP only tweens state objects, and one pass writes them to the page after each seek. Hits use a `set` then a `to` rather than a late-rendering `fromTo`. No tween shares a property with another that overlaps it. All randomness is seeded. `pnpm determinism` checks this.

GSAP is used under its [standard no-charge license](https://gsap.com/standard-license) and runs only to render the video. It isn't part of the extension.
