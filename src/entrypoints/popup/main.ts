import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import App from "./App.svelte";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "~/style/main.scss";



const target = document.getElementById("app");

invariant(target, "Popup root element #app is missing.");

export default mount(App, { target });
