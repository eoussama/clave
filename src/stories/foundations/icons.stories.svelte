<script module lang="ts">
  import type { TIconName } from "~/lib/components/icons/icons";

  import { defineMeta } from "@storybook/svelte-vite";

  import Icon from "~/lib/components/icons/icon.svelte";
  import { ICONS } from "~/lib/components/icons/icons";



  const NAMES = Object.keys(ICONS) as Array<TIconName>;

  const { Story } = defineMeta({
    title: "Foundations/Icons",
    component: Icon,
    parameters: {
      docs: { description: { component: "Every icon Clave draws: Material icons and Font Awesome's circle-notch, inlined. They take the color of the text around them." } },
    },
    args: { name: "add" },
    argTypes: {
      name: { control: "select", options: NAMES },
    },
  });
</script>

<Story name="Single">
  {#snippet template(args)}
    <div class="icon">
      <Icon {...args} />
    </div>
  {/snippet}
</Story>

<Story name="All">
  {#snippet template()}
    <ul class="gallery">
      {#each NAMES as name (name)}
        <li class="gallery__item">
          <span class="icon"><Icon {name} /></span>
          <code>{name}</code>
        </li>
      {/each}
    </ul>
  {/snippet}
</Story>

<style lang="scss">
  .icon {
    display: inline-flex;

    width: 24px;
    height: 24px;

    color: var(--color-primary-strong);
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(4, 110px);
    gap: 12px;

    margin: 0;
    padding: 0;
    list-style: none;

    &__item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;

      padding: 10px;
      border-radius: 6px;
      background-color: hsl(var(--color-primary-hsl), var(--l97));

      code {
        font-size: 11px;
        color: var(--color-primary-text);
      }
    }
  }
</style>
