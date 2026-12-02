<script lang="ts">
  import type { Snippet } from "svelte";

  import { i18n } from "#i18n";



  type TProps = {
    /** Controls on the right of the bar. */
    controls?: Snippet;
  };

  const { controls }: TProps = $props();
</script>

<header class="head">
  <div class="left">
    <div class="brand">
      <div class="brand__logo">
        <img src="/images/logo.png" alt={i18n.t("common.logo")} />
      </div>

      <div class="brand__info">
        <h1 class="brand__name">{i18n.t("extName")}</h1>
        <div class="brand__tagline">{i18n.t("extDescription")}</div>
      </div>
    </div>
  </div>

  {#if controls !== undefined}
    <div class="right">
      {@render controls()}
    </div>
  {/if}
</header>

<style lang="scss">
  .head {
    width: 100%;
    padding: 6px var(--spacing-padding);

    display: flex;
    flex-direction: row;
    align-items: center;

    background-color: hsl(var(--color-primary-hsl), 95%);

    .right {
      display: flex;
      align-items: center;
      gap: 4px;

      margin-left: auto;
    }

    .brand {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;

      &__logo {
        display: flex;

        width: 30px;
        margin-right: 6px;

        img {
          width: 100%;
        }
      }

      &__info {
        position: relative;
        top: 1px;

        line-height: 1.2;
      }

      &__name {
        margin: 0;
        line-height: inherit;

        color: var(--color-text);

        font-size: 12px;
        text-transform: uppercase;
        font-weight: var(--font-weight-bold);
      }

      &__tagline {
        font-size: 12px;
        font-weight: var(--font-weight-light);

        color: hsl(var(--color-text-hsl), 70%);
      }
    }
  }
</style>
