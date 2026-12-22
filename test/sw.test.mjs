// Pep's service worker (public/sw.js): a page answered in place of a script is neither kept nor used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadServiceWorker } from 'descaps-common/pwa/testing';

// A browser resolves new Request('/') against the page's address; Node does not.
const browser = `const location = self.location;
const Request = class extends globalThis.Request { constructor(u, o) { super(typeof u === 'string' ? new URL(u, location.origin) : u, o); } };
`;
const source = browser + readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const answer = type => new Response('x', { status: 200, headers: { 'Content-Type': type } });
const html = () => answer('text/html; charset=utf-8'),
  js = () => answer('application/javascript');
const CHUNK = '/chunks/en-ABC.js';
const typeOf = r => r.headers.get('Content-Type');

test('a page in place of a script is never kept', async () => {
  const sw = loadServiceWorker(source, { fetch: html });
  await sw.fetch(CHUNK);
  assert.deepEqual(sw.puts, []);
});

test("the browser's cache holds the page: the script is asked for again around it, and kept", async () => {
  const sw = loadServiceWorker(source, { fetch: req => (req.cache === 'reload' ? js() : html()) });
  assert.equal(typeOf((await sw.fetch(CHUNK)).response), 'application/javascript');
  assert.equal(sw.puts.length, 1);
});

test('a page an older worker kept in place of a script is replaced; a good copy answers at once', async () => {
  const sw = loadServiceWorker(source, { fetch: js });
  const cache = await sw.caches.open('pep-v1');
  await cache.put(CHUNK, html());
  assert.equal(typeOf((await sw.fetch(CHUNK)).response), 'application/javascript');
  assert.equal(typeOf(await cache.match(CHUNK)), 'application/javascript');
});

test('the page itself is still kept for offline', async () => {
  const sw = loadServiceWorker(source, { fetch: html });
  await sw.fetch('/', { mode: 'navigate' });
  assert.equal(sw.puts.length, 1);
});
