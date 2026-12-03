<script lang="ts">
  import { LANGUAGES } from "../content";
  import { LANGUAGE_SHOTS, POPUP } from "../shots";
</script>

<section id="languages" class="section languages" aria-labelledby="languages-title">
  <div class="page grid">
    <div class="text" data-reveal>
      <p class="eyebrow">Languages</p>
      <h2 id="languages-title" class="title">Speaks your language.</h2>
      <p class="lead">
        Clave follows your browser's language, or the one you pick in its settings, in seven of them so far. Arabic reads right to left, menus and all.
      </p>
      <ul class="names" role="list">
        {#each LANGUAGES as language (language.code)}
          <li lang={language.code} dir={language.dir}>{language.name}</li>
        {/each}
      </ul>
    </div>

    <div class="pair" data-reveal>
      <img
        class="shot shot--back"
        src={LANGUAGE_SHOTS.home.fr}
        alt="Clave's popup in French: Enregistrer un nouvel extrait, Rechercher, and the clips"
        width={POPUP.width}
        height={POPUP.height}
        loading="lazy"
        decoding="async"
      />
      <img
        class="shot shot--front"
        src={LANGUAGE_SHOTS.menu.ar}
        alt="Clave's popup in Arabic, right to left and dark, with a clip's menu and its Copy as forms open"
        width={POPUP.width}
        height={POPUP.height}
        loading="lazy"
        decoding="async"
      />
    </div>
  </div>
</section>

<style lang="scss">
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: clamp(36px, 6vw, 88px);
    align-items: center;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .names {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 8px;

    li {
      padding: 6px 14px;
      font-size: 15px;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      box-shadow: var(--shadow);
    }
  }

  // Two popups, one leaning on the other.
  .pair {
    position: relative;
    width: 100%;
    max-width: 540px;
    margin-inline: auto;
    aspect-ratio: 540 / 560;
  }

  .shot {
    position: absolute;
    width: 62%;
    height: auto;
    border-radius: var(--radius-l);
    box-shadow: var(--shadow-lg), 0 0 0 1px var(--border);
  }

  .shot--back {
    top: 0;
    left: 0;
    transform: rotate(-3deg);
  }

  .shot--front {
    right: 0;
    bottom: 0;
    transform: rotate(2deg);
  }

  @media (max-width: 860px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
