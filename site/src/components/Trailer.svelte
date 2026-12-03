<script lang="ts">
  import { HAS_TRAILER, TRAILER } from "../links";
  import Icon from "./Icon.svelte";



  let playing = $state(false);
  let player = $state<HTMLIFrameElement | null>(null);

  // The trailer's own poster, else the site's link preview.
  const poster = TRAILER.poster ?? "/og.png";

  // The poster had focus; the player that replaces it takes it.
  $effect(() => {
    player?.focus();
  });

  /**
   * Swaps the poster for the YouTube player: nothing loads from YouTube until then.
   *
   * @param event The click on the poster.
   */
  function play(event: MouseEvent): void {
    // Opens on YouTube as usual with a modifier key (a new tab, a new window).
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    playing = true;
  }
</script>

<!-- Left out until there's a trailer: branding/video/trailer.mp4, or a YouTube ID in links.ts. -->
{#if HAS_TRAILER}
  <section id="trailer" class="section trailer" aria-labelledby="trailer-title">
    <div class="page">
      <div class="head head--center">
        <p class="eyebrow">See it in action</p>
        <h2 id="trailer-title" class="title">Clave, in under a minute</h2>
      </div>

      <div class="frame" data-reveal>
        <!-- ▶ YOUTUBE: with TRAILER.youtubeId set in links.ts, this plays the trailer from YouTube (privacy-enhanced mode). -->
        {#if TRAILER.youtubeId !== null}
          {#if playing}
            <iframe
              bind:this={player}
              src="https://www.youtube-nocookie.com/embed/{TRAILER.youtubeId}?autoplay=1&rel=0&modestbranding=1"
              title="Clave trailer"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            ></iframe>
          {:else}
            <a class="poster" href={TRAILER.url} target="_blank" rel="noopener noreferrer" onclick={play}>
              <img src={poster} alt="" width="1280" height="720" loading="lazy" decoding="async" />
              <span class="play"><Icon name="play" /></span>
              <span class="visually-hidden">Play the Clave trailer</span>
            </a>
          {/if}
        {:else}
          <!-- Until then, the file from branding/video, copied in by build.ts. -->
          <video controls playsinline preload="none" {poster} aria-label="Clave trailer">
            <source src="/trailer.mp4" type="video/mp4" />
          </video>
        {/if}
      </div>

      {#if TRAILER.youtubeId !== null}
        <p class="note">Nothing loads from YouTube until you press play.</p>
      {/if}
    </div>
  </section>
{/if}

<style lang="scss">
  .trailer {
    padding-top: 0;
  }

  .frame {
    position: relative;
    max-width: 980px;
    margin-inline: auto;
    overflow: hidden;
    aspect-ratio: 16 / 9;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-lg);
  }

  iframe,
  video,
  .poster,
  .poster img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
  }

  video,
  .poster img {
    object-fit: cover;
  }

  .poster img {
    transition: transform 0.5s var(--ease);
  }

  .poster:hover img {
    transform: scale(1.02);
  }

  .poster:focus-visible {
    outline-offset: -6px;
  }

  .play {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    place-items: center;
    width: clamp(68px, 10vw, 96px);
    aspect-ratio: 1;
    color: var(--cream);
    background: linear-gradient(to right, hsl(var(--teal-hsl), 30%), hsl(var(--teal-hsl), 42%));
    border-radius: 50%;
    box-shadow: var(--glow), 0 0 0 8px rgb(255 255 255 / 0.35);
    transform: translate(-50%, -50%);
    transition: transform 0.2s var(--ease);

    :global(svg) {
      width: 44%;
      height: 44%;
      margin-left: 6%;
      fill: currentColor;
    }
  }

  .poster:hover .play {
    transform: translate(-50%, -50%) scale(1.06);
  }

  .note {
    margin-top: 18px;
    font-size: 14px;
    color: var(--muted);
    text-align: center;
  }
</style>
