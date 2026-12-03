# Trailer

| File | Size | Use |
| --- | --- | --- |
| `trailer.mp4` | 1920 × 1080, 60 fps, 44 s, H.264 + AAC | For YouTube, then the Chrome and Edge listings (both take a YouTube link), the README and the website. |
| `poster.jpg` | 1920 × 1080 | The website's poster for the video: the popup, a clip just copied. |
| `thumbnail.png` | 1280 × 720 | The YouTube thumbnail: the logo and "Clave remembers." |

The trailer is one continuous piece of motion design, rendered from code. It's an HTML composition on a seekable timeline ([GSAP](https://gsap.com)), captured frame by frame in Chromium ([Playwright](https://playwright.dev)) with motion blur, and encoded with ffmpeg ([ffmpeg-static](https://github.com/eugeneware/ffmpeg-static)). Every move is placed on the music's beat grid.

The interface in it is the extension's own. Before each render, `pnpm capture` mounts the real popup (`capture/`, the extension's own components on the trailer's sample clips, built with its own Vite, Svelte and i18n tooling, as Storybook does). It puts the popup in each state the trailer shows (a row copied, a clip's detail, the PIN prompt, its menu with Copy as, a snippet's Fill In, the QR code, dark, each language) and copies the popup as drawn: its markup, its compiled styles and its scheme's tokens. The trailer moves those copies, with a pointer over them, the extension's ripple, morph and spring. So the trailer follows the interface whenever it changes: render again. The browser window, its menus and address bar, and the phone are drawn for the trailer, with the extension's own words in them.

## Storyboard

Times are in seconds from the start. Bars are the music's, from the drop (see [Beat map](#beat-map)).

