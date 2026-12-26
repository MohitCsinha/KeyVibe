import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIPHER_PREFIX,
  buildCipherShareUrl,
  decryptMessage,
  detectSearchMode,
  encryptMessage,
  generatePassphrase,
  parseCipherFromUrl,
} from './crypto';

test('auto-detects empty, keypad numbers, text, and encrypted cipher', () => {
  assert.equal(detectSearchMode(''), 'empty');
  assert.equal(detectSearchMode('   '), 'empty');
  assert.equal(detectSearchMode('4433555555666'), 'num2text');
  assert.equal(detectSearchMode('444.0.555.666.888.33.0.999.666.88'), 'num2text');
  assert.equal(detectSearchMode('44 33 555'), 'num2text');
  assert.equal(detectSearchMode('HELLO'), 'text2num');
  assert.equal(detectSearchMode('I LOVE YOU'), 'text2num');
  assert.equal(detectSearchMode('KVX1.aaa.bbb.ccc'), 'cipher');
});

test('encrypts and decrypts messages with AES-256-GCM accurately', async () => {
  const secret = 'I LOVE YOU — meet at midnight!';
  const key = 'shonen-key-2026';

  const cipher = await encryptMessage(secret, key);
  assert.ok(cipher.startsWith(CIPHER_PREFIX));
  assert.ok(!cipher.includes('I LOVE YOU'));

  const decrypted = await decryptMessage(cipher, key);
  assert.equal(decrypted, secret);
});

test('uses fresh random salt and IV for every encryption call', async () => {
  const msg = 'HELLO';
  const key = 'alpha-beta-7';

  const a = await encryptMessage(msg, key);
  const b = await encryptMessage(msg, key);
  assert.notEqual(a, b);
  assert.equal(await decryptMessage(a, key), msg);
  assert.equal(await decryptMessage(b, key), msg);
});

test('rejects wrong passphrase and tampered ciphertext cleanly', async () => {
  const cipher = await encryptMessage('SECRET', 'correct-key');

  await assert.rejects(
    () => decryptMessage(cipher, 'wrong-key'),
    /Wrong secret key/
  );

  // Flip a character inside the ciphertext body (avoiding trailing base64 padding bits)
  const parts = cipher.split('.');
  const ct = parts[3];
  const mid = Math.floor(ct.length / 2);
  parts[3] = ct.slice(0, mid) + (ct[mid] === 'A' ? 'B' : 'A') + ct.slice(mid + 1);
  const tampered = parts.join('.');
  await assert.rejects(
    () => decryptMessage(tampered, 'correct-key'),
    /Wrong secret key/
  );
});

test('rejects too-short passphrase on encrypt', async () => {
  await assert.rejects(
    () => encryptMessage('HI', '12'),
    /at least 4 characters/
  );
});

test('generates strong formatted random passphrases', () => {
  const a = generatePassphrase();
  const b = generatePassphrase();
  assert.match(a, /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
  assert.notEqual(a, b);
});

test('builds and parses share URL using hash fragment without leaking key', async () => {
  const key = 'ultra-secret-pass';
  const cipher = await encryptMessage('MEET AT 9', key);
  const shareUrl = buildCipherShareUrl('https://keyvibe.example.com/app?foo=bar', cipher);

  const parsedUrl = new URL(shareUrl);
  assert.equal(parsedUrl.search, '');
  assert.ok(parsedUrl.hash.startsWith('#cipher='));
  assert.ok(!shareUrl.includes(key));

  const extracted = parseCipherFromUrl(parsedUrl.hash, parsedUrl.search);
  assert.equal(extracted, cipher);
  assert.equal(await decryptMessage(extracted!, key), 'MEET AT 9');
});

test('parseCipherFromUrl supports query fallback and rejects non-KVX1 values', () => {
  assert.equal(parseCipherFromUrl('', '?cipher=KVX1.a.b.c'), 'KVX1.a.b.c');
  assert.equal(parseCipherFromUrl('#cipher=NOTVALID'), null);
  assert.equal(parseCipherFromUrl('', ''), null);
});
