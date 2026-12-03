<script lang="ts">
  import { REPO } from "../links";
  import Icon from "./Icon.svelte";
  import Logo from "./Logo.svelte";



  type TProps = {
    /** The home page's address, for links to its sections from another page. */
    home?: string;
  };

  const { home = "" }: TProps = $props();
</script>

<header class="nav">
  <nav class="page bar" aria-label="Main">
    <a class="brand" href={home === "" ? "#top" : home}>
      <Logo size={34} />
      <span class="name">Clave</span>
    </a>

    <ul class="links" role="list">
      <li><a href="{home}#features">Features</a></li>
      <li><a href="{home}#privacy">Privacy</a></li>
      <li><a href="{home}#faq">FAQ</a></li>
      <li>
        <a class="github" href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Clave on GitHub">
          <Icon name="github" />
        </a>
      </li>
    </ul>

    <a class="button button--small" href="{home}#install">Get Clave</a>
  </nav>
</header>

<style lang="scss">
  .nav {
    position: sticky;
    top: 0;
    z-index: 50;
    background: color-mix(in srgb, var(--canvas) 78%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    backdrop-filter: saturate(1.4) blur(14px);
  }

  .bar {
    display: flex;
    gap: 28px;
    align-items: center;
    height: 68px;
  }

  .brand {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    margin-right: auto;
    color: var(--text);
    text-decoration: none;
  }

  .name {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .links {
    display: flex;
    gap: 26px;
    align-items: center;
    font-size: 15px;
    font-weight: 600;

    a {
      color: var(--text);
      text-decoration: none;

      &:hover {
        color: var(--accent-text);
      }
    }
  }

  .github {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;

    :global(svg) {
      width: 21px;
      height: 21px;
      fill: currentColor;
    }
  }

  @media (max-width: 720px) {
    .links li:not(:last-child) {
      display: none;
    }

    .bar {
      gap: 14px;
    }
  }
</style>
