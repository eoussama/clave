<script lang="ts">
  import { collapsible } from "../collapsible";
  import { QUESTIONS } from "../content";
  import { ISSUES } from "../links";
  import Icon from "./Icon.svelte";
</script>

<section id="faq" class="section faq" aria-labelledby="faq-title">
  <div class="page grid">
    <div class="intro">
      <p class="eyebrow">Questions</p>
      <h2 id="faq-title" class="title">Good to know</h2>
      <p class="lead">
        Something else on your mind? <a href={ISSUES} target="_blank" rel="noopener noreferrer">Ask on GitHub</a>.
      </p>
    </div>

    <div class="list">
      {#each QUESTIONS as item (item.question)}
        <details class="item" use:collapsible>
          <summary>
            {item.question}
            <Icon name="expandMore" />
          </summary>
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- Written in content.ts, with only links, <kbd> and <b>. -->
          <p>{@html item.answer}</p>
        </details>
      {/each}
    </div>
  </div>
</section>

<style lang="scss">
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr);
    gap: clamp(32px, 6vw, 80px);
    align-items: start;
  }

  .intro {
    position: sticky;
    top: 108px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .item {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-l);
    transition: box-shadow 0.2s var(--ease);

    &[open] {
      box-shadow: var(--shadow);
    }

    p {
      padding: 0 22px 20px;
      color: var(--muted);
    }
  }

  summary {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    padding: 18px 22px;
    font-size: 17px;
    font-weight: 700;
    list-style: none;
    cursor: pointer;
    border-radius: var(--radius-l);

    &::-webkit-details-marker {
      display: none;
    }

    :global(svg) {
      flex: none;
      width: 24px;
      height: 24px;
      fill: var(--accent-text);
      transition: transform 0.25s var(--ease);
    }
  }

  // Turned back as soon as it starts closing, not once it's closed.
  .item[open]:not(:global(.closing)) summary :global(svg) {
    transform: rotate(180deg);
  }

  @media (max-width: 860px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .intro {
      position: static;
    }
  }
</style>
