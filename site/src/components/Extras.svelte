<script lang="ts">
  import { EXTRAS, SHORTCUTS } from "../content";
  import Icon from "./Icon.svelte";
</script>

<section class="section extras" aria-labelledby="extras-title">
  <div class="page">
    <div class="head head--center">
      <p class="eyebrow">And then some</p>
      <h2 id="extras-title" class="title">The little things, done right</h2>
    </div>

    <div class="grid">
      <article class="card keys" data-reveal aria-labelledby="keys-title">
        <div class="keys-head">
          <span class="chip"><Icon name="keyboard" /></span>
          <div>
            <h3 id="keys-title">Made for the keyboard</h3>
            <p>Never reach for the mouse. In the popup, <kbd>?</kbd> lists every key.</p>
          </div>
        </div>
        <dl class="shortcuts">
          {#each SHORTCUTS as shortcut (shortcut.does)}
            <div class="shortcut">
              <dt>
                {#each shortcut.keys as key, index (key)}
                  {#if index > 0}<span class="plus">+</span>{/if}<kbd>{key}</kbd>
                {/each}
              </dt>
              <dd>{shortcut.does}</dd>
            </div>
          {/each}
        </dl>
      </article>

      {#each EXTRAS as extra (extra.title)}
        <article class="card extra" data-reveal>
          <span class="chip chip--{extra.kind}"><Icon name={extra.icon} /></span>
          <h3>{extra.title}</h3>
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- Written in content.ts, with only <kbd>. -->
          <p>{@html extra.body}</p>
        </article>
      {/each}
    </div>
  </div>
</section>

<style lang="scss">
  .extras {
    background: linear-gradient(to bottom, transparent, var(--canvas-deep) 18%, var(--canvas-deep) 82%, transparent);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
  }

  .extra {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 24px;

    h3 {
      margin-top: 8px;
      font-size: 19px;
      letter-spacing: -0.01em;
    }

    p {
      font-size: 16px;
      color: var(--muted);
    }
  }

  .keys {
    grid-column: span 3;
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.6fr);
    gap: 24px 48px;
    align-items: center;
    padding: 28px 30px;

    h3 {
      font-size: 22px;
      letter-spacing: -0.01em;
    }

    p {
      margin-top: 6px;
      color: var(--muted);
    }
  }

  .keys-head {
    display: flex;
    gap: 16px;
    align-items: flex-start;
  }

  .shortcuts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px 24px;
  }

  .shortcut {
    display: flex;
    flex-direction: column;
    gap: 6px;

    dt {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      align-items: center;
    }

    dd {
      font-size: 14px;
      line-height: 1.4;
      color: var(--muted);
    }
  }

  .plus {
    font-size: 12px;
    color: var(--muted);
  }

  @media (max-width: 960px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .keys {
      grid-column: span 2;
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 600px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .keys {
      grid-column: auto;
      padding: 24px;
    }

    .shortcuts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
