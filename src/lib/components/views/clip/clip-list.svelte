<script lang="ts">
  import type { TClip } from "../../../clips/model";
  import type { TSort } from "../../../clips/settings";
  import type { TMenuItem } from "../../controls/menu.svelte";

  import { tick, untrack } from "svelte";
  import { i18n } from "~/lib/i18n";

  import { scrollFade } from "../../../actions/scroll-fade";
  import { matchesSearch, searchClips } from "../../../clips/search";
  import { SORTS } from "../../../clips/settings";
  import { canReorder, placeBetween, sortClips } from "../../../clips/sort";
  import { isRtl } from "../../../direction";
  import { springOut } from "../../../motion";
  import Button from "../../controls/button.svelte";
  import Menu from "../../controls/menu.svelte";
  import Tip from "../../layout/tip.svelte";
  import { flip, slide } from "../../transitions";
  import Empty from "../empty.svelte";
  import ClipItem from "./clip-item.svelte";
  import ClipSearch from "./clip-search.svelte";



  type TProps = {
    /** The clips, in display order. */
    clips: ReadonlyArray<TClip>;
    /** Called when a clip is opened. */
    onview?: (clip: TClip) => void;
    /** Called when a clip's content should be copied. */
    oncopy?: (clip: TClip) => Promise<boolean> | void;
    /** Asks for the PIN before sensitive content is shown or copied. */
    onreveal?: () => Promise<boolean>;
    /** The ID of a clip just saved, brought into view and flashed. */
    highlight?: string | null;
    /** How the list is ordered. */
    sort?: TSort;
    /** Called with the order picked. */
    onsort?: (sort: TSort) => void;
    /** Called with the new places of the clips moved by hand (dragged, or with Alt + ↑/↓). */
    onreorder?: (orders: Map<string, number>) => void;
    /** Clips are being picked. */
    selecting?: boolean;
    /** The clips picked. */
    selected?: ReadonlySet<string>;
    /** Called to pick a clip or leave it out. */
    ontoggle?: (clip: TClip) => void;
    /** Called to pick every clip shown, or none. */
    onselectall?: (ids: Array<string>, all: boolean) => void;
    /** Called to open a clip's menu. */
    oncontext?: (clip: TClip, x: number, y: number) => void;
    /** What the list is searched for. */
    search?: string;
  };

  let {
    clips,
    onview,
    oncopy,
    onreveal,
    highlight = null,
    sort = "newest",
    onsort,
    onreorder,
    selecting = false,
    selected = new Set(),
    ontoggle,
    onselectall,
    oncontext,
    search: searchTerm = $bindable(""),
  }: TProps = $props();

  // How far a press on a row's tile moves before it is a drag, in pixels.
  const DRAG_START = 4;
  // How close to the list's top or bottom a drag scrolls it, and how fast.
  const EDGE = 32;
  const EDGE_STEP = 8;

  let list = $state<HTMLElement>();
  let sortMenu = $state<{ x: number; y: number } | null>(null);
  // Places just given by a drag, shown at once while they are saved.
  let moved = $state<Map<string, number>>(new Map());
  // The row being dragged: how far it has gone, and the spot in its group it would land on.
  let drag = $state<{ id: string; dy: number; target: number } | null>(null);

  const placed = $derived(moved.size === 0 ? clips : clips.map(clip => (moved.has(clip.id) ? { ...clip, order: moved.get(clip.id)! } : clip)));
  // Moved by hand, the list is in the user's own order (newest first, until then).
  const order = $derived(moved.size > 0 && sort === "newest" ? "custom" : sort);
  const filteredClips = $derived(searchClips(sortClips(placed, order), searchTerm));
  // Moving by hand needs every clip in sight, in an order the user can change.
  const movable = $derived(onreorder !== undefined && canReorder(sort) && searchTerm.length === 0 && !selecting);

  // Saved: the places shown are those stored, so the ones given by the drag can go.
  $effect(() => {
    const current = clips;

    untrack(() => {
      if (moved.size > 0 && [...moved].every(([id, place]) => current.find(clip => clip.id === id)?.order === place)) {
        moved = new Map();
      }
    });
  });

  const SORT_LABELS: Record<TSort, string> = {
    newest: i18n.t("sort.newest"),
    oldest: i18n.t("sort.oldest"),
    used: i18n.t("sort.used"),
    frequent: i18n.t("sort.frequent"),
    title: i18n.t("sort.title"),
    custom: i18n.t("sort.custom"),
  };

  const sortItems = $derived<Array<TMenuItem>>(SORTS.map(option => ({ id: option, label: SORT_LABELS[option], checked: option === sort })));

  /**
   * The clips of a clip's group, pinned or not, as shown.
   *
   * @param clip The clip.
   * @returns Its group.
   */
  function groupOf(clip: TClip): Array<TClip> {
    return filteredClips.filter(other => other.pinned === clip.pinned);
  }

  /**
   * Moves a clip to a spot in its group, showing it there at once.
   *
   * @param clip The clip.
   * @param index Its spot in the group, counted without it.
   */
  function moveTo(clip: TClip, index: number): void {
    const group = groupOf(clip);

    if (group.findIndex(other => other.id === clip.id) === index) {
      return;
    }

    const orders = placeBetween(group, clip.id, index);

    moved = new Map([...moved, ...orders]);
    onreorder?.(orders);
  }

  /**
   * Starts watching a press on a row's tile, which becomes a drag once it moves.
   *
   * @param event The press.
   */
  function onPointerDown(event: PointerEvent): void {
    const tile = (event.target as Element).closest(".clip__badge");
    const row = tile?.closest<HTMLElement>("[data-clip-id]");
    const clip = filteredClips.find(item => item.id === row?.dataset.clipId);

    if (!movable || event.button !== 0 || list === undefined || clip === undefined) {
      return;
    }

    const group = groupOf(clip);
    const index = group.indexOf(clip);
    // Where each row of the group sits, measured once, in the list's own coordinates.
    const spots = group.map((item) => {
      const box = list!.querySelector(`[data-clip-id="${item.id}"]`)!.getBoundingClientRect();

      return { id: item.id, top: box.top + list!.scrollTop, height: box.height };
    });
    const start = { y: event.clientY, scroll: list.scrollTop };
    let pointerY = event.clientY;
    let frame = 0;

    const position = (): void => {
      const own = spots[index]!;
      const dy = Math.max(spots[0]!.top - own.top, Math.min(pointerY - start.y + list!.scrollTop - start.scroll, spots.at(-1)!.top - own.top));

      if (drag === null && Math.abs(dy) < DRAG_START) {
        return;
      }

      // The spot it would land on: past the middle of each row it covers.
      const middle = own.top + dy + own.height / 2;
      const target = spots.filter((spot, at) => at !== index && spot.top + spot.height / 2 < middle).length;

      drag = { id: clip.id, dy, target };
    };

    // Near the top or bottom of the list, it scrolls while dragged.
    const scroll = (): void => {
      const box = list!.getBoundingClientRect();

      if (drag !== null) {
        const step = pointerY < box.top + EDGE ? -EDGE_STEP : pointerY > box.bottom - EDGE ? EDGE_STEP : 0;

        if (step !== 0) {
          list!.scrollTop += step;
          position();
        }
      }

      frame = requestAnimationFrame(scroll);
    };

    const move = (next: PointerEvent): void => {
      pointerY = next.clientY;
      position();
    };

    const end = (): void => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);

      if (drag === null) {
        return;
      }

      const { target } = drag;

      // The click that ends a drag isn't one on the row (which would copy it).
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
      moveTo(clip, target);
      void tick().then(() => (drag = null));
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    frame = requestAnimationFrame(scroll);
  }

  /**
   * Stops a click from reaching what it landed on.
   *
   * @param event The click.
   */
  function swallow(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  /**
   * How far a row is pushed aside while another is dragged past it, or how far the dragged one has gone.
   *
   * @param clip The row's clip.
   * @returns The offset, in pixels.
   */
  function offsetOf(clip: TClip): number {
    if (drag === null) {
      return 0;
    }

    if (drag.id === clip.id) {
      return drag.dy;
    }

    const dragged = filteredClips.find(item => item.id === drag!.id);

    if (dragged === undefined || dragged.pinned !== clip.pinned) {
      return 0;
    }

    const group = groupOf(clip);
    const from = group.indexOf(dragged);
    const at = group.indexOf(clip);
    const height = list?.querySelector(`[data-clip-id="${dragged.id}"]`)?.getBoundingClientRect().height ?? 0;

    if (at > from && at <= drag.target) {
      return -height;
    }

    return at < from && at >= drag.target ? height : 0;
  }

  /**
   * Moves the focused clip one spot up or down its group with Alt + ↑/↓, keeping focus on it.
   *
   * @param event The key press.
   */
  function onKeyDown(event: KeyboardEvent): void {
    if (!movable || !event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) {
      return;
    }

    const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-clip-id]")?.dataset.clipId;
    const clip = filteredClips.find(item => item.id === id);

    if (clip === undefined) {
      return;
    }

    event.preventDefault();

    const group = groupOf(clip);
    const index = group.indexOf(clip) + (event.key === "ArrowUp" ? -1 : 1);

    if (index < 0 || index >= group.length) {
      return;
    }

    moveTo(clip, index);
    void tick().then(() => list?.querySelector<HTMLElement>(`[data-clip-id="${clip.id}"] .clip__main`)?.focus());
  }

  // A clip just saved that the current search would hide: clear the search so it shows. Only when a
  // clip is saved: typing a search while the new clip is still highlighted must not clear it.
  $effect(() => {
    const id = highlight;

    untrack(() => {
      const saved = clips.find(clip => clip.id === id);

      if (saved !== undefined && !matchesSearch(saved, searchTerm)) {
        searchTerm = "";
      }
    });
  });
