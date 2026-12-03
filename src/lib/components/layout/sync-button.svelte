<script lang="ts">
  import type { TStorageStatus } from "../../clips/repository";
  import type { TIconName } from "../icons/icons";

  import { i18n } from "~/lib/i18n";

  import Button from "../controls/button.svelte";
  import Tip from "./tip.svelte";



  type TProps = {
    /** Where the clips stand with sync. */
    status: Pick<TStorageStatus, "mode" | "pending">;
    /** A sync is under way. */
    syncing?: boolean;
    /** Syncs now. */
    onsync?: () => void;
  };

  const { status, syncing = false, onsync }: TProps = $props();

  const icon = $derived<TIconName>(status.mode === "local" ? "cloudOff" : status.pending > 0 ? "sync" : "cloudDone");

  const message = $derived(status.mode === "local"
    ? i18n.t("sync.off")
    : status.pending > 0
    ? i18n.t("sync.pending", status.pending)
    : i18n.t("sync.done"));
</script>

<Tip message={`${message} ${i18n.t("sync.now")}`} position="left">
  <Button
    {icon}
    ariaLabel={`${i18n.t("sync.button")}: ${message}`}
    size="small"
    variant="fill"
    color={status.mode === "local" ? "plain" : "primary"}
    loading={syncing}
    onclick={() => onsync?.()}
  />
</Tip>
