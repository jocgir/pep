// Who is signed in: the session, read once per page load (GET /api/session), and the top bar's links.
// The accounts are descaps.ca's shared accounts: Pep serves sign-up and sign-in itself (#signin, signin.ts) and the
// account page (#account, account.ts). The session cookie is for the whole domain, so a sign-in in another app of
// descaps.ca is valid here too.
// Offline, the last session read on this device is used (kept in localStorage), so the day's exercises, the timer
// and check-offs still work; the page says it is offline.
import type { SessionView } from '../../shared/api.ts';
import { api } from './api.ts';
import { app, esc } from './dom.ts';
import { go } from './nav.ts';
import { appList } from './apps.ts';
import { pushOff } from './push.ts';
import { h, lang, choose, useLang } from './lang.ts';

const KEEP = 'pep:session';
let session: SessionView | null = null;
let offline = false;
/** The session comes from this device's copy: the server did not answer. */
export const isOffline = (): boolean => offline;

/** Pep's sign-in page, coming back to this page once signed in. */
export const loginUrl = (): string => {
  const here = location.hash.slice(1);
  return '#signin' + (here && !/^(signin|account)\b/.test(here) ? '&back=' + encodeURIComponent(here) : '');
};
/** The session's cookie is for the shared domain (descaps.ca): on another address (pages.dev), go to Pep's own. */
const sameDomain = (url: string): boolean => {
  const tail = (x: string) => x.split('.').slice(-2).join('.');
  try { return tail(new URL(url).hostname) === tail(location.hostname); } catch { return false; }
};
/** Locally (npm run dev), the page stays where it is. */
const local = (): boolean => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/**
 * The session: 'down' when the API does not answer and this device has no copy, 'away' when the page is leaving (to
 * Pep's own address, or to the account page), else the session (`signedIn` false when nobody is).
 */
export async function getSession(): Promise<SessionView | 'down' | 'away'> {
  if (session) return session;
  let s = await api<SessionView>('GET', '/session').catch(() => null);
  if (!s) {
    try { s = JSON.parse(localStorage.getItem(KEEP) || 'null'); } catch { s = null; }
    if (!s) return 'down';
    offline = true;
  } else {
    offline = false;
    try { if (s.signedIn) localStorage.setItem(KEEP, JSON.stringify(s)); else localStorage.removeItem(KEEP); } catch {}
  }
  if (!offline && s.site && !local() && !sameDomain(s.site) && new URL(s.site).origin !== location.origin) {
    location.replace(s.site + '/' + location.hash); return 'away';
  }
  // Signed in: without a lang cookie, the language chosen on the account (on another device) wins over the browser's.
  if (s.signedIn && choose(s.lang) !== lang()) await useLang(choose(s.lang));
  session = s;
  // An old account without a confirmed address: first, add one (the account page says why).
  if (!offline && s.signedIn && s.needsEmail && !/^#(account|signin)\b/.test(location.hash)) { location.hash = 'account'; return 'away'; }
  return s;
}
/** The session already read, if any. */
export const known = (): SessionView | null => session;
/** Forgets the session read: the next getSession() asks again (after signing in or out, or a change on the account). */
export const forget = (): void => { session = null; };

/** Signs out of every app of descaps.ca (the server removes the cookie for the whole domain and this host), then home.
 *  This device forgets its copy of the session and of the programs, and stops getting the account's reminders. */
export async function signOutNow(): Promise<void> {
  await pushOff();
  await api('POST', '/auth/signout').catch(() => {});
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('pep:')) localStorage.removeItem(k); } catch {}
  session = null;
  go('');
}
// Every « Sign out » (the account menu's, the account page's): one handler.
// The account menu closes on a click elsewhere.
app.addEventListener('click', e => {
  const t = e.target as Element;
  for (const m of document.querySelectorAll<HTMLDetailsElement>('details.menu[open]')) if (!m.contains(t)) m.open = false;
  if (!t.closest('[data-signout]')) return;
  e.preventDefault();
  signOutNow();
});

/** The account menu of the top bar: the account's image for Pep (if any), who is signed in, My account, Reminders, Sign out,
 *  and the other apps of descaps.ca. */
function accountMenu(s: SessionView, on: boolean): string {
  const face = s.image ? `<img class="face" src="${esc(s.image)}" alt="" width="28" height="28">` : '';
  return `<details class="menu"><summary class="l${on ? ' on' : ''}${face ? ' has-face' : ''}" aria-label="${h('nav.accountMenu')}">${face}${h('nav.account')}</summary>
    <div class="pop">${s.email ? `<p class="who">${esc(s.email)}</p>` : ''}
    <a class="mi" href="#account"${on && location.hash.startsWith('#account') ? ' aria-current="page"' : ''}>${h('nav.account')}</a>
    <a class="mi" href="#reminders"${location.hash.startsWith('#reminders') ? ' aria-current="page"' : ''}>${h('nav.reminders')}</a>
    <button class="mi" type="button" data-signout>${h('nav.signOut')}</button>${appList(true)}</div></details>`;
}

export type Here = 'today' | 'programs' | 'banks' | 'groups' | 'account' | '';
/** The top bar's links: today, programs, banks, groups and the account menu; or signing in. */
export function navLinks(s: SessionView | null, here: Here = ''): string {
  const a = (href: string, key: Parameters<typeof h>[0], on: boolean) => `<a class="l${on ? ' on' : ''}" href="${href}"${on ? ' aria-current="page"' : ''}>${h(key)}</a>`;
  if (s?.signedIn) return a('#', 'nav.today', here === 'today') + a('#programs', 'nav.programs', here === 'programs') + a('#banks', 'nav.banks', here === 'banks') + a('#groups', 'nav.groups', here === 'groups')
    + (offline ? '' : accountMenu(s, here === 'account'));
  return s?.enabled ? `<a class="btn sm" href="${esc(loginUrl())}">${h('nav.login')}</a>` : '';
}
