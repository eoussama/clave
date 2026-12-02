<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";



  const { Story } = defineMeta({
    title: "Foundations/Typography",
    parameters: {
      docs: { description: { component: "Open Sans, self-hosted in three weights, and the sizes the popup uses." } },
    },
  });

  const WEIGHTS = [
    { token: "--font-weight-light", name: "Light, 300: body text and contents" },
    { token: "--font-weight-regular", name: "Regular, 400: inputs and buttons" },
    { token: "--font-weight-bold", name: "Bold, 700: titles and names" },
  ];

  const SIZES = [
    { size: 18, use: "Loading message" },
    { size: 16, use: "Dialog titles" },
    { size: 14, use: "Body, inputs, clip contents" },
    { size: 12, use: "Labels, clip titles, tips, small buttons" },
    { size: 11, use: "Footer, dates" },
    { size: 10, use: "Tags, keys" },
  ];
</script>

<Story name="Weights">
  {#snippet template()}
    <div class="type">
      {#each WEIGHTS as weight (weight.token)}
        <p style:font-weight="var({weight.token})">{weight.name}</p>
      {/each}
    </div>
  {/snippet}
</Story>

<Story name="Sizes">
  {#snippet template()}
    <div class="type">
      {#each SIZES as item (item.size)}
        <p style:font-size="{item.size}px">{item.size}px · {item.use}</p>
      {/each}
    </div>
  {/snippet}
</Story>

<style lang="scss">
  .type {
    display: flex;
    flex-direction: column;
    gap: 6px;

    color: var(--color-text);
    font-family: var(--font-family-primary);
  }
</style>
