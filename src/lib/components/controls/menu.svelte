<script lang="ts" module>
  import type { TIconName } from "../icons/icons";


  /** An entry of a menu: an action, one of a choice (checked or not), a submenu, or a divider. */
  export type TMenuItem = { separator: true } | {
    id: string;
    label: string;
    icon?: TIconName;
    /** A choice among others; `true` for the one picked. */
    checked?: boolean;
    disabled?: boolean;
    /** Shown in red: it deletes something. */
    danger?: boolean;
    /** A submenu, opened beside the entry. */
    items?: Array<TMenuItem>;
  };

  // Menus open now: while any is, the popup's own shortcuts and paste stand down.
  let opened = 0;

  /**
   * Tells whether a menu is open.
   *
   * @returns Whether one is.
   */
  export function menuIsOpen(): boolean {
    return opened > 0;
  }
</script>

<script lang="ts">
  import { onMount, tick } from "svelte";

  import { isRtl } from "../../direction";
  import Icon from "../icons/icon.svelte";
  import { fade } from "../transitions";
  import Self from "./menu.svelte";



  type TProps = {
    items: Array<TMenuItem>;
    /**
     * Where it opens: the pointer, or the corner of what opened it. Its left edge goes
     * there, or its right edge where text runs right to left, so it opens the way text runs.
     */
    x: number;
    y: number;
    /** What the menu is for, for screen readers. */
    label: string;
    /** Called with the entry picked; the menu closes. */
    onselect: (id: string) => void;
    /** Called when the menu closes without a pick (Escape, a click elsewhere, Tab). */
    onclose: (reason: "escape" | "outside" | "tab" | "back") => void;
    /** A submenu: ← goes back to the menu it came from. */
    nested?: boolean;
  };

  const { items, x, y, label, onselect, onclose, nested = false }: TProps = $props();

  const MARGIN = 6;
  // About how wide a submenu is, to tell whether it fits beside its menu.
  const SUBMENU_WIDTH = 180;

  let element = $state<HTMLElement>();
  let left = $state(0);
  let top = $state(0);
  // The submenu open, by the index of its entry.
  let open = $state<number | null>(null);
  let openAt = $state({ x: 0, y: 0 });

  /**
   * The entries that can take focus, in order.
   *
   * @returns The entries.
   */
  function entries(): Array<HTMLElement> {
    return [...element?.querySelectorAll<HTMLElement>(":scope > [role^=menuitem]:not([aria-disabled=true])") ?? []];
  }

  /**
   * Moves focus to another entry, wrapping around.
   *
   * @param step How many entries on (negative goes back), or `"first"`/`"last"`.
   */
  function move(step: number | "first" | "last"): void {
    const all = entries();
    const current = all.indexOf(document.activeElement as HTMLElement);
    const next = step === "first" ? 0 : step === "last" ? all.length - 1 : (current + step + all.length) % all.length;

    all[next]?.focus();
  }

  // Placed where asked, but kept inside the window; focus goes to its first entry.
  onMount(() => {
    const box = element!.getBoundingClientRect();
    const start = isRtl(element!) ? x - box.width : x;

    left = Math.max(MARGIN, Math.min(start, innerWidth - box.width - MARGIN));
    top = Math.max(MARGIN, Math.min(y, innerHeight - box.height - MARGIN));
    void tick().then(() => move("first"));

    // Submenus sit inside their menu, so a press in any of them is inside.
    const outside = (event: PointerEvent): void => {
      if (!nested && !(event.target instanceof Node && element?.contains(event.target) === true)) {
        onclose("outside");
      }
    };

    // Not on the press that opened it.
    const timer = setTimeout(() => document.addEventListener("pointerdown", outside, true));

    opened += 1;

    return () => {
      opened -= 1;
      clearTimeout(timer);
      document.removeEventListener("pointerdown", outside, true);
    };
  });

  /**
   * Opens a submenu beside its entry.
   *
   * @param index The entry's index.
   * @param target The entry.
   * @param focus Whether focus goes into it (opened from the keyboard).
   */
  function openSubmenu(index: number, target: HTMLElement, focus: boolean): void {
    const box = target.getBoundingClientRect();
    // Beside it, on the side text runs to, unless there's no room there. As for any menu,
    // where it opens is its left edge, or its right edge right to left.
    const x = isRtl(target)
      ? (box.left - SUBMENU_WIDTH < 0 ? box.right + SUBMENU_WIDTH + 2 : box.left - 2)
      : (box.right + SUBMENU_WIDTH > innerWidth ? box.left - SUBMENU_WIDTH - 2 : box.right + 2);

    openAt = { x, y: box.top - 4 };
    open = index;

    if (!focus) {
      void tick().then(() => target.focus());
    }
  }

  /**
   * Runs an entry: opens its submenu, or picks it.
   *
   * @param item The entry.
   * @param index Its index.
   * @param target Its element.
   * @param focus Whether a submenu takes focus.
   */
  function activate(item: TMenuItem, index: number, target: HTMLElement, focus = true): void {
    if ("separator" in item || item.disabled === true) {
      return;
    }

    if (item.items !== undefined) {
      openSubmenu(index, target, focus);

      return;
    }

    onselect(item.id);
  }

  /**
   * Moves through the menu with the keyboard.
   *
   * @param event The key press.
   */
  function onKeyDown(event: KeyboardEvent): void {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => move("first"),
      End: () => move("last"),
      Escape: () => onclose("escape"),
      [element !== undefined && isRtl(element) ? "ArrowRight" : "ArrowLeft"]: () => nested && onclose("back"),
      Tab: () => onclose("tab"),
    };

    const run = keys[event.key];

    // No key reaches the popup's shortcuts while the menu is open.
    event.stopPropagation();

    if (run !== undefined) {
      event.preventDefault();
      run();
    }
  }
