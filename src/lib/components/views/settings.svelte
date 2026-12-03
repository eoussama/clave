<script lang="ts">
  import type { TStorageStatus } from "../../clips/repository";
  import type { TTheme } from "../../clips/settings";

  import { tryCatch } from "@eoussama/core";
  import { i18n } from "#i18n";

  import { EXPIRY_DAYS } from "../../clips/settings";
  import { isValidPin, PIN_LIMITS } from "../../pin";
  import Button from "../controls/button.svelte";
  import Dropdown from "../controls/dropdown.svelte";
  import Input from "../controls/input.svelte";
  import Icon from "../icons/icon.svelte";
  import Modal from "./modal.svelte";



  type TProps = {
    /** Whether a PIN guards sensitive clips. */
    pinSet: boolean;
    /** Sets or changes the PIN. @returns false when the current PIN is wrong. */
    onsetpin: (pin: string, current: string) => Promise<boolean>;
    /** Removes the PIN. @returns false when the PIN is wrong. */
    onremovepin: (current: string) => Promise<boolean>;
    /** Removes a forgotten PIN along with the sensitive clips it guarded, on every device. */
    onresetpin: () => Promise<void>;
    /** Where the clips stand with sync. */
    status?: TStorageStatus | null;
    /** Exports every clip to a file. */
    onexport?: () => void;
    /** Opens the import page. */
    onimport?: () => void;
    /** The color scheme. */
    theme?: TTheme;
    /** Picks the color scheme. */
    ontheme?: (theme: TTheme) => void;
    /** How long clips are kept, in days (`null`: for good), and sensitive ones (`null`: as long as the others). */
    expireDays?: number | null;
    expireSensitiveDays?: number | null;
    /** Picks how long clips are kept. */
    onexpiry?: (days: number | null, sensitiveDays: number | null) => void;
    onclose?: () => void;
  };

  const { pinSet, onsetpin, onremovepin, onresetpin, status = null, onexport, onimport, theme = "system", ontheme, expireDays = null, expireSensitiveDays = null, onexpiry, onclose }: TProps = $props();

  const DAY_LABELS: Record<number, string> = {
    1: i18n.t("settings.keep1"),
    7: i18n.t("settings.keep7"),
    30: i18n.t("settings.keep30"),
    90: i18n.t("settings.keep90"),
    365: i18n.t("settings.keep365"),
  };

  const KEEP_OPTIONS = [{ value: "", label: i18n.t("settings.keepForever") }, ...EXPIRY_DAYS.map(days => ({ value: String(days), label: DAY_LABELS[days]! }))];
  const KEEP_SENSITIVE_OPTIONS = [{ value: "", label: i18n.t("settings.keepSame") }, ...EXPIRY_DAYS.map(days => ({ value: String(days), label: DAY_LABELS[days]! }))];

  /**
   * Reads a choice of days.
   *
   * @param value The choice.
   * @returns The days, or `null` for none.
   */
  function days(value: string): number | null {
    return value === "" ? null : Number(value);
  }

  const usedPercent = $derived(status === null ? 0 : Math.round(status.usage.ratio * 100));

  const THEME_OPTIONS = [
    { value: "system", label: i18n.t("settings.themeSystem") },
    { value: "light", label: i18n.t("settings.themeLight") },
    { value: "dark", label: i18n.t("settings.themeDark") },
  ];

  let current = $state("");
  let pin = $state("");
  let confirm = $state("");
  let error = $state("");
  let saved = $state("");
  let busy = $state(false);
  let confirmingReset = $state(false);

  /** Empties the fields, after a change. */
  function clear(): void {
    current = "";
    pin = "";
    confirm = "";
  }

  /**
   * Sets or changes the PIN, once the new one is valid and typed twice the same.
   *
   * @returns Once done.
   */
  async function onSave(): Promise<void> {
    saved = "";

    if (!isValidPin(pin)) {
      error = i18n.t("settings.pinLength", [PIN_LIMITS.minLength, PIN_LIMITS.maxLength]);

      return;
    }

    if (pin !== confirm) {
      error = i18n.t("settings.pinMismatch");

      return;
    }

    busy = true;

    // Read before saving: once saved, a PIN is set either way.
    const changing = pinSet;
    const [failure, ok] = await tryCatch(async () => onsetpin(pin, current));

    busy = false;
    error = failure !== null ? i18n.t("common.failed") : ok ? "" : i18n.t("pin.wrong");

    if (ok) {
      saved = i18n.t(changing ? "settings.pinChanged" : "settings.pinSet");
      clear();
    }
  }

  /**
   * Removes the PIN, once the current one is given.
   *
   * @returns Once done.
   */
  async function onRemove(): Promise<void> {
    saved = "";
    busy = true;

    const [failure, ok] = await tryCatch(async () => onremovepin(current));

    busy = false;
    error = failure !== null ? i18n.t("common.failed") : ok ? "" : i18n.t("pin.wrong");

    if (ok) {
      saved = i18n.t("settings.pinRemoved");
      clear();
    }
  }

  /**
   * Resets a forgotten PIN on the second click: the sensitive clips go with it.
   *
   * @returns Once done.
   */
  async function onReset(): Promise<void> {
    if (!confirmingReset) {
      confirmingReset = true;

      return;
    }

    confirmingReset = false;
    busy = true;

    const [failure] = await tryCatch(async () => onresetpin());

    busy = false;
    error = failure === null ? "" : i18n.t("common.failed");

    if (failure === null) {
      saved = i18n.t("settings.pinRemoved");
      clear();
    }
  }
