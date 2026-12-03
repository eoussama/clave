<script lang="ts">
  import policy from "../../PRIVACY.md?raw";
  import Footer from "./components/Footer.svelte";
  import Icon from "./components/Icon.svelte";
  import Nav from "./components/Nav.svelte";
  import { renderMarkdown } from "./markdown";



  const html = renderMarkdown(policy);
</script>

<a class="skip" href="#main">Skip to content</a>
<Nav home="/" />
<!-- PRIVACY.md is the one source; this page shows it as it is in the repository. -->
<main id="main" class="page">
  <a class="back" href="/"><Icon name="arrowBack" /> Back to Clave</a>
  <article class="card sheet">
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- PRIVACY.md from this repository, escaped by renderMarkdown. -->
    {@html html}
  </article>
</main>
<Footer />

<style lang="scss">
  main {
    max-width: calc(820px + 2 * var(--gutter));
    padding-block: 40px 96px;
  }

  .back {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 22px;
    font-weight: 700;
    text-decoration: none;

    :global(svg) {
      width: 20px;
      height: 20px;
      fill: currentColor;
    }
  }

  .sheet {
    padding: clamp(28px, 6vw, 60px) clamp(20px, 6vw, 60px);
    font-size: 17px;
    line-height: 1.75;
    border-radius: var(--radius-xl);

    :global(h1) {
      font-size: clamp(34px, 5vw, 48px);
    }

    :global(h2) {
      margin-top: 40px;
      font-size: 24px;
      letter-spacing: -0.015em;
    }

    :global(p),
    :global(ul),
    :global(ol) {
      margin-top: 14px;
    }

    :global(ul),
    :global(ol) {
      padding-left: 22px;
    }

    :global(li + li) {
      margin-top: 8px;
    }

    :global(li::marker) {
      color: var(--accent-text);
    }

    :global(h1 + p em) {
      color: var(--muted);
    }

    :global(strong) {
      font-weight: 700;
    }

    :global(code) {
      padding: 1px 6px;
      font-size: 0.88em;
      background: hsl(var(--teal-hsl), var(--chip-l));
      border-radius: var(--radius-s);
    }

    :global(a) {
      font-weight: 600;
    }
  }
</style>
