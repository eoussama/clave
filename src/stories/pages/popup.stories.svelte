<script module lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";
  import type { TTheme } from "~/lib/clips/settings";

  import { defineMeta } from "@storybook/svelte-vite";

  import Button from "~/lib/components/controls/button.svelte";
  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Loader from "~/lib/components/layout/loader.svelte";
  import Tip from "~/lib/components/layout/tip.svelte";
  import Home from "~/lib/components/views/home.svelte";

  import { CLIPS, makeClip } from "../fixtures";



  const { Story } = defineMeta({
    title: "Pages/Popup",
    parameters: {
      docs: {
        description: {
          component: "The whole popup, put together as the extension does, working on sample clips kept in the story. The PIN for sensitive clips is 1234 once set.",
        },
      },
    },
  });
</script>

<script lang="ts">
  let clips = $state<Array<TClip>>([...CLIPS]);
  let helpOpen = $state(false);
  let settingsOpen = $state(false);
  let pinSet = $state(false);
  let unlocked = $state(false);
  let theme = $state<TTheme>("system");
  let created = 0;

  /**
   * Saves a new clip on top of the list.
   *
   * @param fields The clip's fields.
   * @returns The clip.
   */
  async function oncreate(fields: TClipFields): Promise<TClip> {
    const clip = makeClip({ ...fields, id: `popup${created++}`, createdAt: Date.now() });

    clips = [clip, ...clips];

    return clip;
  }
</script>

{#snippet popup(loading: boolean)}
  <div class="story-popup popup">
    <Loader {loading}>
      <Head>
        {#snippet controls()}
          <Tip message="Settings" position="left">
            <Button icon="settings" ariaLabel="Settings" size="small" variant="fill" color="primary" onclick={() => (settingsOpen = true)} />
          </Tip>
          <Tip message="Keyboard shortcuts" position="left">
            <Button icon="keyboard" ariaLabel="Keyboard shortcuts" size="small" variant="fill" color="primary" onclick={() => (helpOpen = true)} />
          </Tip>
        {/snippet}
      </Head>

      <main class="popup__body">
        <Home
          bind:helpOpen
          bind:settingsOpen
          {clips}
          {pinSet}
          {theme}
          locked={pinSet && !unlocked}
          {oncreate}
          onupdate={async (id, fields) => {
            clips = clips.map(clip => (clip.id === id ? { ...clip, ...fields, updatedAt: Date.now() } : clip));
          }}
          ondelete={async (ids) => {
            const removed = clips.filter(clip => ids.includes(clip.id));

            clips = clips.filter(clip => !ids.includes(clip.id));

            return removed;
          }}
          onrestore={async (removed) => {
            clips = [...clips, ...removed];
          }}
          oncopy={() => {}}
          onunlock={async (pin) => {
            unlocked = pin === "1234";

            return unlocked;
          }}
          onsetpin={async (_pin, current) => {
            if (pinSet && current !== "1234") {
              return false;
            }

            pinSet = true;
            unlocked = true;

            return true;
          }}
          onremovepin={async (current) => {
            pinSet = current !== "1234";

            return !pinSet;
          }}
          onresetpin={async () => {
            clips = clips.filter(clip => !clip.sensitive);
            pinSet = false;
          }}
          ontheme={(picked) => {
            theme = picked;
            document.documentElement.dataset.theme = picked === "system" ? "light" : picked;
          }}
          version="0.1.0"
        />
      </main>
    </Loader>

    <Foot version="0.1.0" />
  </div>
{/snippet}

<Story name="Default">
  {#snippet template()}
    {@render popup(false)}
  {/snippet}
</Story>

<Story name="Loading">
  {#snippet template()}
    {@render popup(true)}
  {/snippet}
</Story>

<style lang="scss">
  .popup {
    display: flex;
    flex-direction: column;

    &__body {
      flex: 1;
      max-height: calc(100% - 60px);
      padding: var(--spacing-padding);
    }
  }
</style>
