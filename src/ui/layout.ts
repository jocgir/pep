// The page frame: the drawing, the top bar (with its links and the language menu), the footer with the health notice,
// and the error page.
import { app, esc } from './dom.ts';
import { appSwitcher } from 'descaps-common/ui/apps';
import { headerEnd } from 'descaps-common/ui/header-end';
import { h, tx, lang } from './lang.ts';
import { accountOptions } from './session.ts';
import { isOffline } from './session.ts';

/** The big drawing: someone stretching, arms up, next to a timer ring. */
export const art = (): string => `<svg viewBox="0 0 280 230" role="img" aria-label="${h('layout.art')}">
<ellipse cx="120" cy="214" rx="80" ry="9" fill="#000" opacity=".15"/>
<circle cx="212" cy="74" r="48" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="12"/>
<path d="M212 26a48 48 0 0 1 46 62" fill="none" stroke="#ff7a3d" stroke-width="12" stroke-linecap="round"/>
<text x="212" y="86" text-anchor="middle" font-size="34" font-weight="700" fill="#fff" font-family="system-ui,sans-serif">10</text>
<circle cx="120" cy="52" r="17" fill="#fff"/>
<path d="M104 76h32l-4 70h-24z" fill="#fff"/>
<path d="M106 80L80 30M134 80l26-50" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
<path d="M112 146l-14 62M128 146l26 56" stroke="#ff7a3d" stroke-width="15" stroke-linecap="round"/>
<circle cx="40" cy="60" r="5" fill="#fff" opacity=".7"/><circle cx="60" cy="150" r="4" fill="#fff" opacity=".5"/><circle cx="250" cy="170" r="6" fill="#fff" opacity=".4"/>
</svg>`;
const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#fff" opacity=".14"/>
<path d="M18 20v24M46 20v24M11 26v12M53 26v12M18 32h28" stroke="#ff7a3d" stroke-width="6" stroke-linecap="round" fill="none"/></svg>`;
/** An image's placeholder: a small figure. */
export const NO_PIC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 8v7M12 10l-5 3M12 10l5 3M12 15l-3 6M12 15l3 6"/></svg>`;
/** The end of the bar (descaps-common/ui/header-end): signed in, the account menu, « My account » holding the language;
 *  signed out, the language menu (main.ts handles the choice). */
const end = (): string =>
  headerEnd({ lang: lang(), account: accountOptions(), picker: { label: tx('layout.language'), className: 'lang' } });
/** The top bar: the logo, which opens the other apps of descaps.ca (descaps-common/ui/apps; Pep's home first), links or
 *  buttons on the right and, on the welcome page, the hero below it. */
export const top = (inner = '', hero = ''): string =>
  `<header class="top"><nav class="nav">${appSwitcher('pep', { lang: lang(), logo: LOGO + h('layout.appName'), home: '#', className: 'brand' })}${inner}${end()}</nav>${hero}</header>`;
/** The footer: the health notice. */
export const footer = (): string => `<footer><p class="health">${h('health.short')}</p>${h('layout.footer')}</footer>`;
/** The banner shown offline. */
export const offlineBanner = (): string => (isOffline() ? `<p class="offline" role="status">${h('offline.banner')}</p>` : '');
export function fatal(msg: string, inner = ''): void {
  app.innerHTML =
    top(inner) +
    `<main class="wrap narrow"><div class="card center"><h2>${h('layout.oops')}</h2><p>${esc(msg)}</p><a class="btn mt" href="#">${h('layout.backHome')}</a></div></main>${footer()}`;
}
/** Sets the tab's title: « What · Pep ». */
export const title = (what?: string): void => {
  document.title = what ? `${what} · ${tx('layout.appName')}` : tx('layout.appName');
};
