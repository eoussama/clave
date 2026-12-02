import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import { applyCachedTheme } from "~/lib/theme";

import Import from "./Import.svelte";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "~/style/main.scss";



const target = document.getElementById("app");

invariant(target, "Import root element #app is missing.");

// The scheme picked in the popup, so the page matches it.
applyCachedTheme(document.documentElement, globalThis.localStorage);

export default mount(Import, { target });
