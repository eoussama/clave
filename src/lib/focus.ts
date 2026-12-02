/** What can take focus from the keyboard. */
const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex=\"-1\"])",
].join(", ");

/** The fields worth starting on, in a form. */
const FIELDS = "input:not([disabled]):not([type=\"search\"]), textarea:not([disabled]), select:not([disabled])";

/**
 * Lists what can take focus inside an element, in tab order.
 *
 * @param root The element.
 * @returns The focusable elements.
 */
export function focusables(root: HTMLElement): Array<HTMLElement> {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
}

/**
 * Finds the first field to type into inside an element.
 *
 * @param root The element.
 * @returns The field, or `null` when there is none.
 */
export function firstField(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(FIELDS);
}

/**
 * Keeps Tab and Shift+Tab inside an element, wrapping from its last focusable
 * element to its first and back.
 *
 * @param root The element focus stays in.
 * @param event The key press.
 * @returns Whether focus was moved.
 */
export function trapTab(root: HTMLElement, event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">): boolean {
  if (event.key !== "Tab") {
    return false;
  }

  const items = focusables(root);
  const first = items[0];
  const last = items.at(-1);
  const active = root.ownerDocument.activeElement;

  // Stryker disable next-line LogicalOperator,ConditionalExpression: the first and last are missing together.
  if (first === undefined || last === undefined) {
    event.preventDefault();
    root.focus();

    return true;
  }

  const outside = !root.contains(active);

  if (event.shiftKey && (active === first || active === root || outside)) {
    event.preventDefault();
    last.focus();

    return true;
  }

  if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault();
    first.focus();

    return true;
  }

  return false;
}
