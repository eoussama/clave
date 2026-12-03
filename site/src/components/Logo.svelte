<script lang="ts">
  type TProps = {
    /** Its size, in pixels. */
    size?: number;
  };

  const { size = 36 }: TProps = $props();
</script>

<!-- The extension's own logo (public/images/logo.png), copied to /images by build.ts. -->
<img class="logo" src="/images/logo.png" alt="" width={size} height={size} />

<style>
  .logo {
    flex: none;
  }
</style>
