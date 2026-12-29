// The day (#today=<program>, and the home page once signed in): the program's exercises scheduled today, grouped by
// position in the program's order, each with its pictures and their source, its dosage, the timer and a box per slot
// of the day (Morning, Noon, Evening), as on the knee page. The boxes are the account's, kept on the server: checked
// on the phone, they are checked on the computer too. Offline, the copy kept on this device is shown and check-offs
// are queued (offline.ts); they are sent when the network comes back. Under the date, how long each slot's session
// takes (shared/duration.ts), updated when the timer changes a dosage. A trial (trial.ts) shows every chosen exercise,
// whatever the day, and keeps nothing: neither the boxes nor the timer's dosage leave the page.
import type { Check, ExerciseView, ItemView, ProgramView, SessionView } from '../../shared/api.ts';
import { addDays, dayKey, doneSlots, effective, itemSlots, scheduledOn, type DosageField, type Slot } from '../../shared/rules.ts';
import { formatDate } from 'descaps-common/i18n';
import { $, $$, app, esc, toast } from './dom.ts';
import { top, footer, fatal, title, offlineBanner } from './layout.ts';
import { navLinks } from './session.ts';
import { h, tx, lang } from './lang.ts';
import { loadProgram, queueCheck, queueDosage, setLastProgram, onSync, pendingCount } from './offline.ts';
import {
  doseChips,
  howTo,
  tagChips,
  isTodo,
  pictures,
  picturesFor,
  posHint,
  posName,
  slotName,
  notes,
  dayNames,
  daysText,
} from './show.ts';
import { openTimer } from './timer.ts';
import { itemLoads, loadText } from './units.ts';
import { locale } from 'descaps-common/i18n';
import { legacyBanner } from './legacy.ts';
import { dayEstimate } from './duration.ts';
import { trialOf } from './trial.ts';

const HEALTH_OK = 'pep:health-ok';

/** The items of a day, grouped by position in the program's order (hidden positions left out). */
export function dayGroups(p: ProgramView, day: string): { position: ProgramView['positionOrder'][number]; items: ItemView[] }[] {
  const items = p.items.filter(it => p.exercises[it.exerciseId] && scheduledOn(p, it, day));
  return p.positionOrder
    .filter(pos => !p.positionsOff.includes(pos))
    .map(position => ({ position, items: items.filter(it => p.exercises[it.exerciseId]!.position === position) }))
    .filter(g => g.items.length);
}
/** The boxes of a day: how many are checked, out of how many. */
export function dayProgress(p: ProgramView, day: string): { done: number; total: number } {
  let done = 0,
    total = 0;
  for (const g of dayGroups(p, day))
    for (const it of g.items) {
      const slots = itemSlots(p, it),
        d = doneSlots(p.checks, it.id, day);
      total += slots.length;
      done += slots.filter(s => d.has(s)).length;
    }
  return { done, total };
}

/** The loads used before (the last three days with one, latest first): « Before: 50 lb (Dec 19) · 45 lb (Dec 16) ». */
function lastLoads(p: ProgramView, it: ItemView, day: string): string {
  const past = itemLoads(p.checks, it.id)
    .filter(x => x.day < day)
    .slice(0, 3);
  if (!past.length) return '';
  const date = (d: string): string => new Date(d + 'T12:00').toLocaleDateString(locale(lang()), { day: 'numeric', month: 'short' });
  return `<p class="hint loads">${h('load.before')} ${past.map(x => `${esc(loadText(x.load))} (${esc(date(x.day))})`).join(' · ')}</p>`;
}
function card(p: ProgramView, ex: ExerciseView, it: ItemView, day: string): string {
  const done = doneSlots(p.checks, it.id, day),
    slots = itemSlots(p, it);
  const all = slots.every(s => done.has(s));
  return `<section class="ex${isTodo(ex, it) ? ' todo' : all ? ' done' : ''}" data-item="${esc(it.id)}">
    ${pictures(ex)}
    <div>${ex.source ? `<div class="src">${esc(ex.source)}</div>` : ''}
      <h3>${esc(ex.name)}</h3>
      ${howTo(ex)}
      ${doseChips(ex, it)}
      ${lastLoads(p, it, day)}
      ${tagChips(ex.tags ?? null)}
      <button type="button" class="btn go" data-go="${esc(it.id)}">${h('today.timer')}</button>
      ${ex.videoUrl ? `<p><a href="${esc(ex.videoUrl)}" target="_blank" rel="noopener">${h('today.video')}</a></p>` : ''}
    </div>
    <div class="checks">${slots.map(s => `<label><input type="checkbox" data-slot="${s}" ${done.has(s) ? 'checked' : ''} aria-label="${esc(ex.name)} – ${esc(slotName(s))}">${esc(slotName(s))}</label>`).join('')}</div>
  </section>`;
}

