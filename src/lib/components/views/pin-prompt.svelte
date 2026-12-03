<script lang="ts">
  import { tryCatch } from "@eoussama/core";
  import { i18n } from "~/lib/i18n";

  import { PIN_LIMITS } from "../../pin";
  import Button from "../controls/button.svelte";
  import Input from "../controls/input.svelte";
  import Modal from "./modal.svelte";



  type TProps = {
    /** Checks the PIN. @returns whether it was right. */
    onsubmit: (pin: string) => Promise<boolean>;
    /** Called when the prompt is closed without unlocking. */
    oncancel?: () => void;
  };

  const { onsubmit, oncancel }: TProps = $props();

  let pin = $state("");
  let wrong = $state(false);
  let failed = $state(false);
  let checking = $state(false);

  /**
   * Checks the PIN typed.
   *
   * @returns Once checked.
   */
  async function onUnlock(): Promise<void> {
    if (pin.length === 0 || checking) {
      return;
    }

    checking = true;

    const [error, ok] = await tryCatch(async () => onsubmit(pin));

    checking = false;
    failed = error !== null;
    wrong = !failed && !ok;

    if (wrong) {
      pin = "";
    }
  }
</script>

{#snippet actions()}
  <Button ripple label={i18n.t("common.cancel")} color="plain" onclick={() => oncancel?.()} />
  <Button
    ripple
    icon="lockOpen"
    label={i18n.t("pin.unlock")}
    loading={checking}
    loadingLabel={i18n.t("pin.checking")}
    variant="fill"
    color="primary"
    disabled={pin.length === 0}
    onclick={() => void onUnlock()}
  />
{/snippet}

<Modal title={i18n.t("pin.title")} foot={actions} onclose={() => oncancel?.()}>
  <p class="prompt__hint">{i18n.t("pin.hint")}</p>

  <div class="prompt__input">
    <Input
      name="pin"
      type="password"
      label={i18n.t("pin.label")}
      maxlength={PIN_LIMITS.maxLength}
      error={wrong || failed}
      errorMsg={i18n.t(failed ? "common.failed" : "pin.wrong")}
      disabled={checking}
      onkeyup={key => key === "enter" && void onUnlock()}
      bind:value={pin}
    />
  </div>
</Modal>

<style lang="scss">
  .prompt {
    &__hint {
      margin-bottom: 12px;

      font-size: 12px;
      color: var(--color-text);
    }

    &__input {
      :global(.input) {
        display: block;
      }
    }
  }
</style>
