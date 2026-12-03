<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import Button from "../controls/button.svelte";
  import { fly } from "../transitions";



  type TProps = {
    /** What happened. */
    message: string;
    /** The action offered, such as Undo. */
    action?: string;
    onaction?: () => void;
    /** Called once it's done showing, or dismissed. */
    ondismiss: () => void;
    /** How long it shows, in milliseconds. */
    duration?: number;
  };

  const { message, action, onaction, ondismiss, duration = 6_000 }: TProps = $props();

  // Paused while the pointer is over it, so the action can still be reached.
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Starts counting down to its end. */
  function start(): void {
    clearTimeout(timer);
    timer = setTimeout(ondismiss, duration);
  }

  $effect(() => {
    start();

    return () => clearTimeout(timer);
  });
</script>

<div
  class="toast"
  role="status"
  onpointerenter={() => clearTimeout(timer)}
  onpointerleave={start}
  in:fly={{ y: 12, duration: 200 }}
  out:fly={{ y: 12, duration: 150 }}
>
  <span class="toast__message">{message}</span>

  {#if action !== undefined}
    <Button ripple size="small" variant="text" color="primary" icon="undo" label={action} onclick={() => onaction?.()} />
  {/if}

  <Button ripple size="small" variant="text" color="plain" icon="close" ariaLabel={i18n.t("common.close")} onclick={ondismiss} />
</div>

<style lang="scss">
  .toast {
    z-index: 25;
    position: absolute;
    left: 50%;
    bottom: 28px;
    translate: -50% 0;

    display: flex;
    align-items: center;
    gap: 4px;

    max-width: calc(100% - 32px);
    padding-block: 6px;
    padding-inline: 14px 6px;

    border-radius: var(--radius-m);
    border: 1px solid var(--card-border);
    background-color: var(--surface);
    box-shadow: var(--card-shadow), 0 8px 24px 0 var(--shadow-color);

    &__message {
      flex: 1;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;

      font-size: 13px;
      color: var(--color-text);
    }
  }
</style>
