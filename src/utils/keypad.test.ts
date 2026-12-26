import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeKeypadToText,
  encodeTextToKeypad,
  getNextMultiTapChar,
  parseShareParams,
  buildShareUrl,
  SECRET_EXAMPLES,
} from './keypad';

test('encodes HELLO to exact compact Nokia sequence 4433555555666', () => {
  const result = encodeTextToKeypad('HELLO', 'none');
  assert.equal(result.output, '4433555555666');
  assert.equal(result.errors.length, 0);
});

test('decodes compact stream 4433555555666 back to HELLO', () => {
  const result = decodeKeypadToText('4433555555666');
  assert.equal(result.output, 'HELLO');
  assert.equal(result.errors.length, 0);
  assert.equal(result.tokens.length, 5);
});

test('decodes dot-separated standard multi-tap mapping accurately', () => {
  assert.equal(decodeKeypadToText('444.555.666').output, 'ILO');
  assert.equal(
    decodeKeypadToText('444.0.555.666.888.33.0.999.666.88').output,
    'I LOVE YOU'
  );
  assert.equal(
    decodeKeypadToText('444 0 555 666 888 33 0 999 666 88').output,
    'I LOVE YOU'
  );
});

test('inserts minimal dot pause between ambiguous same-key letters in compact mode', () => {
  const ab = encodeTextToKeypad('AB', 'none');
  assert.equal(ab.output, '2.22');
  assert.equal(decodeKeypadToText(ab.output).output, 'AB');

  const no = encodeTextToKeypad('NO', 'none');
  assert.equal(no.output, '66.666');
  assert.equal(decodeKeypadToText(no.output).output, 'NO');

  const callMe = encodeTextToKeypad('CALL ME', 'none');
  assert.equal(callMe.output, '22225555550633');
  assert.equal(decodeKeypadToText(callMe.output).output, 'CALL ME');
});

test('supports dot and space separators when encoding', () => {
  assert.equal(encodeTextToKeypad('HI YOU', 'dot').output, '44.444.0.999.666.88');
  assert.equal(encodeTextToKeypad('HI YOU', 'space').output, '44 444 0 999 666 88');
});

test('supports key 1 punctuation encoding and decoding', () => {
  assert.equal(encodeTextToKeypad('HI!', 'none').output, '44.4441111');
  assert.equal(decodeKeypadToText('44.444.1111').output, 'HI!');
  assert.equal(decodeKeypadToText('1.11.111.1111').output, '.,?!');
});

test('handles friendly errors for invalid codes and letters in number mode', () => {
  const letters = decodeKeypadToText('HELLO');
  assert.equal(letters.hasLettersInNumMode, true);
  assert.ok(letters.errors.length > 0);
  assert.ok(letters.errors[0].includes('Text → Number'));

  const tooMany = decodeKeypadToText('444.4444');
  assert.ok(tooMany.errors.length > 0);
  assert.ok(tooMany.errors[0].includes('4444'));
  assert.equal(tooMany.tokens[1].isError, true);

  const symbols = decodeKeypadToText('44 @# 33');
  assert.ok(symbols.errors.length > 0);
  assert.equal(symbols.tokens[1].isError, true);
});

test('handles unsupported characters in text to number mode', () => {
  const res = encodeTextToKeypad('HI @', 'dot');
  assert.ok(res.errors.length > 0);
  assert.ok(res.errors[0].includes('@'));
});

test('cycles multi-tap key presses accurately', () => {
  assert.equal(getNextMultiTapChar('2', 0), 'A');
  assert.equal(getNextMultiTapChar('2', 1), 'B');
  assert.equal(getNextMultiTapChar('2', 2), 'C');
  assert.equal(getNextMultiTapChar('2', 3), 'A');
  assert.equal(getNextMultiTapChar('7', 3), 'S');
  assert.equal(getNextMultiTapChar('0', 0), ' ');
});

test('all secret examples decode and encode cleanly with zero errors', () => {
  for (const ex of SECRET_EXAMPLES) {
    const decoded = decodeKeypadToText(ex.code);
    assert.equal(decoded.errors.length, 0, `Decode error for ${ex.id}`);
    assert.equal(decoded.output, ex.text, `Decode mismatch for ${ex.id}`);

    const encoded = encodeTextToKeypad(ex.text, ex.separator);
    assert.equal(encoded.errors.length, 0, `Encode error for ${ex.id}`);
    assert.equal(encoded.output, ex.code, `Encode mismatch for ${ex.id}`);
  }
});

test('share URL helpers preserve mode, message, and separator', () => {
  const url = buildShareUrl('https://keyvibe.app/', 'text2num', 'HELLO', 'dot');
  const parsed = parseShareParams(new URL(url).search);
  assert.equal(parsed.mode, 'text2num');
  assert.equal(parsed.msg, 'HELLO');
  assert.equal(parsed.sep, 'dot');
});