| When | Music | Shot |
| --- | --- | --- |
| 0.00 | Intro: plucked arpeggios, no drums | **Cold open: "Your clipboard forgets."** In the dark, <kbd>Ctrl</kbd> + <kbd>C</kbd> are pressed on the beat. A copied link lands in a single slot ("Copy *something.*"), then an email knocks it out, and it tumbles away into the dark ("Copy something *else.*"). |
| 4.49 | Intro bar 3 | Copies on every beat, then every half and quarter beat, each lost clip (a real row of the popup, dark) spinning off out of focus. "Copy. Copy. *Copy.*", a word per beat. |
| 6.73 | Intro bar 4 | The camera pulls back on a field of everything lost: "Your clipboard *forgets.*" |
| 8.41 | The break: 3 beats of near silence | Everything spirals into one point while the logo's outline draws itself in light, over a reverse whoosh. |
| **10.18** | **The drop** | The real logo lands with a ring of light and a soft boom. Day breaks from it (dark to light) and "Clave" falls in, letter by letter. On the backbeat, "*remembers.*" answers the open. |
| 12.53 | Bar 2 | The logo flies into the popup's header as the popup opens around it, its rows coming in one by one. The pointer clicks a clip: a ripple, and its copy icon turns into a check. "Click. *Copied.*" |
| 14.88 | Bar 3 (F) | The button beside copy: the row grows into its Clip Detail (the extension's morph), then folds back on the quiet 4th beat. "Open it *in full.*" |
| 17.24 | Bar 4, the fill | A sensitive clip: its PIN prompt, the PIN typed a digit on each of the fill's half beats, Unlock with a lock's clunk, and it's copied. "PIN-locked. *Encrypted.*" |
| 19.59 | Bar 5: the melody | Right-click a clip: its menu, then *Copy as* (UPPERCASE, Title Case, Pretty JSON). Pretty JSON: the one line lifts out, large, and breaks into its lines. "Copy it *your way.*" |
| 21.94 | Bar 6 | In *My order*, a clip is picked up by its tile, lifts, is dragged up two rows while the others make room on the extension's spring, and settles. "Drag it *into place.*" |
| 24.30 | Bar 7 (F) | A snippet: its Fill In asks for {?Name}, "Maya" is typed and the preview fills in, the date with it, then Copy. "Snippets *fill themselves.*" |
| 26.65 | Bar 8 (F) | A whip pan to a web page. Right-click a field: Clave ▸ Paste a Clip ▸ the clips (the pinned, then the newest, none sensitive), and the email lands in the field. "Paste a Clip *on any page.*" |
| 29.00 | Bar 9 (Am) | Up to the address bar: "clave", a space, and the keyword takes hold as a chip. "road" brings up the clips, "Roadmap — https://…", and Enter. "Search them *from the address bar.*" |
| 31.35 | Bar 10 (F) | Back on the popup: the Roadmap's QR code. A phone comes up, its camera sweeps over the code and finds the link. "To your phone, *in a scan.*", then "Synced through your browser. No sign-up." |
| 33.71 | Bar 11 (C) | Dark wipes across the popup on the downbeat. Then it runs through Français, Español, Deutsch, Italiano and Português, faster and faster, and turns around into العربية, right to left, to rest on the quiet beat. "Light or dark. *Seven languages.*" |
| 36.06 | Bar 12, the last fill | The camera swings down. <kbd>Alt</kbd>, <kbd>Shift</kbd> and <kbd>C</kbd> come up, one on each beat, and are pressed together. |
| **38.41** | **The closing chord** | **End card:** the logo, "Clave", "The only clipboard manager that matters.", <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>, **clave.ouss.es**, "Free and open source · Chrome · Edge · Firefox". It holds while the chord rings out, then fades to black by 44.0. |

## Beat map

The music is cut once, in the main section: a half-phrase on, F to C. Everything from that fill to the end is the track as written. `pnpm beats` measures and checks all of this.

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
- **Sound effects:** [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit) (CC0), in `audio/sfx/` with its [license](audio/sfx/LICENSE). There are keys, taps and pops for the pointer and typing, whooshes and swishes for moves, a reverse whoosh into the drop, a soft boom and shimmers on the logo, a lock for the PIN, a morph, a zip and a light impact. Each is placed so that its sync point (from the kit's data) lands on its moment, and set against the music under it: its loudest moment lands a set distance from the music there (taken as no quieter than -30 dB, for the near-silent break), so a click is as clear over the drums as over the quiet intro. The tuned ones are in C, like the music.

Both are free for any use, commercial included, and need no credit. The whole is then brought toward YouTube's -14 LUFS by one plain gain, never past a true peak of -1.5 dB, so nothing rides the dynamics. The intro is lifted 6 dB, since it sits about 16 dB under the drums.

## Motion language

- **One camera, one world.** The popup, the page, the phone and the type sit in a 3D world. One camera (`src/lib/camera.js`) orbits, pushes and pulls through it, never cutting. It drifts as if hand-held, jolts on hits, and blurs what's off its focal plane. The popup keeps to the right half of the frame and the captions to the left.
- **Eases** (`src/lib/time.js`): things arrive fast and land slowly (`clave`). UI settles with the slightest overshoot (`settle`). The camera glides between sets (`glide`). Dragged clips move on the extension's own spring.
- **On the beat:** hits land on downbeats and on the backbeat. Moves wind up on the quiet 4th beat. Fills carry the keys: the PIN, and the shortcut.
- **Type** (`src/lib/type.js`): Open Sans, the extension's typeface, variable in weight and width. Words rise from behind masks and open from condensed to normal width as they land, a two-line caption's second line on the beat its action lands. Lines leave by lifting away out of focus.
- **Color:** the extension's dark theme before the drop and its light theme after, with its teal as the accent throughout.
- **Motion blur:** 4 sub-frames per frame over a 180° shutter, averaged.

## Making it again

```bash
pnpm trailer                                 # from the repository: installs, captures, renders trailer.mp4, poster.jpg and thumbnail.png (about 15 minutes)
```

Or, in `branding/video` (`pnpm install` first: the trailer's tools have their own package, apart from the extension's; the capture uses the extension's own, from the repository's `pnpm install`):

```bash
pnpm capture                                 # captures the popup in each state (.render/capture/, with a screenshot of each)
pnpm dev                                     # serves the composition: scrub and play it in a browser (after a capture)
pnpm render                                  # a draft, no motion blur: .render/trailer.mp4 (about 5 minutes)
pnpm render --final                          # trailer.mp4, poster.jpg and thumbnail.png, with motion blur
pnpm render --from 14 --to 18 && pnpm render --encode   # re-render some seconds, then re-encode
pnpm preview 10.2 38.5                       # stills; --sheet for a contact sheet, --strip 10.1 for 12 frames in a row
pnpm beats                                   # measures the beat grid and checks the cut
pnpm determinism                             # checks frames come out the same however they're reached, and that no tweens clash
```

- `src/score.js`: the music, the cut, the beat grid, the cues, the poster's and thumbnail's frames, and the sound effects' sync points. Shots are placed in bars and beats, so they move with the music.
- `src/shots/`: the shots, each placing itself on the timeline, its sounds included. `product.js` and `web.js` are the product, the rest the open, the drop and the end card.
- `src/lib/`: the camera, type, timing, tokens, and the captured popup with the pointer over it (`ui.js`).
- `capture/`: the page the popup is captured from: the extension's components on the trailer's clips.
- `scripts/`: capturing, rendering, mixing, the beat analysis and the checks.

Each frame is a pure function of its time, which lets 8 pages render in parallel, each on its own run of frames. GSAP only tweens state objects and the copies' own elements, and one pass writes the state to the page after each seek. Hits use a `set` then a `to` rather than a late-rendering `fromTo`, transforms stay 2D, and all randomness is seeded. No two tweens change the same thing at the same time. `pnpm determinism` checks this: it scans the whole timeline for tweens that clash, and compares frames at times around every cue, reached three ways.

GSAP is used under its [standard no-charge license](https://gsap.com/standard-license), and only to render the video; it isn't part of the extension. The extension's sources zip leaves `branding/` out (`zip.excludeSources` in `wxt.config.ts`).
