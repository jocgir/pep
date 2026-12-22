// The installable app's icons: PNG at the sizes iOS and Android use (an SVG alone gives a letter on a colored tile).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pub = new URL('../public/', import.meta.url);
const png = path => {
  const b = readFileSync(new URL('.' + path, pub));
  assert.equal(b.toString('hex', 0, 8), '89504e470d0a1a0a', `${path} is a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test('the manifest lists PNG icons at 192 and 512 px, and a maskable one', () => {
  const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', pub), 'utf8'));
  const by = (size, purpose) => m.icons.find(i => i.sizes === size && i.type === 'image/png' && i.purpose === purpose);
  for (const [size, purpose] of [
    ['192x192', 'any'],
    ['512x512', 'any'],
    ['512x512', 'maskable'],
  ]) {
    const icon = by(size, purpose);
    assert.ok(icon, `${size} ${purpose}`);
    assert.deepEqual(png(icon.src), size.split('x').map(Number));
  }
});

test('the page points iOS at a 180 px PNG', () => {
  const html = readFileSync(new URL('index.html', pub), 'utf8');
  const href = /<link rel="apple-touch-icon" href="([^"]+)"/.exec(html)?.[1];
  assert.ok(href, 'apple-touch-icon link');
  assert.deepEqual(png(href), [180, 180]);
});
