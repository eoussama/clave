import App from "./App.svelte";
import { start } from "./start";



start(App);

/**
 * Brings sections in as they scroll into view. What's already on screen shows
 * at once, so nothing blinks while the page starts. With reduced motion asked
 * for, the stylesheet shows everything as it is, without the rise.
 */
function reveal(): void {
  const elements = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        (entry.target as HTMLElement).dataset.shown = "";
        observer.unobserve(entry.target);
      }
    }
  }, { rootMargin: "0px 0px -8% 0px" });

  for (const element of elements) {
    if (element.getBoundingClientRect().top < innerHeight * 0.92) {
      element.dataset.shown = "";
    }
    else {
      observer.observe(element);
    }
  }

  document.documentElement.classList.add("js");
}

reveal();
