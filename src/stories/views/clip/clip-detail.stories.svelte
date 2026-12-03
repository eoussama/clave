<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import ClipDetail from "~/lib/components/views/clip/clip-detail.svelte";

  import { DOCUMENT, makeClip, SCREENSHOT } from "../../fixtures";



  const clip = makeClip({ sensitive: true });

  const { Story } = defineMeta({
    title: "Views/Clip/Detail",
    component: ClipDetail,
    args: { onsave: fn(async () => {}), onclose: fn(), ondelete: fn(), onreveal: fn(async () => true) },
    argTypes: {
      mode: { control: "select", options: ["creation", "update", "view"] },
      morphFrom: { control: false },
    },
  });
</script>

<Story name="Default" args={{ clip, mode: "update" }} />
<Story name="View" args={{ clip, mode: "view" }} />
<Story name="Create" args={{ clip: null, mode: "creation" }} />
<Story name="Pasted" args={{ clip: null, mode: "creation", draft: "someone@example.com" }} />
<Story name="Screenshot" args={{ clip: SCREENSHOT, mode: "view" }} />
<Story name="File" args={{ clip: DOCUMENT, mode: "view" }} />
