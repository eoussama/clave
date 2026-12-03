<script lang="ts">
  import type { TStorageStatus } from "../../clips/repository";
  import type { TTheme } from "../../clips/settings";
  import type { TLocale } from "../../locale";

  import { tryCatch } from "@eoussama/core";
  import { i18n } from "~/lib/i18n";

  import { EXPIRY_DAYS } from "../../clips/settings";
  import { LOCALES } from "../../locale";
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
    /** The language picked, or `null` to follow the browser's. */
    language?: TLocale | null;
    /** The browser's language, marked among the choices; Clave shows in it when none is picked. */
    browserLanguage?: TLocale;
    /** Picks the language; `null` follows the browser's. */
    onlanguage?: (language: TLocale | null) => void;
    /** The extension version, from the manifest, for the about section. */
    version?: string | null;
    onclose?: () => void;
  };

  const { pinSet, onsetpin, onremovepin, onresetpin, status = null, onexport, onimport, theme = "system", ontheme, expireDays = null, expireSensitiveDays = null, onexpiry, language = null, browserLanguage = "en", onlanguage, version = null, onclose }: TProps = $props();

  // Each language in its own words; the browser's is marked, and picking it follows the browser again.
  const LANGUAGE_OPTIONS = $derived(LOCALES.map(locale => ({
    value: locale.id,
    label: locale.id === browserLanguage ? i18n.t("settings.languageBrowser", [locale.name]) : locale.name,
  })));

  const REPO = "https://github.com/eoussama/clave";
  const SITE = "https://clave.ouss.es";
  // The short link leads to PayPal, as the repository's funding link does.
  const TIP = "https://to.ouss.es/tip";
  const AUTHOR = "https://ouss.es";
  const NEW_TAB = i18n.t("about.newTab");

  // Where to learn more, each in a new tab; the release notes once there's a version to point at.
  const ABOUT_LINKS = $derived([
    { label: i18n.t("about.site"), href: SITE },
    ...(version === null ? [] : [{ label: i18n.t("about.releaseNotes"), href: `${REPO}/releases/tag/v${version}` }]),
    { label: i18n.t("about.source"), href: REPO },
    { label: i18n.t("about.issues"), href: `${REPO}/issues` },
    { label: i18n.t("about.privacy"), href: `${SITE}/privacy/` },
  ]);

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

  <section class="settings__section" aria-labelledby="settings-language">
    <h3 class="settings__heading" id="settings-language">{i18n.t("settings.language")}</h3>

    <div class="settings__row">
      <p class="settings__hint">{i18n.t("settings.languageHint")}</p>
      <Dropdown
        required
        label={i18n.t("settings.language")}
        options={LANGUAGE_OPTIONS}
        value={language ?? browserLanguage}
        onchange={value => onlanguage?.(value === browserLanguage ? null : value as TLocale)}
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

  <section class="settings__section settings__about" aria-labelledby="settings-about">
    <h3 class="settings__heading" id="settings-about">{i18n.t("about.title")}</h3>

    <div class="settings__card">
      <div class="settings__brand">
        <img src="/images/logo.png" alt="" width="34" height="34" />
        <div>
          <p class="settings__name">
            {i18n.t("extName")}
            {#if version !== null}
              <span class="settings__version">{i18n.t("about.version", [version])}</span>
            {/if}
          </p>
          <p class="settings__tagline">{i18n.t("extDescription")}</p>
        </div>
      </div>

      <div class="settings__tip">
        <p class="settings__hint">{i18n.t("about.tipHint")}</p>
        <Button href={TIP} icon="favorite" label={i18n.t("about.tip")} ariaLabel={`${i18n.t("about.tip")} ${NEW_TAB}`} size="small" variant="fill" color="primary" />
      </div>
    </div>

    <ul class="settings__links">
      {#each ABOUT_LINKS as link (link.href)}
        <li>
          <a href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label}<Icon name="openInNew" /><span class="sr-only"> {NEW_TAB}</span>
          </a>
        </li>
      {/each}
    </ul>

    <p class="settings__credit">
      {i18n.t("about.madeBy")}
      <a href={AUTHOR} target="_blank" rel="noopener noreferrer">Oussama Essamadi<Icon name="openInNew" /><span class="sr-only"> {NEW_TAB}</span></a>
      ·
      <a href="{REPO}/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">{i18n.t("about.license")}<Icon name="openInNew" /><span class="sr-only"> {NEW_TAB}</span></a>
    </p>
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

      // Rows one under the other keep apart.
      & + & {
        margin-top: 6px;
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

    // The last section: Clave itself, a tip, and where to learn more.
    &__about {
      margin-bottom: 4px;
    }

    // Like the sync usage panel: a tinted card of its own.
    &__card {
      display: flex;
      flex-direction: column;
      gap: 10px;

      margin-top: 6px;
      padding: 12px;

      border-radius: var(--radius-m);
      background-color: hsl(var(--color-primary-hsl), var(--l97));
    }

    &__brand {
      display: flex;
      align-items: center;
      gap: 10px;

      img {
        flex-shrink: 0;
      }

      p {
        margin: 0;
      }
    }

    &__name {
      font-size: 14px;
      line-height: 1.3;
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
    }

    &__version {
      margin-inline-start: 4px;

      font-size: 11px;
      font-weight: var(--font-weight-regular);
      color: var(--color-primary-text);
    }

    &__tagline {
      font-size: 12px;
      line-height: 1.4;
      color: var(--color-text);
    }

    // The note, then the tip button under it, at its end.
    &__tip {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;

      padding-top: 10px;
      border-top: 1px solid hsl(var(--color-primary-hsl), var(--l90));

      p {
        align-self: stretch;
        margin: 0;
      }
    }

    &__links {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 14px;

      margin: 10px 0 0;
      padding: 0;
      list-style: none;
    }

    &__links a,
    &__credit a {
      border-radius: 2px;

      color: var(--color-primary-strong);
      text-decoration: underline;
      text-decoration-color: hsl(var(--color-primary-hsl), var(--l80));
      text-underline-offset: 2px;

      &:hover {
        text-decoration-color: currentColor;
      }
    }

    // Each with the icon of a link that opens a tab, at the size of its text.
    &__links a,
    &__credit a {
      display: inline-flex;
      align-items: center;
      gap: 3px;

      :global(svg) {
        width: 1em;
        height: 1em;
      }
    }

    &__links a {
      font-size: 12px;
    }

    &__credit {
      margin-top: 8px;

      font-size: 11px;
      color: var(--color-text);
    }
  }
</style>
