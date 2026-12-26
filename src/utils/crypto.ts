export type SearchMode = 'empty' | 'num2text' | 'text2num' | 'cipher';

export const CIPHER_PREFIX = 'KVX1.';
const PBKDF2_ITERATIONS = 250_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

const PURE_KEYPAD_INPUT_REGEX = /^[0-9\s.,\-_|/]+$/;

/**
 * Automatically detects whether the user pasted an encrypted KVX1 cipher,
 * entered Nokia keypad numbers, or typed normal text.
 */
export function detectSearchMode(rawInput: string): SearchMode {
  const trimmed = rawInput.trim();
  if (!trimmed) return 'empty';
  if (trimmed.startsWith(CIPHER_PREFIX)) return 'cipher';
  if (PURE_KEYPAD_INPUT_REGEX.test(trimmed) && /[0-9]/.test(trimmed)) {
    return 'num2text';
  }
  return 'text2num';
}

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Secure Web Crypto API is unavailable in this browser.');
  }
  return cryptoObj.subtle;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    usage
  );
}

/**
 * Encrypts a message using AES-256-GCM with a PBKDF2-SHA256 derived key
 * (250,000 iterations), fresh random 16-byte salt, and random 12-byte IV.
 * Output format: KVX1.<salt_b64url>.<iv_b64url>.<ciphertext_b64url>
 */
export async function encryptMessage(
  plaintext: string,
  passphrase: string
): Promise<string> {
  if (!plaintext.trim()) {
    throw new Error('Enter a message before encrypting.');
  }
  if (passphrase.trim().length < 4) {
    throw new Error('Use a secret key of at least 4 characters.');
  }

  const subtle = getSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(passphrase, salt, ['encrypt']);
  const encoded = new TextEncoder().encode(plaintext);

  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  return `${CIPHER_PREFIX}${bytesToBase64Url(salt)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(cipherBytes)}`;
}

/**
 * Decrypts a KVX1.<salt>.<iv>.<ciphertext> payload using AES-256-GCM.
 * Throws a clean user-facing error if the key is wrong or the cipher is altered.
 */
export async function decryptMessage(
  cipherPayload: string,
  passphrase: string
): Promise<string> {
  const trimmed = cipherPayload.trim();
  if (!trimmed.startsWith(CIPHER_PREFIX)) {
    throw new Error('Invalid cipher format. Encrypted messages start with KVX1.');
  }
  if (!passphrase) {
    throw new Error('Enter the secret key to unlock this message.');
  }

  const body = trimmed.slice(CIPHER_PREFIX.length);
  const parts = body.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    throw new Error('This encrypted code looks incomplete or corrupted.');
  }

  let salt: Uint8Array;
  let iv: Uint8Array;
  let ciphertext: Uint8Array;
  try {
    salt = base64UrlToBytes(parts[0]);
    iv = base64UrlToBytes(parts[1]);
    ciphertext = base64UrlToBytes(parts[2]);
  } catch {
    throw new Error('This encrypted code could not be decoded.');
  }

  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || ciphertext.length < 16) {
    throw new Error('This encrypted code is damaged or truncated.');
  }

  try {
    const subtle = getSubtle();
    const key = await deriveAesKey(passphrase, salt, ['decrypt']);
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error('Wrong secret key or altered cipher. Access denied.');
  }
}

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/**
 * Generates a strong, shareable 16-character secret key formatted in 4-char groups.
 */
export function generatePassphrase(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  let raw = '';
  for (let i = 0; i < bytes.length; i++) {
    raw += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

/**
 * Builds a shareable URL containing only the encrypted KVX1 cipher inside
 * the URL hash fragment (#cipher=...) so the secret key is never included
 * and the ciphertext is not sent in HTTP query logs or Referer headers.
 */
export function buildCipherShareUrl(
  baseUrl: string,
  cipherPayload: string
): string {
  const trimmed = cipherPayload.trim();
  if (!trimmed.startsWith(CIPHER_PREFIX)) {
    throw new Error('Cannot create share link for an invalid cipher.');
  }
  const url = new URL(baseUrl);
  url.search = '';
  url.hash = `cipher=${encodeURIComponent(trimmed)}`;
  return url.toString();
}

/**
 * Extracts a KVX1 encrypted payload from the URL hash fragment (#cipher=...),
 * with a fallback to query string (?cipher=...).
 */
export function parseCipherFromUrl(
  hash: string,
  search = ''
): string | null {
  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(rawHash);
  const fromHash = hashParams.get('cipher');
  if (fromHash && fromHash.trim().startsWith(CIPHER_PREFIX)) {
    return fromHash.trim();
  }

  const rawSearch = search.startsWith('?') ? search.slice(1) : search;
  const searchParams = new URLSearchParams(rawSearch);
  const fromSearch = searchParams.get('cipher');
  if (fromSearch && fromSearch.trim().startsWith(CIPHER_PREFIX)) {
    return fromSearch.trim();
  }

  return null;
}
