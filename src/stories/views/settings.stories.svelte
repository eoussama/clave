<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Settings from "~/lib/components/views/settings.svelte";

  import { SYNC_STATUS } from "../fixtures";



  const { Story } = defineMeta({
    title: "Views/Settings",
    component: Settings,
    parameters: {
      docs: {
        description: {
          component: "The settings: the appearance, the language (the browser's, marked, until another is picked), how long clips are kept, sync, backups, the PIN that guards sensitive clips, and, last, about Clave, with a tip link. In this story, the browser is in English and the current PIN is 1234.",
        },
      },
    },
    args: {
      pinSet: false,
      status: SYNC_STATUS,
      language: null,
      browserLanguage: "en",
      onlanguage: fn(),
      version: "0.1.0",
      onsetpin: fn(async (_pin: string, current: string) => current === "" || current === "1234"),
      onremovepin: fn(async (current: string) => current === "1234"),
      onresetpin: fn(async () => {}),
      onexport: fn(),
      onimport: fn(),
      ontheme: fn(),
      onexpiry: fn(),
      onclose: fn(),
    },
  });

  /**
   * Scrolls the settings to their about section, the last one.
   *
   * @param context The story's context.
   * @param context.canvasElement Where the story is drawn.
   * @returns Once scrolled.
   */
  async function showAbout({ canvasElement }: { canvasElement: HTMLElement }): Promise<void> {
    // Once the dialog is in (the endless shine aside), as it only has its full height then.
    const opening = canvasElement.ownerDocument.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY);

    await Promise.allSettled(opening.map(async animation => animation.finished));

    // The dialog scrolls; the about section is at its end.
    const body = canvasElement.querySelector("#settings-about")?.closest<HTMLElement>(".modal__body");

    body?.scrollTo({ top: body.scrollHeight });
  }
</script>

<Story name="No PIN">
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>

<Story name="PIN set" args={{ pinSet: true }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>

<Story name="Sync off" args={{ status: { ...SYNC_STATUS, mode: "local" } }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>

<Story name="Language picked" args={{ language: "fr" }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>

<Story name="About" play={showAbout}>
  {#snippet template(args)}
    <div class="story-popup">
      <Settings {...args} />
    </div>
  {/snippet}
</Story>
