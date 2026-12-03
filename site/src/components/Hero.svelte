<script lang="ts">
  import type { TBrowser } from "../links";

  import { onMount } from "svelte";

  import { BROWSERS, detectBrowser, HAS_TRAILER, installUrl, isSoon, OFFERED } from "../links";
  import { SHOTS } from "../shots";
  import Icon from "./Icon.svelte";
  import Logo from "./Logo.svelte";
  import Shot from "./Shot.svelte";



  let browser = $state<TBrowser | null>(null);
  const name = $derived(BROWSERS.find(entry => entry.id === browser)?.name ?? null);

  // The main button is named after the visitor's browser once the page knows it, unless its store is
  // coming soon: then it leads to the install section, like the one for an unknown browser.
  onMount(() => {
    const detected = detectBrowser(navigator.userAgent);

    browser = detected !== null && isSoon(detected) ? null : detected;
  });
</script>

<section id="top" class="hero">
  <div class="page grid">
    <div class="copy">
      <p class="badge"><span class="dot"></span>Free for {OFFERED.now}{OFFERED.soon === "" ? "" : `, ${OFFERED.soon} soon`}</p>

      <h1 class="title">The only clipboard manager <span class="highlight">that matters.</span></h1>

      <p class="lead">
        Clave keeps what you copy at hand. Save a piece of text once, find it in a keystroke, and copy it back
        with a click, any way you need it. Synced by your browser, encrypted where it counts.
      </p>

      <div class="actions">
        {#if browser === null}
          <a class="button button--shine" href="#install">
            <Icon name="extension" />
            Get Clave, it's free
          </a>
        {:else}
          <a class="button button--shine" href={installUrl(browser)} target="_blank" rel="noopener noreferrer">
            <Icon name="extension" />
            Add to {name}, it's free
          </a>
        {/if}

        {#if HAS_TRAILER}
          <a class="button button--quiet" href="#trailer">
            <Icon name="play" />
            Watch the trailer
          </a>
        {:else}
          <a class="button button--quiet" href="#features">See what it does</a>
        {/if}
      </div>

      <ul class="trust" role="list">
        <li><Icon name="check" />Open source</li>
        <li><Icon name="check" />No sign-up</li>
        <li><Icon name="check" />No tracking</li>
        <li><Icon name="check" />7 languages</li>
      </ul>
    </div>

    <!-- A browser window with Clave open from its toolbar. -->
    <div class="art" aria-hidden="true">
      <div class="window">
        <div class="toolbar">
          <span class="lights"><i></i><i></i><i></i></span>
          <span class="address">example.com/getting-started</span>
          <span class="extensions">
            <Icon name="extension" />
            <span class="active"><Logo size={20} /></span>
          </span>
        </div>
        <div class="page-lines">
          <i style="width: 46%"></i>
          <i style="width: 88%"></i>
          <i style="width: 76%"></i>
          <i class="selected" style="width: 52%"></i>
          <i style="width: 82%"></i>
          <i style="width: 64%"></i>
        </div>
      </div>

      <div class="popup">
        <Shot shot={SHOTS.home} eager />
      </div>

      <div class="toast">
        <span class="toast-icon"><Icon name="check" /></span>
        Copied to the clipboard
      </div>
    </div>
  </div>
</section>

<style lang="scss">
  .hero {
    position: relative;
    padding-block: clamp(40px, 7vw, 96px) clamp(72px, 10vw, 128px);
    overflow: clip;

    // Soft light behind the art and under the words.
    &::before {
      position: absolute;
      inset: -20% -10% auto;
      height: 900px;
      pointer-events: none;
      content: "";
      background:
        radial-gradient(40% 50% at 78% 38%, var(--glow-a), transparent 70%),
        radial-gradient(36% 40% at 12% 72%, var(--glow-b), transparent 70%);
    }
  }

  .grid {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    gap: clamp(40px, 6vw, 80px);
    align-items: center;
  }

  .copy {
    display: flex;
    flex-direction: column;
    gap: 26px;
    align-items: flex-start;
  }

  .badge {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 6px 14px 6px 10px;
    font-size: 14px;
    font-weight: 600;
    color: var(--accent-text);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 999px;
    box-shadow: var(--shadow);
  }

  .dot {
    width: 8px;
    height: 8px;
    background: hsl(var(--kind-number-hsl), 50%);
    border-radius: 50%;
    box-shadow: 0 0 0 4px hsl(var(--kind-number-hsl), 50%, 0.18);
  }

  .title {
    font-size: clamp(40px, 6.4vw, 76px);
  }

  .lead {
    font-size: clamp(17px, 1.8vw, 20px);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
  }

  .trust {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 22px;
    font-size: 15px;
    font-weight: 600;
    color: var(--muted);

    li {
      display: inline-flex;
      gap: 6px;
      align-items: center;
    }

    :global(svg) {
      width: 18px;
      height: 18px;
      fill: hsl(var(--kind-number-hsl), 45%);
    }
  }

  // The art: a window, the popup hanging from its toolbar, and a toast.
  .art {
    position: relative;
    width: 100%;
    max-width: 560px;
    margin-inline: auto;
    aspect-ratio: 560 / 600;
  }

  .window {
    position: absolute;
    inset: 0 9% 22% 0;
    overflow: hidden;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-lg);
  }

  .toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    height: 48px;
    padding: 0 14px;
    background: var(--surface-tint);
    border-bottom: 1px solid var(--border);
  }

  .lights {
    display: flex;
    gap: 6px;

    i {
      width: 10px;
      height: 10px;
      background: hsl(var(--teal-hsl), 82%);
      border-radius: 50%;
    }
  }

  .address {
    flex: 1;
    min-width: 0;
    height: 28px;
    padding-inline: 12px;
    overflow: hidden;
    font-size: 12px;
    line-height: 28px;
    color: var(--muted);
    text-overflow: ellipsis;
    white-space: nowrap;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 999px;
  }

  .extensions {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-right: 6%;

    > :global(svg) {
      width: 18px;
      height: 18px;
      fill: var(--muted);
    }
  }

  .active {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    background: hsl(var(--teal-hsl), var(--chip-l));
    border-radius: 8px;
  }

  .page-lines {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 30px 26px;

    i {
      display: block;
      height: 11px;
      background: hsl(var(--teal-hsl), var(--chip-l));
      border-radius: 6px;
    }

    i:first-child {
      height: 18px;
      margin-bottom: 8px;
      background: hsl(var(--teal-hsl), calc(var(--chip-l) - 8%));
    }

    .selected {
      background: hsl(var(--teal-hsl), 70%, 0.45);
    }
  }

  .popup {
    position: absolute;
    top: 9%;
    right: 0;
    width: 60%;
    border-radius: var(--radius-l);
    box-shadow: var(--shadow-lg), 0 0 0 1px var(--border);
  }

  .toast {
    position: absolute;
    bottom: 8%;
    left: 4%;
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 12px 18px 12px 12px;
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-m);
    box-shadow: var(--shadow-lg);
  }

  .toast-icon {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    color: hsl(var(--kind-number-hsl), var(--chip-text-l));
    background: hsl(var(--kind-number-hsl), var(--chip-l));
    border-radius: 8px;

    :global(svg) {
      width: 18px;
      height: 18px;
      fill: currentColor;
    }
  }

  // On load: the words rise one after another, then the art settles in.
  .copy > * {
    animation: rise 0.8s var(--ease) backwards;
  }

  .copy > :nth-child(2) {
    animation-delay: 0.06s;
  }

  .copy > :nth-child(3) {
    animation-delay: 0.14s;
  }

  .copy > :nth-child(4) {
    animation-delay: 0.22s;
  }

  .copy > :nth-child(5) {
    animation-delay: 0.3s;
  }

  .window {
    animation: rise 0.9s 0.1s var(--ease) backwards;
  }

  .popup {
    animation: drop 0.9s 0.35s var(--ease) backwards;
  }

  .toast {
    animation: pop 0.6s 1.1s var(--ease) backwards;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(18px);
    }
  }

  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-14px) scale(0.97);
      transform-origin: top right;
    }
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.92);
    }
  }

  @media (max-width: 960px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .art {
      max-width: 480px;
    }
  }

  @media (max-width: 480px) {
    .toast {
      left: 0;
      font-size: 13px;
    }
  }
</style>