/** The last 7 days, each with how much was done, today last. */
function week(p: ProgramView, today: string): string {
  const names = dayNames('narrow');
  return `<div class="week" aria-label="${h('today.week')}">${[6, 5, 4, 3, 2, 1, 0]
    .map(n => {
      const day = addDays(today, -n),
        { done, total } = dayProgress(p, day);
      const wd = new Date(day + 'T12:00:00').getDay();
      const label =
        formatDate(lang(), new Date(day + 'T12:00:00'), { weekday: 'long', day: 'numeric', month: 'long' }) +
        ' : ' +
        (total ? tx('today.count', { n: done, total }) : tx('today.rest'));
      return `<span class="${total ? '' : 'off'}${n === 0 ? ' now' : ''}" title="${esc(label)}"><i style="--p:${total ? done / total : 0}" aria-hidden="true"></i>${esc(names[wd]!)}<span class="sr" hidden>${esc(label)}</span></span>`;
    })
    .join('')}</div>`;
}

/** Which day was opened last: one left for another (or for its trial) must not draw itself again over it. */
let opened = 0;

export async function viewToday(s: SessionView, id: string, trying = false): Promise<void> {
  const mine = ++opened;
  let loaded: Awaited<ReturnType<typeof loadProgram>>;
  try {
    loaded = await loadProgram(id);
  } catch (e) {
    fatal((e as Error).message, navLinks(s, 'today'));
    return;
  }
  if (!loaded) {
    fatal(tx('offline.noCopy'), navLinks(s, 'today'));
    return;
  }
  // A program shared with the account is read on its own page, to copy: its boxes are its owner's.
  if (loaded.program.mine === false) {
    location.replace('#program=' + encodeURIComponent(id));
    return;
  }
  if (!trying) setLastProgram(id);
  let p = trying ? trialOf(loaded.program, dayKey(new Date())) : loaded.program;
  // Online, every picture of the chosen exercises is fetched once, so the service worker keeps them for a day without
  // network (the page itself only loads the ones scrolled to).
  if (!loaded.offline) {
    const urls = new Set(
      p.items.filter(it => it.active).flatMap(it => picturesFor(p.exercises[it.exerciseId]?.images ?? []).map(i => i.url)),
    );
    setTimeout(() => {
      for (const u of urls) fetch(u).catch(() => {});
    }, 1500);
  }
  let day = dayKey(new Date());

  const draw = (): void => {
    day = dayKey(new Date());
    const groups = dayGroups(p, day),
      { done, total } = dayProgress(p, day);
    const date = formatDate(lang(), new Date(), { weekday: 'long', day: 'numeric', month: 'long' });
    const active = p.items.filter(it => it.active && p.exercises[it.exerciseId]).length;
    const health = localStorage.getItem(HEALTH_OK)
      ? ''
      : `<div class="health-box"><p>${h('health.long')}</p><button type="button" class="btn sm ghost" id="healthOk">${h('health.ok')}</button></div>`;
    const tryUrl = `#today=${esc(p.id)}&try=1`;
    const empty = !active
      ? `<p class="empty">${h('today.none')}</p><p><a class="btn" href="#program=${esc(p.id)}">${h('today.configure')}</a></p>`
      : !groups.length
        ? `<p class="empty">${h('today.restDay', { days: daysText(p.days) })}</p><p><a class="btn" href="${tryUrl}">${h('try.start')}</a></p>`
        : '';
    app.innerHTML =
      top(navLinks(s, 'today')) +
      `<main class="wrap">${offlineBanner()}<div id="pending"></div>${health}${trying ? `<div class="health-box" role="status"><p><b>${h('try.title')}</b> ${h('try.hint')}</p><a class="btn sm ghost" href="#today=${esc(p.id)}">${h('try.quit')}</a></div>` : ''}<div id="legacy"></div>
      <div class="dayhead"><h1>${esc(p.name)}</h1><div>${esc(date)}</div>
        <div id="est" title="${h('duration.hint')}">${esc(dayEstimate(p, day))}</div>
        <div class="today"><div class="prog" aria-hidden="true"><i style="width:${total ? (100 * done) / total : 0}%"></i></div>
        <b id="count">${h('today.count', { n: done, total })}</b>
        <button type="button" class="btn sm line" id="reset"${done ? '' : ' disabled'}>${h('today.uncheck')}</button>
        <a class="btn sm line" href="#program=${esc(p.id)}">${h('today.configure')}</a>
        <a class="btn sm line" href="#reminders">${h('today.reminders')}</a>${
          trying || !groups.length
            ? ''
            : `
        <a class="btn sm line" href="${tryUrl}">${h('try.start')}</a>`
        }</div>
        ${trying ? '' : week(p, day)}</div>
      ${empty}
      ${groups.map(g => `<h2 class="pos">${esc(posName(g.position))} <small>${esc(posHint(g.position))}</small></h2>${g.items.map(it => card(p, p.exercises[it.exerciseId]!, it, day)).join('')}`).join('')}
      ${p.description ? `<div class="tips"><h2>${h('today.notes')}</h2>${notes(p.description)}</div>` : ''}
    </main>${footer()}`;
    title(p.name);
    showPending(pendingCount());
    if (trying) return;
    void legacyBanner($('#legacy'), p, () => {
      void refresh();
    });
  };
  const showPending = (n: number): void => {
    const el = document.getElementById('pending');
    if (el) el.innerHTML = n ? `<p class="offline" role="status">${h('offline.pending', { n })}</p>` : '';
  };
  const refresh = async (): Promise<void> => {
    if (trying) return;
    try {
      const r = await loadProgram(id);
      if (r && mine === opened) {
        p = r.program;
        draw();
      }
    } catch {}
  };
  /** Records a box checked or unchecked: in this page, in the device's copy, and to the server (queued offline). A trial's
   *  stays in this page. */
  const mark = (item: string, slot: Slot, done: boolean): void => {
    const it = p.items.find(x => x.id === item),
      ex = it && p.exercises[it.exerciseId];
    const load = done && it && ex ? effective(ex.dosage, it.dosage).load : null;
    const c: Check = { item, day, slot, done, at: new Date().toISOString(), ...(load ? { load } : {}) };
    p = { ...p, checks: [...p.checks.filter(x => !(x.item === item && x.day === day && x.slot === slot)), c] };
    if (!trying) queueCheck(p.id, c);
  };
  const recount = (): void => {
    const { done, total } = dayProgress(p, day);
    const b = $('#count');
    if (b) b.textContent = tx('today.count', { n: done, total });
    const bar = $<HTMLElement>('.prog i');
    if (bar) bar.style.width = (total ? (100 * done) / total : 0) + '%';
    const r = $<HTMLButtonElement>('#reset');
    if (r) r.disabled = !done;
    const w = $('.week');
    if (w) w.outerHTML = week(p, day);
    for (const sec of $$('section.ex')) {
      const it = p.items.find(x => x.id === sec.dataset.item);
      if (!it) continue;
      const d = doneSlots(p.checks, it.id, day),
        ex = p.exercises[it.exerciseId]!;
      sec.classList.toggle('done', !isTodo(ex, it) && itemSlots(p, it).every(s => d.has(s)));
    }
  };

  draw();
  const unsync = onSync(n => {
    if (!document.contains(app) || !location.hash.match(/^#?(today=|$)/)) {
      unsync();
      return;
    }
    showPending(n);
  });

  app.onchange = e => {
    const b = e.target as HTMLInputElement;
    const sec = b.closest<HTMLElement>('section.ex');
    if (!b.dataset.slot || !sec) return;
    mark(sec.dataset.item!, b.dataset.slot as Slot, b.checked);
    recount();
  };
  app.onclick = e => {
    const t = e.target as HTMLElement;
    if (t.id === 'healthOk') {
      try {
        localStorage.setItem(HEALTH_OK, new Date().toISOString());
      } catch {}
      t.closest('.health-box')?.remove();
      return;
    }
    if (t.id === 'reset') {
      for (const it of p.items) for (const s of doneSlots(p.checks, it.id, day)) mark(it.id, s, false);
      for (const b of $$<HTMLInputElement>('.checks input')) b.checked = false;
      recount();
      return;
    }
    const go = t.closest<HTMLElement>('[data-go]');
    if (!go) return;
    const it = p.items.find(x => x.id === go.dataset.go),
      ex = it && p.exercises[it.exerciseId];
    if (!it || !ex) return;
    const items = dayGroups(p, day).flatMap(g => g.items),
      after = items[items.findIndex(x => x.id === it.id) + 1];
    openTimer({
      ex,
      itemNote: it.note,
      last: lastLoads(p, it, day),
      next: after ? p.exercises[after.exerciseId]!.name : null,
      dosage: effective(ex.dosage, it.dosage),
      todo: isTodo(ex, it),
      onChange: (f: DosageField, v: number | null) => {
        // The timer's value becomes the program's own dosage for this exercise.
        const own = { ...it.dosage, [f]: v };
        p = { ...p, items: p.items.map(x => (x.id === it.id ? { ...x, dosage: own } : x)) };
        if (!trying) queueDosage(p.id, it.id, own);
        const sec = document.querySelector(`section.ex[data-item="${CSS.escape(it.id)}"]`);
        const now = p.items.find(x => x.id === it.id)!;
        const old = sec?.querySelector('.dose'),
          html = doseChips(ex, now);
        if (old) old.outerHTML = html;
        else sec?.querySelector('.go')?.insertAdjacentHTML('beforebegin', html);
        sec?.classList.toggle('todo', isTodo(ex, now));
        it.dosage = own;
        const est = document.getElementById('est');
        if (est) est.textContent = dayEstimate(p, day);
      },
      onDone: () => {
        // The next box of the day not checked yet gets checked, as on the knee page.
        const d = doneSlots(p.checks, it.id, day),
          next = itemSlots(p, it).find(sl => !d.has(sl));
        if (!next) return tx('timer.allDone', { n: itemSlots(p, it).length });
        mark(it.id, next, true);
        const box = document.querySelector<HTMLInputElement>(`section.ex[data-item="${CSS.escape(it.id)}"] input[data-slot="${next}"]`);
        if (box) box.checked = true;
        recount();
        return tx('timer.checked', { slot: slotName(next) });
      },
    });
  };
  // A new day while the page stays open (the phone on the night table): the boxes start empty.
  const onVis = (): void => {
    if (mine !== opened || !document.contains(document.querySelector('.dayhead'))) {
      document.removeEventListener('visibilitychange', onVis);
      return;
    }
    if (document.visibilityState === 'visible') {
      if (dayKey(new Date()) !== day) draw();
      void refresh();
    }
  };
  document.addEventListener('visibilitychange', onVis);
  if (loaded.offline) toast(tx('offline.shown'));
}
