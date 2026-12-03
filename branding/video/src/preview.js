// In a browser on its own (`pnpm dev`): the frame scaled to the window, playing in real time with the
// last rendered soundtrack (`.render/audio.wav`, made by `pnpm render`), and a scrubber.

/**
 * Adds the player.
 *
 * @param {(t: number) => void} seek Shows a time.
 * @param {number} duration The trailer's length.
 */
export function controls(seek, duration) {
  const stage = document.querySelector("#stage");
  const bar = document.createElement("div");
  const audio = new Audio("../.render/audio.wav");
  let playing = false;
  let start = 0;
  let from = 0;

  bar.className = "player";
  bar.innerHTML = `<button type="button">Play</button><input type="range" min="0" max="${duration}" step="0.001" value="0"><output>0.00</output>`;
  document.body.append(bar);

  const [button, range, output] = bar.children;

  const fit = () => {
    const scale = Math.min(window.innerWidth / 1920, (window.innerHeight - 48) / 1080);

    stage.style.transformOrigin = "0 0";
    stage.style.transform = `scale(${scale})`;
  };

  const show = (t) => {
    seek(t);
    range.value = String(t);
    output.textContent = t.toFixed(2);
  };

  const tick = () => {
    if (!playing) {
      return;
    }

    const t = from + (performance.now() - start) / 1000;

    show(Math.min(t, duration));

    if (t < duration) {
      requestAnimationFrame(tick);
    }
    else {
      playing = false;
      button.textContent = "Play";
    }
  };

  button.addEventListener("click", () => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Play";

    if (playing) {
      from = Number(range.value) >= duration ? 0 : Number(range.value);
      start = performance.now();
      audio.currentTime = from;
      void audio.play().catch(() => {});
      requestAnimationFrame(tick);
    }
    else {
      audio.pause();
    }
  });

  range.addEventListener("input", () => {
    playing = false;
    audio.pause();
    button.textContent = "Play";
    show(Number(range.value));
  });

  document.documentElement.style.overflow = "auto";
  document.body.style.width = "auto";
  document.body.style.height = "auto";
  window.addEventListener("resize", fit);
  fit();

  const style = document.createElement("style");

  style.textContent = ".player { position: fixed; left: 0; right: 0; bottom: 0; height: 48px; display: flex; gap: 12px; align-items: center; padding: 0 12px; background: #111; color: #eee; font: 14px sans-serif; } .player input { flex: 1; }";
  document.head.append(style);
}
