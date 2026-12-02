<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";



  const { Story } = defineMeta({
    title: "Foundations/Colors",
    parameters: {
      docs: {
        description: {
          component: "The palette and its roles. Tints use a lightness scale (`--l20` to `--l98`) that dark mode turns over; text uses the strong shades, readable at 4.5:1 or more on the tints. Switch the theme in the toolbar to see both schemes.",
        },
      },
    },
  });

  const HUES = ["primary", "secondary", "plain", "success", "failure", "warning"];
  const STEPS = [98, 97, 95, 92, 90, 85, 80, 70, 50, 40, 30];
  const TEXT = [
    { token: "--color-text", role: "Body text" },
    { token: "--color-text-muted", role: "Secondary text" },
    { token: "--color-primary-strong", role: "Titles, values, buttons" },
    { token: "--color-primary-text", role: "Labels, hints, tags" },
    { token: "--color-failure-strong", role: "Errors" },
    { token: "--color-success-strong", role: "Confirmations" },
  ];
</script>

<Story name="Palette">
  {#snippet template()}
    <div class="palette">
      {#each HUES as hue (hue)}
        <div class="palette__row">
          <code class="palette__name">{hue}</code>
          {#each STEPS as step (step)}
            <span class="palette__swatch" style:background-color="hsl(var(--color-{hue}-hsl), var(--l{step}))" title="--l{step}"></span>
          {/each}
        </div>
      {/each}
    </div>
  {/snippet}
</Story>

<Story name="Text">
  {#snippet template()}
    <div class="surfaces">
      {#each ["var(--surface)", "hsl(var(--color-primary-hsl), var(--l95))", "hsl(var(--color-primary-hsl), var(--l92))"] as surface (surface)}
        <div class="surfaces__card" style:background-color={surface}>
          {#each TEXT as text (text.token)}
            <p style:color="var({text.token})"><strong>{text.role}</strong> <code>{text.token}</code></p>
          {/each}
        </div>
      {/each}
    </div>
  {/snippet}
</Story>

<style lang="scss">
  .palette {
    display: flex;
    flex-direction: column;
    gap: 6px;

    &__row {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    &__name {
      width: 80px;

      font-size: 12px;
      color: var(--color-text);
    }

    &__swatch {
      width: 32px;
      height: 32px;

      border-radius: 4px;
      border: 1px solid hsl(var(--color-plain-hsl), var(--l90));
    }
  }

  .surfaces {
    display: flex;
    gap: 12px;

    &__card {
      padding: 12px;
      border-radius: 6px;

      p {
        font-size: 12px;
        line-height: 1.8;
      }

      code {
        font-size: 10px;
      }
    }
  }
</style>
