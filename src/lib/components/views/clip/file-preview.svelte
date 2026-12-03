<script lang="ts">
  import type { TClipFile } from "../../../clips/model";

  import { onMount } from "svelte";
  import { i18n } from "~/lib/i18n";

  import { formatSize } from "../../../bytes";
  import Icon from "../../icons/icon.svelte";



  type TProps = {
    /** The file. */
    file: TClipFile;
    /** Reads its bytes, to show an image whole; until then, or without it, its small picture shows. */
    load?: () => Promise<Blob | null>;
  };

  const { file, load }: TProps = $props();

  const isImage = $derived(file.type.startsWith("image/"));
  // What kind of file: the end of its type ("PNG"), else of its name.
  const kind = $derived((file.type.split("/")[1] ?? file.name.split(".").at(-1) ?? "").toUpperCase());
  const details = $derived([
    kind,
    formatSize(file.size, i18n.t("meta.lang")),
    ...(file.width === null || file.height === null ? [] : [`${file.width} × ${file.height}`]),
  ].filter(part => part.length > 0).join(" · "));

  let url = $state<string | null>(null);

  // The image whole, from its bytes on the device; its URL goes when the preview does.
  onMount(() => {
    let made: string | null = null;
    let gone = false;

    if (isImage) {
      void load?.().then((blob) => {
        if (blob !== null && !gone) {
          made = URL.createObjectURL(blob);
          url = made;
        }
      });
    }

    return () => {
      gone = true;

      if (made !== null) {
        URL.revokeObjectURL(made);
      }
    };
  });
</script>

<figure class="file">
  {#if isImage && (url ?? file.thumb) !== null}
    <div class="file__image">
      <img src={url ?? file.thumb} alt={file.name} />
    </div>
  {:else}
    <div class="file__card" aria-hidden="true">
      <Icon name={isImage ? "image" : "insertDriveFile"} />
    </div>
  {/if}

  <figcaption class="file__caption">
    <span class="file__name" dir="auto">{file.name}</span>
    <span class="file__details">{details}</span>
  </figcaption>
</figure>

<style lang="scss">
  .file {
    display: flex;
    flex-direction: column;
    gap: 8px;

    margin: 0;

    &__image,
    &__card {
      display: flex;
      align-items: center;
      justify-content: center;

      border-radius: var(--radius-m);
      border: 1px solid hsl(var(--color-primary-hsl), var(--l93));
    }

    // A checkerboard behind, so a transparent picture reads as one.
    &__image {
      overflow: hidden;

      max-height: 220px;

      background-color: hsl(var(--color-primary-hsl), var(--l97));
      background-image: conic-gradient(hsl(var(--color-primary-hsl), var(--l93)) 25%, transparent 0 50%, hsl(var(--color-primary-hsl), var(--l93)) 0 75%, transparent 0);
      background-size: 16px 16px;

      img {
        display: block;
        max-width: 100%;
        max-height: 220px;
        object-fit: contain;
      }
    }

    &__card {
      height: 96px;

      color: var(--color-primary-strong);
      background-color: hsl(var(--color-primary-hsl), var(--l97));

      :global(svg) {
        width: 40px;
        height: 40px;
      }
    }

    &__caption {
      display: flex;
      flex-direction: column;
      gap: 2px;

      font-size: 12px;
    }

    &__name {
      overflow-wrap: anywhere;

      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
    }

    &__details {
      color: var(--color-text);
    }
  }
</style>
