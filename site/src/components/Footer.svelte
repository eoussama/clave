<script lang="ts">
  import { AUTHOR, ISSUES, LICENSE, PRIVACY, REPO, STORYBOOK, TIP, VERSION } from "../links";
  import Logo from "./Logo.svelte";
</script>

<footer class="footer">
  <div class="page inner">
    <div class="about">
      <p class="brand">
        <Logo size={30} />
        <span class="name">Clave</span>
        <span class="version">v{VERSION}</span>
      </p>
      <p class="credit">
        Made by <a href={AUTHOR} target="_blank" rel="noopener noreferrer">Oussama Essamadi</a>, under the
        <a href={LICENSE} target="_blank" rel="noopener noreferrer">Apache 2.0 license</a>. Enjoying it?
        <a href={TIP} target="_blank" rel="noopener noreferrer">Leave a tip</a>.
      </p>
    </div>

    <ul class="links" role="list">
      <li><a href={REPO} target="_blank" rel="noopener noreferrer">Source code</a></li>
      <li><a href={PRIVACY}>Privacy policy</a></li>
      <li><a href={STORYBOOK}>Design system</a></li>
      <li><a href={ISSUES} target="_blank" rel="noopener noreferrer">Report a problem</a></li>
    </ul>
  </div>
</footer>

<style lang="scss">
  .footer {
    padding-block: 36px 44px;
    border-top: 1px solid var(--border);
  }

  .inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 24px 48px;
    align-items: center;
  }

  .about {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .brand {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .name {
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .version {
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
  }

  .credit {
    font-size: 14px;
    color: var(--muted);
  }

  .links {
    display: grid;
    grid-template-columns: repeat(2, auto);
    gap: 10px 32px;
    font-size: 15px;
    font-weight: 600;

    a {
      color: var(--text);
      text-decoration: none;

      &:hover {
        color: var(--accent-text);
        text-decoration: underline;
      }
    }
  }

  @media (max-width: 640px) {
    .inner {
      grid-template-columns: minmax(0, 1fr);
    }

    .links {
      justify-content: start;
    }
  }
</style>
