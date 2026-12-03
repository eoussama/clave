<script lang="ts">
  import Extras from "./components/Extras.svelte";
  import Faq from "./components/Faq.svelte";
  import Footer from "./components/Footer.svelte";
  import Hero from "./components/Hero.svelte";
  import Install from "./components/Install.svelte";
  import Languages from "./components/Languages.svelte";
  import Nav from "./components/Nav.svelte";
  import Promises from "./components/Promises.svelte";
  import Stories from "./components/Stories.svelte";
  import Trailer from "./components/Trailer.svelte";
</script>

<a class="skip" href="#main">Skip to content</a>
<Nav />
<main id="main">
  <Hero />
  <Trailer />
  <Stories />
  <Languages />
  <Extras />
  <Promises />
  <Install />
  <Faq />
</main>
<Footer />

<style>
  /* The art and its shadows may reach past the edges; they never make the page scroll sideways. */
  main {
    overflow-x: clip;
  }
</style>
