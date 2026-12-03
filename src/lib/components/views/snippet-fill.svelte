<script lang="ts">
  import { i18n } from "~/lib/i18n";

  import { fillSnippet, snippetFields } from "../../snippets";
  import Button from "../controls/button.svelte";
  import Input from "../controls/input.svelte";
  import Modal from "./modal.svelte";



  type TProps = {
    /** The snippet: a clip's content, with fields to fill in. */
    text: string;
    /** Called with the snippet filled in, to copy. */
    oncopy: (filled: string) => void;
    onclose?: () => void;
  };

  const { text, oncopy, onclose }: TProps = $props();

  const fields = $derived(snippetFields(text));
  const values = $state<Record<string, string>>({});
  const filled = $derived(fillSnippet(text, values, new Date(), i18n.t("meta.lang")));

  /** Copies the snippet filled in, and closes. */
  function onCopy(): void {
    oncopy(filled);
    onclose?.();
  }
</script>

{#snippet foot()}
  <div class="modal__control">
    <Button ripple type="submit" icon="contentCopy" label={i18n.t("item.copy")} variant="fill" color="primary" onclick={onCopy} />
  </div>
{/snippet}

<Modal title={i18n.t("snippet.title")} {foot} {onclose}>
  <form
    class="fill"
    onsubmit={(event) => {
      event.preventDefault();
      onCopy();
    }}
  >
    {#each fields as field (field)}
      <label class="fill__field">
        <span class="fill__label">{field}</span>
        <Input name={field} label={field} bind:value={() => values[field] ?? "", value => (values[field] = value)} />
      </label>
    {/each}

    <p class="fill__label">{i18n.t("snippet.preview")}</p>
    <p class="fill__preview" aria-live="polite">{filled}</p>
  </form>
</Modal>

<style lang="scss">
  .fill {
    display: flex;
    flex-direction: column;
    gap: 10px;

    padding-bottom: 8px;

    &__field {
      display: flex;
      flex-direction: column;
      gap: 4px;

      :global(.input) {
        display: block;
      }
    }

    &__label {
      font-size: 11px;
      font-weight: var(--font-weight-bold);
      text-transform: uppercase;
      color: var(--color-primary-strong);
    }

    &__preview {
      padding: 8px 10px;

      white-space: pre-wrap;
      overflow-wrap: anywhere;

      font-size: 13px;
      color: var(--color-text);

      border-radius: var(--radius-s);
      background-color: hsl(var(--color-primary-hsl), var(--l97));
    }
  }
</style>