</script>

<div
  bind:this={element}
  class="menu"
  role="menu"
  tabindex="-1"
  aria-label={label}
  style:left="{left}px"
  style:top="{top}px"
  onkeydown={onKeyDown}
  oncontextmenu={event => event.preventDefault()}
  transition:fade={{ duration: 100 }}
>
  {#each items as item, index (index)}
    {#if "separator" in item}
      <div class="menu__separator" role="separator"></div>
    {:else}
      <div
        class="menu__item"
        class:menu__item--danger={item.danger}
        class:menu__item--open={open === index}
        role={item.checked === undefined ? "menuitem" : "menuitemradio"}
        tabindex="-1"
        aria-checked={item.checked}
        aria-disabled={item.disabled}
        aria-haspopup={item.items === undefined ? undefined : "menu"}
        aria-expanded={item.items === undefined ? undefined : open === index}
        onclick={event => activate(item, index, event.currentTarget, false)}
        onpointermove={(event) => {
          // Only a pointer that moves takes over: one resting where a menu opens leaves the keyboard's place alone.
          if (document.activeElement === event.currentTarget) {
            return;
          }

          event.currentTarget.focus();

          if (item.items !== undefined) {
            openSubmenu(index, event.currentTarget, false);
          }
          else {
            open = null;
          }
        }}
        onkeydown={(event) => {
          if (event.key === "Enter" || event.key === " " || (event.key === (isRtl(event.currentTarget) ? "ArrowLeft" : "ArrowRight") && item.items !== undefined)) {
            event.preventDefault();
            event.stopPropagation();
            activate(item, index, event.currentTarget);
          }
        }}
      >
        <span class="menu__icon">
          {#if item.checked === true}
            <Icon name="check" />
          {:else if item.icon !== undefined && item.checked === undefined}
            <Icon name={item.icon} />
          {/if}
        </span>
        <span class="menu__label">{item.label}</span>
        {#if item.items !== undefined}
          <span class="menu__more"><Icon name="chevronRight" /></span>
        {/if}
      </div>

      {#if item.items !== undefined && open === index}
        <Self
          nested
          items={item.items}
          x={openAt.x}
          y={openAt.y}
          label={item.label}
          {onselect}
          onclose={(reason) => {
            open = null;

            if (reason === "back") {
              void tick().then(() => entries()[index]?.focus());
            }
            else {
              onclose(reason);
            }
          }}
        />
      {/if}
    {/if}
  {/each}
</div>

<style lang="scss">
  @use "../../../style/utils/card" as *;

  .menu {
    $root: &;

    @include card;

    z-index: 30;
    position: fixed;

    min-width: 170px;
    max-width: 240px;
    padding: 4px;

    outline: none;
    border-radius: var(--radius-m);
    box-shadow: var(--card-shadow), 0 8px 24px 0 var(--shadow-color);

    &__item {
      display: flex;
      align-items: center;
      gap: 8px;

      padding: 6px 8px;
      border-radius: var(--radius-s);

      cursor: pointer;
      outline: none;
      user-select: none;

      font-size: 13px;
      color: var(--color-text);

      &:focus,
      &--open {
        background-color: hsl(var(--color-primary-hsl), var(--l95));
      }

      &[aria-disabled="true"] {
        cursor: default;
        opacity: 0.5;
      }

      &--danger {
        color: var(--color-failure-strong);

        &:focus {
          background-color: hsl(var(--color-failure-hsl), var(--l95));
        }
      }
    }

    &__icon,
    &__more {
      display: inline-flex;
      flex-shrink: 0;

      width: 16px;
      height: 16px;

      color: var(--color-primary-strong);
    }

    &__item--danger &__icon {
      color: inherit;
    }

    &__more {
      margin-inline-start: auto;
      color: var(--color-primary-text);

      // It points the way the submenu opens.
      :global([dir="rtl"]) & {
        transform: scaleX(-1);
      }
    }

    &__label {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    &__separator {
      height: 1px;
      margin: 4px 6px;

      background-color: var(--card-border);
    }
  }
</style>
