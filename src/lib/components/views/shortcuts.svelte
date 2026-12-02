<script lang="ts">
  import { i18n } from "#i18n";

  import { SHORTCUTS } from "../../shortcuts";
  import Modal from "./modal.svelte";



  type TProps = {
    /** The browser shortcut that opens the popup, as set in the browser. */
    openKeys?: ReadonlyArray<string>;
    onclose?: () => void;
  };

  const { openKeys = ["Alt", "Shift", "C"], onclose }: TProps = $props();
</script>

<Modal title={i18n.t("shortcuts.title")} {onclose}>
  <dl class="shortcuts">
    {#each SHORTCUTS as shortcut (shortcut.action)}
      <div class="shortcuts__row">
        <dt class="shortcuts__keys">
          {#each shortcut.keys as key, index (key)}
            {#if index > 0}<span class="shortcuts__plus">+</span>{/if}<kbd>{key}</kbd>
          {/each}
        </dt>
        <dd class="shortcuts__action">{i18n.t(`shortcuts.${shortcut.action}`)}</dd>
      </div>
    {/each}

    {#if openKeys.length > 0}
      <div class="shortcuts__row">
        <dt class="shortcuts__keys">
          {#each openKeys as key, index (key)}
            {#if index > 0}<span class="shortcuts__plus">+</span>{/if}<kbd>{key}</kbd>
          {/each}
        </dt>
        <dd class="shortcuts__action">{i18n.t("shortcuts.open")}</dd>
      </div>
    {/if}
  </dl>
</Modal>

<style lang="scss">
  .shortcuts {
    margin: 0 0 16px 0;

    &__row {
      display: flex;
      align-items: center;
      gap: var(--spacing-padding);

      padding: 4px 0;

      &:not(:last-of-type) {
        border-bottom: 1px solid hsl(var(--color-primary-hsl), 95%);
      }
    }

    &__keys {
      flex-shrink: 0;
      width: 110px;

      kbd {
        top: 0;
      }
    }

    &__plus {
      margin: 0 3px;

      font-size: 10px;
      color: hsl(var(--color-primary-hsl), 70%);
    }

    &__action {
      margin: 0;

      font-size: 12px;
      color: hsl(var(--color-primary-hsl), 40%);
    }
  }
</style>