</script>

<Modal title={i18n.t("settings.title")} onclose={() => onclose?.()}>
  <section class="settings__section" aria-labelledby="settings-theme">
    <h3 class="settings__heading" id="settings-theme">{i18n.t("settings.theme")}</h3>

    <div class="settings__row">
      <p class="settings__hint">{i18n.t("settings.themeHint")}</p>
      <Dropdown
        required
        label={i18n.t("settings.theme")}
        options={THEME_OPTIONS}
        value={theme}
        onchange={value => ontheme?.(value as TTheme)}
      />
    </div>
  </section>

  <section class="settings__section" aria-labelledby="settings-clips">
    <h3 class="settings__heading" id="settings-clips">{i18n.t("settings.clips")}</h3>

    <p class="settings__hint">{i18n.t("settings.keepHint")}</p>

    <div class="settings__row">
      <p class="settings__hint">{i18n.t("settings.keep")}</p>
      <Dropdown
        required
        label={i18n.t("settings.keep")}
        options={KEEP_OPTIONS}
        value={expireDays === null ? "" : String(expireDays)}
        onchange={value => onexpiry?.(days(value), expireSensitiveDays)}
      />
    </div>

    <div class="settings__row">
      <p class="settings__hint">{i18n.t("settings.keepSensitive")}</p>
      <Dropdown
        required
        label={i18n.t("settings.keepSensitive")}
        options={KEEP_SENSITIVE_OPTIONS}
        value={expireSensitiveDays === null ? "" : String(expireSensitiveDays)}
        onchange={value => onexpiry?.(expireDays, days(value))}
      />
    </div>
  </section>

  {#if status !== null}
    <section class="settings__section" aria-labelledby="settings-sync">
      <h3 class="settings__heading" id="settings-sync">{i18n.t("settings.sync")}</h3>

      {#if status.mode === "local"}
        <p class="settings__hint">{i18n.t("sync.off")}</p>
      {:else}
        <p class="settings__hint">{i18n.t("settings.syncOn")}</p>

        <div class="settings__usage">
          <p class="settings__usage-head">
            <span>{i18n.t("settings.syncSpace")}</span>
            <span>{i18n.t("settings.syncUsed", [usedPercent])}</span>
          </p>

          <progress max="100" value={usedPercent} aria-label={i18n.t("settings.syncUsage", [usedPercent])}></progress>

          <ul class="settings__stats">
            <li><Icon name="cloudDone" />{i18n.t("settings.syncedCount", [status.synced])}</li>
            <li><Icon name="smartphone" />{i18n.t("settings.deviceCount", [status.deviceOnly])}</li>
          </ul>
        </div>
      {/if}
    </section>
  {/if}

  <section class="settings__section" aria-labelledby="settings-backup">
    <h3 class="settings__heading" id="settings-backup">{i18n.t("settings.backup")}</h3>

    <div class="settings__row">
      <p class="settings__hint">{i18n.t("settings.backupHint")}</p>
      <div class="settings__buttons">
        <Button icon="fileDownload" label={i18n.t("settings.export")} size="small" variant="outline" color="primary" onclick={() => onexport?.()} />
        <Button icon="fileUpload" label={i18n.t("settings.import")} ariaLabel={i18n.t("settings.importLabel")} size="small" variant="outline" color="primary" onclick={() => onimport?.()} />
      </div>
    </div>
  </section>

  <section class="settings__section" aria-labelledby="settings-pin">
    <h3 class="settings__heading" id="settings-pin">{i18n.t("settings.pin")}</h3>
    <p class="settings__hint">{i18n.t(pinSet ? "settings.pinOn" : "settings.pinOff")}</p>

    <div class="settings__fields">
      {#if pinSet}
        <Input name="current-pin" type="password" label={i18n.t("settings.currentPin")} maxlength={PIN_LIMITS.maxLength} disabled={busy} bind:value={current} />
      {/if}

      <Input name="new-pin" type="password" label={i18n.t("settings.newPin")} maxlength={PIN_LIMITS.maxLength} disabled={busy} bind:value={pin} />
      <Input
        name="confirm-pin"
        type="password"
        label={i18n.t("settings.confirmPin")}
        maxlength={PIN_LIMITS.maxLength}
        disabled={busy}
        error={error.length > 0}
        errorMsg={error}
        bind:value={confirm}
      />
    </div>

    {#if saved.length > 0}
      <p class="settings__saved" role="status">{saved}</p>
    {/if}

    <div class="settings__actions">
      {#if pinSet}
        <Button ripple label={i18n.t("settings.removePin")} variant="outline" color="failure" size="small" disabled={busy || current.length === 0} onclick={() => void onRemove()} />
      {/if}

      <Button
        ripple
        icon="lock"
        label={i18n.t(pinSet ? "settings.changePin" : "settings.setPin")}
        variant="fill"
        color="primary"
        size="small"
        loading={busy}
        disabled={pin.length === 0 || confirm.length === 0}
        onclick={() => void onSave()}
      />
    </div>

    {#if pinSet}
      <div class="settings__forgot">
        <Button
          label={i18n.t(confirmingReset ? "settings.resetConfirm" : "settings.forgotPin")}
          variant="text"
          color={confirmingReset ? "failure" : "plain"}
          size="small"
          shine={confirmingReset}
          disabled={busy}
          onclick={() => void onReset()}
        />
      </div>
    {/if}
  </section>

</Modal>

<style lang="scss">
  .settings {
    &__section {
      margin-bottom: 16px;
    }

    &__heading {
      margin-bottom: 2px;

      font-size: 12px;
      text-transform: uppercase;
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
    }

    &__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;

      #{"&"} > p {
        margin: 0;
      }

      #{"&"} > :not(p) {
        flex-shrink: 0;
      }
    }

    &__buttons {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    &__hint {
      margin-bottom: 8px;

      font-size: 12px;
      line-height: 1.45;
      color: var(--color-text);
    }

    // How much of the sync space is in use, and where the clips are: a small panel of its own.
    &__usage {
      display: flex;
      flex-direction: column;
      gap: 8px;

      margin-top: 10px;
      padding: 10px 12px;

      border-radius: var(--radius-m);
      background-color: hsl(var(--color-primary-hsl), var(--l97));

      &-head {
        display: flex;
        justify-content: space-between;

        font-size: 11px;
        color: var(--color-primary-text);

        span:first-child {
          font-weight: var(--font-weight-bold);
          color: var(--color-primary-strong);
        }
      }

      progress {
        width: 100%;
        height: 8px;

        appearance: none;
        border: none;
        border-radius: 4px;
        overflow: hidden;

        background-color: hsl(var(--color-primary-hsl), var(--l90));

        &::-webkit-progress-bar {
          background-color: hsl(var(--color-primary-hsl), var(--l90));
        }

        &::-webkit-progress-value {
          border-radius: 4px;
          background-color: var(--color-primary);
        }

        &::-moz-progress-bar {
          border-radius: 4px;
          background-color: var(--color-primary);
        }
      }
    }

    &__stats {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;

      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: inline-flex;
        align-items: center;
        gap: 5px;

        font-size: 11px;
        color: var(--color-text);

        :global(svg) {
          width: 14px;
          height: 14px;
          color: var(--color-primary-strong);
        }
      }
    }

    &__fields {
      display: flex;
      flex-direction: column;
      gap: 6px;

      :global(.input) {
        display: block;
      }
    }

    &__saved {
      margin-top: 6px;

      font-size: 12px;
      color: var(--color-success-strong);
    }

    &__actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;

      margin-top: 10px;
    }

    &__forgot {
      display: flex;
      justify-content: flex-end;

      margin-top: 4px;
    }
  }
</style>
