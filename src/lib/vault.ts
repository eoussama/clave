import { isObject } from "@eoussama/core";



/**
 * What keeps sensitive clips sealed, synced with the settings. Clips are sealed
 * with the public key, which anything can use (the background too, with no PIN);
 * only the private key opens them, and it is stored sealed itself, with a key
 * drawn from the PIN. A new PIN seals the private key again; clips stay as they are.
 */
export type TVault = {
  /** ECDH P-256 public key, raw, base64. */
  publicKey: string;
  /** The private key (PKCS #8), sealed with AES-GCM under a key drawn from the PIN: IV then ciphertext, base64. */
  privateKey: string;
  /** PBKDF2 salt for the PIN's key, base64. */
  salt: string;
  /** PBKDF2 rounds. */
  iterations: number;
};

const CURVE = { name: "ECDH", namedCurve: "P-256" } as const;
const SALT_BYTES = 16;
const IV_BYTES = 12;
// An uncompressed P-256 point: 0x04, then x and y.
const POINT_BYTES = 65;

/**
 * Encodes bytes as base64.
 *
 * @param bytes The bytes.
 * @returns The base64 text.
 */
function toBase64(bytes: Uint8Array): string {
  let text = "";

  // A character at a time: spreading a large array into one call overflows the stack.
  for (const byte of bytes) {
    text += String.fromCharCode(byte);
  }

  return btoa(text);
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
 * Joins byte arrays into one.
 *
 * @param parts The arrays.
 * @returns The bytes.
 */
function join(...parts: Array<Uint8Array>): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }

  return bytes;
}

/**
 * Draws the key that seals the private key from the PIN.
 *
 * @param pin The PIN.
 * @param salt The salt.
 * @param iterations PBKDF2 rounds.
 * @returns The AES-GCM key.
 */
async function pinKey(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);

  // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/**
 * Seals the private key under a PIN.
 *
 * @param pkcs8 The private key.
 * @param publicKey The public key that goes with it, base64.
 * @param pin The PIN.
 * @param iterations PBKDF2 rounds.
 * @returns The vault.
 */
async function lockUp(pkcs8: Uint8Array<ArrayBuffer>, publicKey: string, pin: string, iterations: number): Promise<TVault> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await pinKey(pin, salt, iterations), pkcs8);

  return { publicKey, privateKey: toBase64(join(iv, new Uint8Array(sealed))), salt: toBase64(salt), iterations };
}

/**
 * Checks that a stored value is a vault.
 *
 * @param value A stored value.
 * @returns Whether it is.
 */
export function isVault(value: unknown): value is TVault {
  return isObject(value)
    && typeof value.publicKey === "string"
    && typeof value.privateKey === "string"
    && typeof value.salt === "string"
    && Number.isSafeInteger(value.iterations)
    && (value.iterations as number) > 0;
}

/**
 * Makes a new vault, for a PIN just set.
 *
 * @param pin The PIN.
 * @param iterations PBKDF2 rounds.
 * @returns The vault.
 */
export async function createVault(pin: string, iterations: number): Promise<TVault> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ["deriveKey"]);
  const publicKey = toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));

  return lockUp(pkcs8, publicKey, pin, iterations);
}

/**
 * Opens a vault with its PIN.
 *
 * @param vault The vault.
 * @param pin The PIN.
 * @returns The private key, raw (base64, to keep while unlocked), or `null` when the PIN is wrong.
 */
export async function openVault(vault: TVault, pin: string): Promise<string | null> {
  const sealed = fromBase64(vault.privateKey);

  try {
    const pkcs8 = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(0, IV_BYTES) }, await pinKey(pin, fromBase64(vault.salt), vault.iterations), sealed.slice(IV_BYTES));

    return toBase64(new Uint8Array(pkcs8));
  }
  catch {
    return null;
  }
}

/**
 * Seals a vault's private key under another PIN: the clips stay as they are.
 *
 * @param vault The vault.
 * @param privateKey The private key, raw, from {@link openVault}.
 * @param pin The new PIN.
 * @param iterations PBKDF2 rounds.
 * @returns The vault, under the new PIN.
 */
export async function rekeyVault(vault: TVault, privateKey: string, pin: string, iterations: number): Promise<TVault> {
  return lockUp(fromBase64(privateKey), vault.publicKey, pin, iterations);
}

/**
 * Seals a clip's content, with nothing but the vault's public key.
 *
 * @param text The content.
 * @param publicKey The vault's public key.
 * @returns The sealed content: a one-time public key, an IV, then the ciphertext, base64.
 */
export async function sealText(text: string, publicKey: string): Promise<string> {
  // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
  const recipient = await crypto.subtle.importKey("raw", fromBase64(publicKey), CURVE, false, []);
  // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
  const once = await crypto.subtle.generateKey(CURVE, true, ["deriveKey"]);
  // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
  const key = await crypto.subtle.deriveKey({ name: "ECDH", public: recipient }, once.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));

  return toBase64(join(new Uint8Array(await crypto.subtle.exportKey("raw", once.publicKey)), iv, new Uint8Array(sealed)));
}

/**
 * Opens a sealed clip's content with the vault's private key.
 *
 * @param sealed The sealed content.
 * @param privateKey The private key, raw, from {@link openVault}.
 * @returns The content, or `null` when it can't be opened (another vault's, or damaged).
 */
export async function openText(sealed: string, privateKey: string): Promise<string | null> {
  try {
    const bytes = fromBase64(sealed);
    // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
    const own = await crypto.subtle.importKey("pkcs8", fromBase64(privateKey), CURVE, false, ["deriveKey"]);
    // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
    const sender = await crypto.subtle.importKey("raw", bytes.slice(0, POINT_BYTES), CURVE, false, []);
    // Stryker disable next-line BooleanLiteral: whether a key can be exported changes nothing here; only the pair made on purpose is, and a public key always can be.
    const key = await crypto.subtle.deriveKey({ name: "ECDH", public: sender }, own, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(POINT_BYTES, POINT_BYTES + IV_BYTES) }, key, bytes.slice(POINT_BYTES + IV_BYTES));

    return new TextDecoder().decode(text);
  }
  catch {
    return null;
  }
}
