// The home page (#): signed out, what Pep is, the health notice and signing in; signed in, the day of the program
// opened last (today.ts), or, without any program yet, how to start (a program, a bank, a bank file).
// #programs lists the programs, #banks the banks, each with a way to make a new one.
import type { HomeView, SessionView } from '../../shared/api.ts';
import { $, app, esc, oops } from './dom.ts';
import { api } from './api.ts';
import { top, footer, art, fatal, title, offlineBanner } from './layout.ts';
import { navLinks, loginUrl, isOffline, type Here } from './session.ts';
import { go } from './nav.ts';
import { h, tx } from './lang.ts';
import { lastProgram } from './offline.ts';
import { viewToday } from './today.ts';
import { legacyWaiting } from './legacy.ts';

function welcome(s: SessionView): void {
  const hero = `<div class="hero"><div><h1>${h('home.headline')}</h1><p>${h('home.pitch')}</p>
    <ul class="pts"><li>${h('home.point.sync')}</li><li>${h('home.point.timer')}</li><li>${h('home.point.offline')}</li><li>${h('home.point.banks')}</li></ul>
    ${s.enabled ? `<a class="btn big mt" href="${esc(loginUrl())}">${h('home.login')}</a><p class="sub">${h('home.loginHint')}</p>` : `<p class="sub">${h('home.noLogin')}</p>`}
    </div><div class="art">${art()}</div></div>`;
  app.innerHTML = top(navLinks(s), hero) + `<main class="wrap narrow"><div class="health-box"><p>${h('health.long')}</p></div>
    ${legacyWaiting() ? `<div class="notice">${h('legacy.signIn')}</div>` : ''}</main>${footer()}`;
  title();
}

/** A small form to name a new program or bank: the name, then the API call, then its page. */
function newForm(id: string, label: string, make: (name: string) => Promise<string>): string {
  queueMicrotask(() => {
    const f = document.getElementById(id) as HTMLFormElement | null;
    f?.addEventListener('submit', async e => {
      e.preventDefault();
      const name = (f.elements.namedItem('name') as HTMLInputElement).value.trim();
      if (!name) return;
      try { go(await make(name)); } catch (err) { oops(err); }
    });
  });
  return `<form id="${id}" class="row mt"><input type="text" name="name" maxlength="120" required placeholder="${esc(label)}" aria-label="${esc(label)}" style="flex:1 1 240px"><button class="btn">${h('home.create')}</button></form>`;
}
const newProgram = (): string => newForm('newProgram', tx('programs.newName'), async name => '#program=' + (await api<{ id: string }>('POST', '/programs', { name })).id + '&tab=add');
const newBank = (): string => newForm('newBank', tx('banks.newName'), async name => '#bank=' + (await api<{ id: string }>('POST', '/banks', { name })).id);

function lists(v: HomeView, which: 'programs' | 'banks'): string {
  if (which === 'programs') return v.programs.length ? `<div class="list">${v.programs.map(p => `<a class="tile prog" href="#today=${esc(p.id)}"><b>${esc(p.name)}</b><small>${h('programs.count', { n: p.count })}</small></a>`).join('')}</div>`
    : `<p class="empty">${h('programs.none')}</p>`;
  return v.banks.length ? `<div class="list">${v.banks.map(b => `<a class="tile" href="#bank=${esc(b.id)}"><b>${esc(b.name)}</b><small>${h('banks.count', { n: b.count })}</small></a>`).join('')}</div>`
    : `<p class="empty">${h('banks.none')}</p>`;
}

/** Signed in: the day of the last program opened; without a program, how to start. */
export async function viewHome(s: SessionView): Promise<void> {
  if (!s.signedIn) { welcome(s); return; }
  const last = lastProgram();
  if (isOffline()) { if (last) await viewToday(s, last); else fatal(tx('offline.noCopy'), navLinks(s, 'today')); return; }
  let v: HomeView;
  try { v = await api<HomeView>('GET', '/home'); }
  catch (e) { if (last) { await viewToday(s, last); return; } fatal((e as Error).message, navLinks(s, 'today')); return; }
  const id = v.programs.find(p => p.id === last)?.id ?? v.programs[0]?.id;
  if (id) { await viewToday(s, id); return; }
  app.innerHTML = top(navLinks(s, 'today')) + `<main class="wrap narrow">
    <h1>${h('start.title')}</h1><p class="hint">${h('start.intro')}</p>
    <div class="health-box"><p>${h('health.long')}</p></div>
    <section class="card mt"><h2>${h('start.program')}</h2><p class="hint">${h('start.programHint')}</p>${newProgram()}</section>
    <section class="card mt"><h2>${h('start.bank')}</h2><p class="hint">${h('start.bankHint')}</p>${newBank()}</section>
    <section class="card mt"><h2>${h('start.import')}</h2><p class="hint">${h('start.importHint')}</p><a class="btn ghost mt" href="#import">${h('import.title')}</a></section>
  </main>${footer()}`;
  title();
}

async function listPage(s: SessionView, which: 'programs' | 'banks'): Promise<void> {
  const here: Here = which;
  if (isOffline()) { fatal(tx('offline.needed'), navLinks(s, here)); return; }
  let v: HomeView;
  try { v = await api<HomeView>('GET', '/home'); } catch (e) { fatal((e as Error).message, navLinks(s, here)); return; }
  const t = which === 'programs' ? tx('programs.title') : tx('banks.title');
  app.innerHTML = top(navLinks(s, here)) + `<main class="wrap">${offlineBanner()}<h1>${esc(t)}</h1>
    <p class="hint">${h(which === 'programs' ? 'programs.intro' : 'banks.intro')}</p>
    ${which === 'programs' && legacyWaiting() && !v.programs.length ? `<div class="notice mt">${h('legacy.needBank')}</div>` : ''}
    ${lists(v, which)}
    <section class="sec"><h2>${h(which === 'programs' ? 'programs.new' : 'banks.new')}</h2>${which === 'programs' ? newProgram() : newBank()}
    ${which === 'banks' ? `<p class="mt"><a href="#import">${h('banks.import')}</a></p>` : ''}</section>
  </main>${footer()}`;
  title(t);
  $('input[name=name]')?.toString();
}
export const viewPrograms = (s: SessionView): Promise<void> => listPage(s, 'programs');
export const viewBanks = (s: SessionView): Promise<void> => listPage(s, 'banks');
