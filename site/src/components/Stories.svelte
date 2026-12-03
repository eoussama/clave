<script lang="ts">
  import { STORIES } from "../content";
  import { SHOTS } from "../shots";
  import Icon from "./Icon.svelte";
  import Shot from "./Shot.svelte";
</script>

<section id="features" class="section stories" aria-labelledby="features-title">
  <div class="page">
    <div class="head head--center">
      <p class="eyebrow">What it does</p>
      <h2 id="features-title" class="title">Everything you copy, one click away</h2>
      <p class="lead">Open Clave from the toolbar or with <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>. It's quick to learn and quicker to use.</p>
    </div>

    <div class="list">
      {#each STORIES as story, index (story.id)}
        <article class="story" class:story--flip={index % 2 === 1} aria-labelledby="story-{story.id}">
          <div class="text" data-reveal>
            <p class="eyebrow">{story.eyebrow}</p>
            <h3 id="story-{story.id}">{story.title}</h3>
            <!-- eslint-disable-next-line svelte/no-at-html-tags -- Written in content.ts, with only <kbd> and <b>. -->
            <p class="body">{@html story.body}</p>
            <ul class="points" role="list">
              {#each story.points as point (point)}
                <!-- eslint-disable-next-line svelte/no-at-html-tags -- Written in content.ts, with only <kbd>. -->
                <li><Icon name="check" /><span>{@html point}</span></li>
              {/each}
            </ul>
          </div>

          <div class="stage" data-reveal>
            <div class="shot">
              <Shot shot={SHOTS[story.shot]} alt={story.alt} />
            </div>
          </div>
        </article>
      {/each}
    </div>
  </div>
</section>

<style lang="scss">
  .list {
    display: flex;
    flex-direction: column;
    gap: clamp(72px, 10vw, 128px);
  }

  .story {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: clamp(36px, 6vw, 88px);
    align-items: center;
  }

  .story--flip .text {
    order: 2;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 520px;
  }

  h3 {
    font-size: clamp(28px, 3.4vw, 40px);
  }

  .body {
    font-size: 18px;
    color: var(--muted);
  }

  .points {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 6px;
    font-weight: 600;

    li {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    :global(svg) {
      flex: none;
      width: 20px;
      height: 20px;
      margin-top: 3px;
      padding: 3px;
      fill: hsl(var(--teal-hsl), var(--chip-text-l));
      background: hsl(var(--teal-hsl), var(--chip-l));
      border-radius: 50%;
    }
  }

  // The popup on a tinted stage, lit from behind.
  .stage {
    position: relative;
    display: grid;
    place-items: center;
    padding: clamp(28px, 5vw, 56px) clamp(20px, 4vw, 48px);
    overflow: hidden;
    background:
      radial-gradient(70% 60% at 50% 40%, var(--glow-a), transparent 75%),
      var(--canvas-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
  }

  .shot {
    width: min(100%, 360px);
    border-radius: var(--radius-l);
    box-shadow: var(--shadow-lg), 0 0 0 1px var(--border);
  }

  @media (max-width: 860px) {
    .story {
      grid-template-columns: minmax(0, 1fr);
    }

    .story--flip .text {
      order: 0;
    }
  }
</style>
