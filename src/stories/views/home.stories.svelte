<script module lang="ts">
  import type { TClip, TClipFields } from "~/lib/clips/model";

  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Foot from "~/lib/components/layout/foot.svelte";
  import Head from "~/lib/components/layout/head.svelte";
  import Home from "~/lib/components/views/home.svelte";

  import { CLIPS, makeClip } from "../fixtures";



  const { Story } = defineMeta({
    title: "Views/Home",
    component: Home,
    parameters: {
      docs: {
        description: {
          component: "The clip controls together: the new clip action, the searchable list, and the clip detail, working on sample clips kept in the story.",
        },
      },
    },
    args: {
      clips: CLIPS,
      oncreate: fn(async (fields: TClipFields) => makeClip({ ...fields, id: "story-new" })),
      onupdate: fn(async () => {}),
      ondelete: fn(async () => []),
      oncopy: fn(),
      version: "0.1.0",
    },
  });
</script>

<script lang="ts">
  let clips = $state<Array<TClip>>([...CLIPS]);
  let created = 0;
</script>

<Story name="Default">
  {#snippet template(args)}
    <div class="story-popup">
      <Head />

      <div class="body">
        <Home
          {...args}
          {clips}
          oncreate={async (fields) => {
            await args.oncreate(fields);

            const clip = makeClip({ ...fields, id: `story${created++}`, createdAt: Date.now() });

            clips = [clip, ...clips];

            return clip;
          }}
          onupdate={async (id, fields) => {
            await args.onupdate(id, fields);
            clips = clips.map(clip => (clip.id === id ? { ...clip, ...fields } : clip));
          }}
          ondelete={async (ids) => {
            await args.ondelete(ids);

            const removed = clips.filter(clip => ids.includes(clip.id));

            clips = clips.filter(clip => !ids.includes(clip.id));

            return removed;
          }}
          onrestore={async (removed) => {
            clips = [...clips, ...removed];
          }}
        />
      </div>

      <Foot version="0.1.0" />
    </div>
  {/snippet}
</Story>

<Story name="Empty" args={{ clips: [] }}>
  {#snippet template(args)}
    <div class="story-popup">
      <Head />

      <div class="body">
        <Home {...args} />
      </div>

      <Foot version="0.1.0" />
    </div>
  {/snippet}
</Story>

<style lang="scss">
  .story-popup {
    display: flex;
    flex-direction: column;

    .body {
      flex: 1;
      max-height: calc(100% - 60px);
      padding: var(--spacing-padding);
    }
  }
</style>
