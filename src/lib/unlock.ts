/** Where the unlock is kept: `storage.session`, shared by the popup's openings and cleared when the browser closes. */
export type TSessionArea = {
  get: (key: string) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

/** How long sensitive clips stay unlocked once the PIN is entered. */
export const UNLOCK_MS = 15 * 60 * 1000;

const UNLOCK_KEY = "unlockedUntil";
// The vault's private key while unlocked: in the session area, which lives in the browser's memory only.
const VAULT_KEY = "vaultKey";

/**
 * Tells how much longer sensitive clips stay unlocked.
 *
 * @param area The session area.
 * @param now The current time.
 * @returns The milliseconds left, or 0 when they are locked.
 */
export async function unlockedFor(area: TSessionArea, now: number): Promise<number> {
  const until = (await area.get(UNLOCK_KEY))[UNLOCK_KEY];

  return typeof until === "number" && until > now ? until - now : 0;
}

/**
 * Tells whether sensitive clips are unlocked right now.
 *
 * @param area The session area.
 * @param now The current time.
 * @returns Whether they are unlocked.
 */
export async function isUnlocked(area: TSessionArea, now: number): Promise<boolean> {
  return (await unlockedFor(area, now)) > 0;
}

/**
 * Unlocks sensitive clips for a while.
 *
 * @param area The session area.
 * @param now The current time.
 * @param vaultKey The vault's private key, opened by the PIN, if there's a vault.
 * @returns Once saved.
 */
export async function unlock(area: TSessionArea, now: number, vaultKey: string | null = null): Promise<void> {
  await area.set({ [UNLOCK_KEY]: now + UNLOCK_MS, ...(vaultKey === null ? {} : { [VAULT_KEY]: vaultKey }) });
}

/**
 * The vault's private key kept while unlocked.
 *
 * @param area The session area.
 * @returns The key, or `null`.
 */
export async function unlockedKey(area: TSessionArea): Promise<string | null> {
  const key = (await area.get(VAULT_KEY))[VAULT_KEY];

  return typeof key === "string" ? key : null;
}

/**
 * Locks sensitive clips again, forgetting the vault's key.
 *
 * @param area The session area.
 * @returns Once saved.
 */
export async function lock(area: TSessionArea): Promise<void> {
  await area.remove(UNLOCK_KEY);
  await area.remove(VAULT_KEY);
}
