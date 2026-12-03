/**
 * Tells whether text runs right to left where an element is (in Arabic, say),
 * so what goes "forward" sideways goes left.
 *
 * @param element The element.
 * @returns Whether it does.
 */
export function isRtl(element: Element): boolean {
  return getComputedStyle(element).direction === "rtl";
}

/**
 * Sets a page's language and the way its text runs, from the messages in use: a
 * language Clave has no messages for shows English, left to right.
 *
 * @param root The page's root element.
 * @param lang The language of the messages.
 * @param dir Their direction, as the messages give it.
 */
export function applyLocale(root: HTMLElement, lang: string, dir: string): void {
  root.lang = lang;
  root.dir = dir === "rtl" ? "rtl" : "ltr";
}
