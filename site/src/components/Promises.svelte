<script lang="ts">
  import { PROMISES } from "../content";
  import { PRIVACY } from "../links";
  import Icon from "./Icon.svelte";
</script>

<section id="privacy" class="section promises" aria-labelledby="privacy-title">
  <div class="page">
    <div class="band" data-reveal>
      <div class="intro">
        <p class="eyebrow">Private by design</p>
        <h2 id="privacy-title" class="title">Your clips are yours. Full stop.</h2>
        <p class="lead">
          Clave was built to have nothing to collect. Everything it keeps stays with your browser, and it collects,
          sends and sells nothing.
        </p>
        <a class="button button--cream" href={PRIVACY}>Read the privacy policy</a>
      </div>

      <ul class="list" role="list">
        {#each PROMISES as promise (promise.title)}
          <li>
            <span class="icon"><Icon name={promise.icon} /></span>
            <div>
              <h3>{promise.title}</h3>
              <p>{promise.body}</p>
            </div>
          </li>
        {/each}
      </ul>
    </div>
  </div>
</section>

<style lang="scss">
  // Deep navy into teal, like the popup's "Save a new clip" bar, with cream on it.
  .band {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.2fr);
    gap: clamp(32px, 6vw, 72px);
    align-items: center;
    padding: clamp(32px, 6vw, 72px);
    overflow: hidden;
    color: var(--cream);
    background:
      radial-gradient(60% 80% at 85% 10%, rgb(97 163 186 / 0.45), transparent 70%),
      radial-gradient(50% 70% at 0% 100%, rgb(255 255 221 / 0.08), transparent 70%),
      linear-gradient(135deg, #2d3250 0%, #29495a 55%, #315e6d 100%);
    border-radius: 28px;
    box-shadow: var(--shadow-lg);
  }

  .intro {
    display: flex;
    flex-direction: column;
    gap: 18px;
    align-items: flex-start;

    .eyebrow {
      color: #a9d4e2;
    }

    .lead {
      color: rgb(255 255 221 / 0.8);
    }
  }

  .button--cream {
    margin-top: 8px;
    color: var(--navy);
    background: var(--cream);
    box-shadow: 0 12px 24px -12px rgb(0 0 0 / 0.6);
  }

  .list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;

    li {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 22px;
      background: rgb(255 255 255 / 0.06);
      border: 1px solid rgb(255 255 221 / 0.12);
      border-radius: var(--radius-l);
    }

    h3 {
      font-size: 18px;
      letter-spacing: -0.01em;
    }

    p {
      margin-top: 6px;
      font-size: 15px;
      color: rgb(255 255 221 / 0.75);
    }
  }

  .icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    background: rgb(97 163 186 / 0.3);
    border-radius: var(--radius-m);

    :global(svg) {
      width: 21px;
      height: 21px;
      fill: var(--cream);
    }
  }

  @media (max-width: 960px) {
    .band {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 560px) {
    .list {
      grid-template-columns: minmax(0, 1fr);
    }

    .band {
      padding: 28px 20px;
      border-radius: var(--radius-xl);
    }
  }
</style>
