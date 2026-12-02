<script module lang="ts">
  import { defineMeta } from "@storybook/svelte-vite";

  import Dropdown from "~/lib/components/controls/dropdown.svelte";



  const options = [
    { value: "orange", label: "Orange" },
    { value: "apple", label: "Apple" },
    { value: "banana", label: "Banana" },
    { value: "grape", label: "Grape" },
  ];

  const { Story } = defineMeta({
    title: "Controls/Dropdown",
    component: Dropdown,
    args: { options },
  });
</script>

<Story name="Default" args={{ label: "Default" }} />
<Story name="Disabled" args={{ label: "Disabled", disabled: true }} />
<Story name="Readonly" args={{ label: "Readonly", readonly: true, value: "apple" }} />
<Story name="Error" args={{ label: "Default", error: true, errorMsg: "This is an error!" }} />