</script>

<div class="clips">
  <Empty empty={clips.length === 0}>
    {#snippet note()}
      <div class="clips-empty">
        <div class="clips-empty__icon">
          <img src="/images/empty.svg" alt={i18n.t("list.emptyAlt")} />
        </div>

        <div class="clips-empty__message">
          <p class="clips-empty__title">{i18n.t("list.emptyTitle")}</p>
          <p class="clips-empty__hint">{i18n.t("list.emptyHint")} <kbd>Ctrl</kbd> + <kbd>V</kbd></p>
        </div>
      </div>
    {/snippet}

    {#snippet content()}
      <div class="clips-list">
        <div class="clips-search">
          <ClipSearch
            bind:value={searchTerm}
            checkCtrl={selecting}
            checked={selecting && filteredClips.length > 0 && filteredClips.every(clip => selected.has(clip.id))}
            oncheck={all => onselectall?.(filteredClips.map(clip => clip.id), all)}
          />

          {#if onsort !== undefined}
            <div class="clips-sort">
              <Tip message={i18n.t("sort.label")} position="left">
                <Button
                  ripple
                  icon="sort"
                  ariaLabel={`${i18n.t("sort.label")}: ${SORT_LABELS[sort]}`}
                  size="small"
                  variant="text"
                  color="primary"
                  onclick={(event) => {
                    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();

                    // Lined up with the button's far side: its right, or its left right to left.
                    sortMenu = { x: isRtl(event.currentTarget as HTMLElement) ? box.left + 180 : box.right - 180, y: box.bottom + 4 };
                  }}
                />
              </Tip>
            </div>
          {/if}
        </div>

        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <ul
          bind:this={list}
          class="clips-items"
          class:clips-items--movable={movable}
          class:clips-items--dragging={drag !== null}
          aria-label={i18n.t("list.label")}
          use:scrollFade
          onpointerdown={onPointerDown}
          onkeydown={onKeyDown}
        >
          {#each filteredClips as clip (clip.id)}
            <li
              class="clips-item"
              class:clips-item--dragged={drag?.id === clip.id}
              style:transform={drag === null ? undefined : `translateY(${offsetOf(clip)}px)`}
              in:slide
              out:slide
              animate:flip={{ duration: drag === null ? 420 : 0, easing: springOut }}
            >
              <ClipItem
                {clip}
                {onview}
                {oncopy}
                {onreveal}
                {selecting}
                {ontoggle}
                {oncontext}
                selected={selected.has(clip.id)}
                draggable={movable}
                highlighted={clip.id === highlight}
              />
            </li>
          {/each}

          {#if filteredClips.length === 0}
            <li class="clips-item clips-item--none">{i18n.t("list.noMatch")}</li>
          {/if}
        </ul>
      </div>
    {/snippet}
  </Empty>
</div>

{#if sortMenu !== null}
  <Menu
    items={sortItems}
    x={sortMenu.x}
    y={sortMenu.y}
    label={i18n.t("sort.label")}
    onselect={(id) => {
      sortMenu = null;
      onsort?.(id as TSort);
    }}
    onclose={() => (sortMenu = null)}
  />
{/if}

<style lang="scss">
  @use "../../../../style/utils/card" as *;
  @use "../../../../style/utils/scroll-fade" as *;

  .clips {
    $border-color: hsl(var(--color-primary-hsl), var(--l95));

    width: 100%;
    height: 100%;

    // On the same card as the list, so the popup keeps its shape before the first clip.
    &-empty {
      display: flex;
      align-items: center;
      flex-direction: column;
      justify-content: center;

      height: calc(100% - 12px);
      padding: 32px;

      text-align: center;
      @include card;

      &__message {
        margin-top: 20px;
      }

      &__title {
        font-size: 15px;
        color: var(--color-text);
        font-weight: var(--font-weight-bold);
      }

      &__hint {
        margin-top: 4px;

        font-size: 13px;
        color: var(--color-text-muted);
        font-weight: var(--font-weight-regular);
      }

      &__icon {
        width: 100px;

        img {
          width: 100%;
        }
      }
    }

    &-list {
      display: flex;
      flex-direction: column;

      width: 100%;
      height: 100%;
      max-height: calc(100% - 12px);

      overflow: hidden;
      @include card;
    }

    &-search {
      flex-shrink: 0;

      display: flex;
      align-items: center;

      background-color: var(--surface);

      & > :global(.search) {
        flex: 1;
        min-width: 0;
      }
    }

    &-sort {
      flex-shrink: 0;
      margin-inline-end: 8px;
    }

    &-items {
      flex: 1;
      min-height: 0;
      overflow: auto;

      scrollbar-width: thin;
      scrollbar-color: hsl(var(--color-primary-hsl), var(--l80)) transparent;

      @include scroll-fade;

      margin: 0;
      padding: 0;
      list-style-type: none;

      // The rows a drag passes make room with a spring's give; the dragged one follows the pointer as it is.
      &--dragging .clips-item:not(.clips-item--dragged) {
        transition:
          transform 0.32s var(--ease-spring),
          scale 0.4s var(--ease-spring);
      }

      &--dragging {
        cursor: grabbing;
        user-select: none;
      }
    }

    &-item {
      position: relative;
      background-color: var(--surface);

      // Picked up, it springs up a little, and back down once dropped.
      transition: scale 0.4s var(--ease-spring);

      // Dragged, it floats over the others, which make room for it.
      &--dragged {
        z-index: 2;
        scale: 1.02;
        box-shadow: var(--card-shadow), 0 6px 18px 0 var(--shadow-color);
      }

      &--none {
        padding: var(--spacing-padding);

        text-align: center;
        font-size: 12px;
        color: var(--color-primary-text);
      }

      &:not(:last-of-type) {
        border-bottom: 1px solid $border-color;
      }
    }
  }
</style>
