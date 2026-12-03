<script module lang="ts">
  import type { TMenuItem } from "~/lib/components/controls/menu.svelte";

  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Menu from "~/lib/components/controls/menu.svelte";



  const CLIP_ITEMS: Array<TMenuItem> = [
    { id: "copy", label: "Copy", icon: "contentCopy" },
    { id: "copyAs", label: "Copy as", icon: "textFormat", items: [{ id: "as:upper", label: "UPPERCASE" }, { id: "as:title", label: "Title Case" }, { id: "as:json", label: "Pretty JSON" }] },
    { id: "open", label: "Open", icon: "openInFull" },
    { id: "edit", label: "Edit", icon: "edit" },
    { separator: true },
    { id: "pin", label: "Pin to top", icon: "pushPin" },
    { id: "sync", label: "Keep on this device", icon: "smartphone" },
    { id: "select", label: "Select", icon: "checkBox" },
    { separator: true },
    { id: "delete", label: "Delete", icon: "delete", danger: true },
  ];

  const SORT_ITEMS: Array<TMenuItem> = [
    { id: "newest", label: "Newest first", checked: true },
    { id: "oldest", label: "Oldest first", checked: false },
    { id: "used", label: "Recently used", checked: false },
    { id: "frequent", label: "Most used", checked: false },
    { id: "title", label: "By title", checked: false },
    { id: "custom", label: "My order", checked: false },
  ];

  const { Story } = defineMeta({
    title: "Controls/Menu",
    component: Menu,
    parameters: {
      docs: {
        description: {
          component: "A menu opened where it's asked for: a clip's, on a right-click, or the order of the list. Arrow keys move through it, → and ← open and leave a submenu, Enter picks, Escape closes.",
        },
        // Placed in the window, it shows in its own story rather than inline.
        story: { inline: false, height: "380px" },
      },
    },
    args: { x: 24, y: 24, label: "Clip", onselect: fn(), onclose: fn() },
  });
</script>

<Story name="Clip" args={{ items: CLIP_ITEMS }} />
<Story name="Choice" args={{ items: SORT_ITEMS, label: "Order" }} />
