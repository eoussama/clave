<script lang="ts">
  import { i18n } from "~/lib/i18n";



  type TProps = {
    /** The extension version, from the manifest. */
    version: string;
  };

  const { version }: TProps = $props();
</script>

<footer class="foot">
  <p class="foot__content">
    <a
      target="_blank"
      class="foot__link"
      rel="noopener noreferrer"
      href="https://github.com/eoussama/clave"
    >
      <span>{i18n.t("extName")}</span> • <span>{i18n.t("foot.version", [version])}</span>
    </a>
  </p>
</footer>

<style lang="scss">
  .foot {
    position: absolute;
    bottom: 0;
    left: 0;

    width: 100%;

    cursor: pointer;
    user-select: none;

    font-size: 11px;
    text-align: center;

    // A faint tint of the accent sets it apart from the clips, on either scheme.
    background-color: rgba(var(--color-primary-rgb), 0.06);

    transition-duration: 0.2s;
    transition-property: background-color;

    &__link {
      width: 100%;
      display: inline-block;

      text-decoration: none;
      color: var(--color-primary-text);
    }

    &:hover {
      background-color: rgba(var(--color-primary-rgb), 0.12);
    }
  }
</style>
