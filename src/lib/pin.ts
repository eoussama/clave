import type { TPinHash } from "./clips/settings";



/** PBKDF2 rounds for a new PIN: slow enough to make guessing costly, quick enough to unlock in a moment. */
export const PIN_ITERATIONS = 310_000;

export const PIN_LIMITS = Object.freeze({
  minLength: 4,
  maxLength: 32,
});

const SALT_BYTES = 16;
const HASH_BITS = 256;

/**
 * Encodes bytes as base64.
 *
 * @param bytes The bytes.
 * @returns The base64 text.
 */
function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Decodes base64 into bytes.
 *
 * @param text The base64 text.
 * @returns The bytes.
 */
function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), char => char.charCodeAt(0));
}

/**
 * Derives the hash of a PIN.
 *
 * @param pin The PIN.
 * @param salt The salt.
 * @param iterations PBKDF2 rounds.
 * @returns The hash bytes.
 */
async function derive(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, HASH_BITS);

  return new Uint8Array(bits);
}

/**
 * Tells whether a PIN has an acceptable length.
 *
 * @param pin The PIN.
 * @returns Whether it can be used.
 */
export function isValidPin(pin: string): boolean {
  return pin.length >= PIN_LIMITS.minLength && pin.length <= PIN_LIMITS.maxLength;
}

/**
 * Hashes a new PIN with a fresh random salt.
 *
 * @param pin The PIN.
 * @param iterations PBKDF2 rounds; lower only in tests.
 * @returns What to store.
 */
export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<TPinHash> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));

  return { salt: toBase64(salt), hash: toBase64(await derive(pin, salt, iterations)), iterations };
}

/**
 * Checks a PIN against the stored hash, without leaking how much of it matched through timing.
 *
 * @param pin The PIN typed.
 * @param stored The stored hash.
 * @returns Whether the PIN is right.
 */
export async function verifyPin(pin: string, stored: TPinHash): Promise<boolean> {
  const expected = fromBase64(stored.hash);
  const actual = await derive(pin, fromBase64(stored.salt), stored.iterations);
  let difference = expected.length ^ actual.length;

  for (let i = 0; i < expected.length; i++) {
    difference |= expected[i]! ^ (actual[i] ?? 0);
  }

  return difference === 0;
}
