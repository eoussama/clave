<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import { drawQr } from "../../qr";
  import Modal from "./modal.svelte";



  type TProps = {
    /** What the code holds: the clip's content. */
    text: string;
    /** The clip's title, if it has one. */
    title?: string;
    onclose?: () => void;
  };

  const { text, title = "", onclose }: TProps = $props();

  const drawing = $derived(drawQr(text));
</script>

<Modal title={i18n.t("qr.title")} {onclose}>
  <div class="qr">
    {#if drawing === null}
      <p class="qr__problem" role="alert">{i18n.t("qr.tooLong")}</p>
    {:else}
      <svg class="qr__code" viewBox="0 0 {drawing.size} {drawing.size}" role="img" aria-label={i18n.t("qr.label", [title.length > 0 ? title : text.slice(0, 40)])} shape-rendering="crispEdges">
        <rect width={drawing.size} height={drawing.size} class="qr__light" />
        <path d={drawing.path} class="qr__dark" />
      </svg>

      <p class="qr__hint">{i18n.t("qr.hint")}</p>
    {/if}
  </div>
</Modal>

<style lang="scss">
  .qr {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;

    padding-bottom: 16px;

    &__code {
      width: 220px;
      height: 220px;

      border-radius: var(--radius-m);
    }

    // A reader wants dark on light, in either scheme.
    &__light {
      fill: #ffffff;
    }

    &__dark {
      fill: #2d3250;
    }

    &__hint,
    &__problem {
      max-width: 260px;

      text-align: center;
      font-size: 12px;
      color: var(--color-text);
    }

    &__problem {
      color: var(--color-failure-strong);
    }
  }
</style>
