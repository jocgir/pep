// The account page (#account): descaps-common's « My account », the same page in every app of descaps.ca (addresses,
// password, language, images, signing out of every device), drawn here in Pep's frame and look. Its texts are
// descaps-common's; its API is the server's /api/account (accountApi). An old account without any address is sent here
// first (session.ts): the page says so itself and asks for one. A change of language draws it again (main.ts).
import { mountAccountPage, type AccountPageClasses } from 'descaps-common/ui/account';
import { app, toast, esc, oops } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal } from './layout.ts';
import { getSession, navLinks, forget, loginUrl } from './session.ts';
import { go } from './nav.ts';
import { lang, tx, h } from './lang.ts';
import { wantPersona } from './show.ts';
import { AGES, DEFAULT_PERSONA, GENDERS, isPersona, isLoadUnit, unitOf, type Persona, type LoadUnit } from '../../shared/rules.ts';
import type { MessageKey } from './lang.ts';
import { wantUnit } from './units.ts';
import type { SessionView } from '../../shared/api.ts';

/** Pep's classes for the parts of descaps-common's pages (« My account », the sign-in form; public/style.css). */
export const CLASSES: Partial<AccountPageClasses> = {
  section: 'card mt',
  button: 'btn',
  secondary: 'btn ghost',
  small: 'btn sm ghost',
  label: 'f',
  hint: 'hint',
  error: 'err',
  notice: 'notice',
  tag: 'tag',
};

/** The page mounted last: taken away before the page is drawn again (another visit, a change of language). */
let mounted: { destroy: () => void } | null = null;

/** After a change on the account (primary address, image…): the session is read again, and the top bar drawn again. */
async function changed(): Promise<void> {
  forget();
  const s = await getSession();
  const bar = document.querySelector('header.top');
  if (typeof s === 'object' && bar && location.hash.startsWith('#account')) bar.outerHTML = top(navLinks(s, 'account'));
}

/** Pep's own choices, under « My account »: whom the exercises' pictures show, one of the personas (a table: a row for
 *  each person, a column for each age). */
function prefs(s: SessionView): string {
  const now = s.persona ?? DEFAULT_PERSONA;
  const cell = (
    p: Persona,
  ): string => `<label class="persona"><input type="radio" name="persona" value="${esc(p)}"${now === p ? ' checked' : ''}>
    <span>${h(`persona.${p.split('-')[1]}` as MessageKey)}</span></label>`;
  const unitOpt = (v: LoadUnit | null, label: string): string =>
    `<label class="row" style="gap:8px"><input type="radio" name="unit" value="${esc(v ?? '')}"${(s.unit ?? null) === v ? ' checked' : ''} style="width:20px;height:20px">${label}</label>`;
  return `<section class="card mt" id="prefs"><h2>${h('persona.title')}</h2><p class="hint">${h('persona.hint')}</p>
    <div class="personas">${GENDERS.map(g => `<div class="personaRow"><b>${h(`persona.${g}` as MessageKey)}</b>${AGES.map(a => cell(`${g}-${a}`)).join('')}</div>`).join('')}</div>
    <h2 class="mt">${h('prefs.unit.title')}</h2><p class="hint">${h('prefs.unit.hint')}</p>
    <div class="row" style="gap:18px">${unitOpt('kg', h('prefs.unit.kg'))}${unitOpt('lb', h('prefs.unit.lb'))}${unitOpt(null, h('prefs.unit.auto', { unit: unitOf(navigator.language) }))}</div></section>`;
}

export async function viewAccount(): Promise<void> {
  const s = await getSession();
  if (s === 'away') return;
  if (s === 'down') {
    fatal(tx('common.serverDown'));
    return;
  }
  if (!s.signedIn) {
    go(loginUrl().slice(1));
    return;
  }
  mounted?.destroy();
  mounted = null;
  app.innerHTML = top(navLinks(s, 'account')) + `<main class="wrap narrow"><div id="accountPage"></div>${prefs(s)}</main>${footer()}`;
  const el = document.getElementById('accountPage')!;
  document.getElementById('prefs')!.addEventListener('change', async e => {
    const i = e.target as HTMLInputElement,
      v = i.value;
    try {
      if (i.name === 'unit') {
        const u: LoadUnit | null = isLoadUnit(v) ? v : null;
        await api('PUT', '/prefs', { unit: u });
        wantUnit(u);
      } else {
        const persona: Persona | null = isPersona(v) ? v : null;
        await api('PUT', '/prefs', { persona });
        wantPersona(persona);
      }
      forget();
      toast(tx('prefs.saved'));
    } catch (err) {
      oops(err);
    }
  });
  let first = true;
  try {
    mounted = await mountAccountPage(el, {
      api: '/api/account',
      lang: lang(),
      classes: CLASSES,
      // Pep's API helper: its errors come in the page's language.
      request: (method, url, body) => api(method, url.replace(/^\/api/, ''), body),
      // Pep's toast; a refusal shown nowhere else comes in red.
      notify: (text: string, error?: boolean) => toast(text, error ? 6000 : 4000, error),
      onChange: () => {
        if (first) first = false;
        else void changed();
      },
      onSignedOut: () => {
        forget();
        go('');
      },
    });
  } catch (e) {
    fatal((e as Error).message, navLinks(s));
    return;
  }
  document.title = `${el.querySelector('h1')?.textContent || tx('nav.account')} · ${tx('layout.appName')}`;
}
