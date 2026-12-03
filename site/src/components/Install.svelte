<script lang="ts">
  import type { TBrowser } from "../links";

  import { onMount } from "svelte";

  import { BROWSERS, detectBrowser, installUrl, isSoon, OFFERED, STORES, TIP } from "../links";
  import Icon from "./Icon.svelte";
  import Logo from "./Logo.svelte";



  let detected = $state<TBrowser | null>(null);
  // The visitor's browser, if Clave can be added to it already: its card is marked, the others' buttons quieter.
  const yours = $derived(detected !== null && !isSoon(detected) ? detected : null);

  // The visitor's browser is marked once the page knows it.
  onMount(() => {
    detected = detectBrowser(navigator.userAgent);
  });
</script>

<section id="install" class="section install" aria-labelledby="install-title">
  <div class="page">
    <div class="head head--center">
      <Logo size={72} />
      <h2 id="install-title" class="title">Get Clave. It's free.</h2>
      <p class="lead">
        For {OFFERED.now}, on your computer, and on Android in Firefox and Edge.{OFFERED.soon === "" ? "" : ` ${OFFERED.soon} is coming soon.`}
      </p>
    </div>

    <ul class="stores" role="list">
      {#each BROWSERS as browser (browser.id)}
        <li class="card store" class:store--yours={yours === browser.id} data-reveal>
          {#if yours === browser.id}
            <span class="yours">Your browser</span>
          {/if}
          <h3>{browser.name}</h3>
          <p class="where">{STORES[browser.id] === null && !isSoon(browser.id) ? "From the latest release" : browser.store}</p>
          <p class="note">{browser.note}</p>
          {#if isSoon(browser.id)}
            <p class="soon">
              <Icon name="schedule" />
              Coming soon
            </p>
          {:else}
            <a
              class="button"
              class:button--quiet={yours !== null && yours !== browser.id}
              class:button--shine={yours === browser.id}
              href={installUrl(browser.id)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="extension" />
              Add to {browser.name}
            </a>
          {/if}
        </li>
      {/each}
    </ul>

    <!-- Free, for good: a tip is the only way to give back. -->
    <div class="card tip" data-reveal>
      <span class="chip"><Icon name="favorite" /></span>
      <div class="tip-text">
        <h3>Free for good, kept going by tips</h3>
        <p>No ads, no paid tier, no account. If Clave saves you time, a tip through PayPal helps keep it going.</p>
      </div>
      <a class="button button--quiet" href={TIP} target="_blank" rel="noopener noreferrer">
        <Icon name="favorite" />
        Leave a tip
      </a>
    </div>
  </div>
</section>

<style lang="scss">
  .stores {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    max-width: 980px;
    margin-inline: auto;
  }

  .store {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
    padding: 28px 24px 24px;

    h3 {
      font-size: 24px;
      letter-spacing: -0.015em;
    }

    .button,
    .soon {
      align-self: stretch;
      margin-top: 18px;
    }
  }

  // Where the button will be: the same size, dashed and quiet, with nothing to press.
  .soon {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 12px 22px;
    font-size: 16px;
    font-weight: 700;
    color: var(--muted);
    border: 1px dashed hsl(var(--teal-hsl), 70%);
    border-radius: var(--radius-m);

    :global(svg) {
      flex: none;
      width: 20px;
      height: 20px;
      fill: currentColor;
    }
  }

  .store--yours {
    border-color: hsl(var(--teal-hsl), 70%);
    box-shadow: var(--shadow), 0 0 0 3px hsl(var(--teal-hsl), 70%, 0.25);
  }

  .yours {
    position: absolute;
    top: -12px;
    right: 18px;
    padding: 2px 10px;
    font-size: 12px;
    font-weight: 700;
    color: var(--cream);
    background: hsl(var(--teal-hsl), 34%);
    border-radius: 999px;
  }

  .where {
    font-weight: 600;
  }

  .note {
    font-size: 15px;
    color: var(--muted);
  }

  .tip {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 18px;
    align-items: center;
    max-width: 980px;
    margin: 28px auto 0;
    padding: 20px 24px;

    h3 {
      font-size: 19px;
      letter-spacing: -0.01em;
    }

    p {
      margin-top: 2px;
      font-size: 15px;
      color: var(--muted);
    }
  }

  @media (max-width: 760px) {
    .stores {
      grid-template-columns: minmax(0, 1fr);
      max-width: 440px;
    }

    .tip {
      grid-template-columns: auto minmax(0, 1fr);
      max-width: 440px;

      .button {
        grid-column: 1 / -1;
      }
    }
  }
</style>
