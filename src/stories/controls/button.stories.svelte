<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";
  import { fn } from "storybook/test";

  import Button from "~/lib/components/controls/button.svelte";
  import { ICONS } from "~/lib/components/icons/icons";



  const { Story } = defineMeta({
    title: "Controls/Button",
    component: Button,
    args: { onclick: fn() },
    argTypes: {
      variant: { control: "select", options: ["text", "outline", "fill"] },
      color: { control: "select", options: ["plain", "primary", "secondary", "failure", "warning", "success"] },
      size: { control: "radio", options: ["normal", "small"] },
      type: { control: "select", options: ["button", "submit", "reset"] },
      icon: { control: "select", options: [null, ...Object.keys(ICONS)] },
      loadingLabel: { control: "text", if: { arg: "loading", truthy: true } },
    },
  });
</script>

<Story name="Default" args={{ label: "Default" }} />
<Story name="Style" args={{ label: "Style", variant: "fill" }} />
<Story name="Color" args={{ color: "primary", label: "Color" }} />
<Story name="Shine" args={{ shine: true, label: "Shine" }} />
<Story name="Ripple" args={{ ripple: true, label: "Ripple" }} />
<Story name="Disabled" args={{ disabled: true, label: "Disabled" }} />
<Story name="Loading" args={{ loading: true, label: "Save", loadingLabel: "Loading..." }} />
<Story name="Icon & Text" args={{ icon: "check", label: "Save" }} />
<Story name="Icon" args={{ icon: "contentCopy" }} />
<Story name="Size" args={{ size: "small", label: "Small" }} />
<Story name="Link" args={{ href: "https://to.ouss.es/tip", icon: "favorite", label: "Leave a tip", variant: "fill", color: "primary" }} />
