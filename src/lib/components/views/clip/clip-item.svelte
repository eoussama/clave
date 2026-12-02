<script lang="ts">
  import type { TClip } from "../../../clips/model";
  import type { TFlip } from "../../flip";

  import { fly } from "svelte/transition";
  import { i18n } from "#i18n";

  import { ripple } from "../../../actions/ripple";
  import Button from "../../controls/button.svelte";
  import { NO_FLIP } from "../../flip";
  import Tip from "../../layout/tip.svelte";



  type TProps = {
    /** The clip to show. */
    clip: TClip;
    /** Called when the clip is opened. */
    onview?: (clip: TClip) => void;
    /** Called when the clip's content should be copied. */
    oncopy?: (clip: TClip) => void;
    /** The outgoing half of the crossfade that morphs the row into the clip's detail. */
    send?: TFlip;
    /** The incoming half of the crossfade that morphs the clip's detail back into the row. */
    receive?: TFlip;
    /** Brings the row into view and flashes it, for a clip just saved. */
    highlighted?: boolean;
  };

  const { clip, onview, oncopy, send = NO_FLIP, receive = NO_FLIP, highlighted = false }: TProps = $props();

  let visible = $state(false);
  let copied = $state(false);
  let element = $state<HTMLElement>();

  $effect(() => {
    if (highlighted) {
      element?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });

  // Sensitive content shows as dots, at most 30.
  const content = $derived(clip.sensitive && !visible ? "•".repeat(Math.min(clip.content.length, 30)) : clip.content);

  /**
   * Asks for the password before sensitive content is shown or copied.
   *
   * @returns Whether the content may be used.
   */
  function canReveal(): boolean {
    if (!visible && clip.sensitive) {
      // eslint-disable-next-line no-alert -- a stopgap until clips get a real PIN.
      return prompt("Password") === "123";
    }

    return true;
  }

  /** Copies the content, then shows a check for a second. */
  function onCopy(): void {
    if (!canReveal()) {
      return;
    }

    copied = true;
    oncopy?.(clip);

    setTimeout(() => (copied = false), 1_000);
  }

  /** Shows or hides sensitive content. */
  function onVisibilityToggle(): void {
    if (canReveal()) {
      visible = !visible;
    }
  }
</script>

<div
  bind:this={element}
  class="clip"
  class:clip--sensitive={clip.sensitive}
  class:clip--highlighted={highlighted}
  out:send|global={{ key: clip.id, duration: 400 }}
  in:receive|global={{ key: clip.id, duration: 400 }}
>
  <button
    type="button"
    class="clip__box"
    onclick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onview?.(clip);
    }}
  >
    <div class="clip__ripple" use:ripple={{ color: "rgba(var(--color-primary-rgb), 0.1)" }}>
      <div class="clip__controls clip__controls--left"></div>

      <div class="clip__info">
        <h4 class="clip__title">{clip.title}</h4>
        <p class="clip__content" class:clip__content--hidden={!visible}>{content}</p>
      </div>

      <div class="clip__controls clip__controls--right">
        {#if clip.sensitive}
          <Tip message={i18n.t("item.visibility")} position="left">
            <div class="clip__control clip_control--visibility">
              <span class="clip__control-element">
                <Button
                  ripple
                  size="small"
                  variant="text"
                  color="primary"
                  icon={visible ? "visibilityOff" : "visibility"}
                  ariaLabel={i18n.t("item.visibility")}
                  onclick={onVisibilityToggle}
                />
              </span>
            </div>
          </Tip>
        {/if}

        <Tip message={i18n.t("item.copy")} position="left">
          <div class="clip__control clip__control--copy">
            {#if copied}
              <span class="clip__control-element" in:fly={{ y: 15, duration: 200 }} out:fly={{ y: -15, duration: 200 }}>
                <Button ripple icon="check" ariaLabel={i18n.t("item.copied")} size="small" variant="text" color="primary" onclick={onCopy} />
              </span>
            {:else}
              <span class="clip__control-element" in:fly={{ y: 15, duration: 200 }} out:fly={{ y: -15, duration: 200 }}>
                <Button ripple icon="contentCopy" ariaLabel={i18n.t("item.copy")} size="small" variant="text" color="primary" onclick={onCopy} />
              </span>
            {/if}
          </div>
        </Tip>
      </div>
    </div>
  </button>
</div>

<style lang="scss">
  .clip {
    $root: &;

    &--highlighted #{$root}__box {
      animation: clip-highlight 1.6s ease-out;
    }

    @keyframes clip-highlight {
      from,
      30% {
        background-color: hsl(var(--color-primary-hsl), 92%);
      }
    }

    &__box {
      all: unset;

      display: block;
      cursor: pointer;

      width: 100%;
      height: 100%;

      box-sizing: border-box;
      background-color: #ffffff;

      transition-duration: 0.2s;
      transition-property: background-color;

      #{$root}__ripple {
        width: 100%;
        height: 100%;

        display: flex;
        position: relative;

        padding: 2px var(--spacing-padding);
      }

      #{$root}__info {
        flex: 1;
        max-width: 250px;

        color: hsl(var(--color-primary-hsl), 40%);

        #{$root}__title {
          padding: 0;

          text-transform: capitalize;

          font-size: 12px;
          font-weight: var(--font-weight-bold);
          font-family: var(--font-family-primary);
        }

        #{$root}__content {
          padding: 0;

          width: 100%;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;

          font-size: 14px;
          font-weight: var(--font-weight-light);
          font-family: var(--font-family-primary);
        }
      }

      #{$root}__controls {
        display: flex;
        align-items: center;
        justify-content: center;

        transition-duration: 0.2s;
        transition-property: opacity;

        #{$root}__control {
          all: unset;
          position: relative;

          width: 24px;
          height: 24px;

          display: flex;
          align-items: center;
          justify-content: center;

          &-element {
            display: flex;
            position: absolute;
          }
        }

        &--right {
          margin-left: auto;

          :global(.tip) {
            margin-left: var(--spacing-padding);
          }

          #{$root}__control {
            opacity: 0;

            transition-duration: 0.2s;
            transition-property: opacity;
          }
        }
      }

      &:hover {
        background-color: hsl(var(--color-primary-hsl), 97%);

        #{$root}__controls {
          opacity: 1;

          &--right {
            #{$root}__control {
              opacity: 1;
            }
          }
        }
      }
    }
  }
</style>
