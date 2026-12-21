// A page left open across a deploy keeps running the old app.js: moving around Pep changes only the address's #part,
// so nothing is loaded again. Here the page asks, at most every few minutes (and when it comes back to the front), which
// app.js index.html now names (build.mjs puts its hash in its address); when it is another one, the next move to
// another view reloads the page instead, a moment when nothing typed or running is lost. Locally (no hash), never.
const MINUTES = 5;
/** The hash of the app.js this page runs (null locally, where the address has none). */
const mine = new URL(document.querySelector<HTMLScriptElement>('script[src*="/app.js"]')?.src || location.href, location.href).searchParams.get('v');
let stale = false, asked = 0;

/** Asks which app.js the site serves now (the service worker lets this request through, uncached). */
export async function checkVersion(): Promise<void> {
  if (!mine || stale || !navigator.onLine || Date.now() - asked < MINUTES * 60_000) return;
  asked = Date.now();
  try {
    const html = await (await fetch('/?version', { cache: 'no-store' })).text();
    const v = html.match(/\/app\.js\?v=([\w-]+)/)?.[1];
    if (v && v !== mine) stale = true;
  } catch { /* offline, or a hiccup: asked again later */ }
}
/** A newer version was deployed: the next view is drawn by reloading the page. */
export const isStale = (): boolean => stale;

addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkVersion(); });
