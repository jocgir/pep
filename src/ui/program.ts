// Configuring a program (#program=<id>[&tab=…]): the knee page's « Configurer », for any program, in four tabs:
//   1. Exercises: by position, a switch per position (hiding it keeps its choices) and per exercise; « Add exercises »
//      picks from the account's banks.
//   2. Order: the positions, then the exercises of each, with ↑ and ↓.
//   3. Dosage: each chosen exercise's own repetitions, hold, rest, sets, rest between sets or duration (empty: the
//      exercise's), how long it takes, a note, and when it is done (its own slots and days, or the program's).
//   4. Settings: the name, notes shown under the day, the slots of the day and the days of the week; whom it is shared
//      with (members of the account's descaps groups read it and may copy it); deleting.
// Above the tabs, how long each slot's session takes and the week's total (shared/duration.ts), kept up to date.
// A program shared with the account is shown read only (its exercises, their dosage, when they are done), to copy.
// Every change is saved at once (PUT /api/programs/:id with the settings and all the items, in order).
import type { BankSummary, BankView, ExerciseView, HomeView, ItemView, ProgramView, SessionView } from '../../shared/api.ts';
import {
  DOSAGE_FIELDS,
  GOALS,
  POSITIONS,
  SLOTS,
  dosageValue,
  effective,
  emptyDosage,
  goalDosage,
  hasOwn,
  isGoal,
  type DosageField,
  type Position,
  type Slot,
} from '../../shared/rules.ts';
import { loadInput, readLoad, unit } from './units.ts';
const GOAL_KEYS = Object.keys(GOALS) as (keyof typeof GOALS)[];
import { $, $$, app, esc, oops, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { go } from './nav.ts';
import { h, tx } from './lang.ts';
import { keepProgram, forgetProgram } from './offline.ts';
import { posName, slotName, thumb, dayNames, weekOrder, credit, exerciseCard, daysText, notes, originalNote } from './show.ts';
import { sharePicker } from './share.ts';
import { grip, onSort } from './drag.ts';
import { copyAndOpen } from './bank.ts';
import { exerciseSeconds } from '../../shared/duration.ts';
import { durationText, weekEstimate } from './duration.ts';

type Tab = 'sel' | 'ord' | 'dos' | 'set' | 'add';
const TABS = ['sel', 'ord', 'dos', 'set'] as const;

export async function viewProgram(s: SessionView, id: string, tab0: string | null): Promise<void> {
  if (isOffline()) {
    fatal(tx('offline.needed'), navLinks(s, 'programs'));
    return;
  }
  let p: ProgramView;
  try {
    p = await api<ProgramView>('GET', '/programs/' + encodeURIComponent(id));
  } catch (e) {
    fatal((e as Error).message, navLinks(s, 'programs'));
    return;
  }
  if (!p.mine) {
    readOnly(s, p);
    return;
  }
  // Shown translated to its owner: its settings show, and save, the texts as written.
  const orig = p.original;
  if (orig) {
    p.name = orig.texts.name ?? p.name;
    p.description = orig.texts.description ?? null;
  }
  let tab: Tab = (['sel', 'ord', 'dos', 'set', 'add'] as Tab[]).includes(tab0 as Tab) ? (tab0 as Tab) : 'sel';
  let banks: BankSummary[] | null = null,
    bank: BankView | null = null;

  // ---------- Saving ----------
  let timer: ReturnType<typeof setTimeout> | undefined,
    saving: Promise<void> = Promise.resolve();
  const body = () => ({
    name: p.name,
    description: p.description,
    slots: p.slots,
    days: p.days,
    positionOrder: p.positionOrder,
    positionsOff: p.positionsOff,
    items: p.items.map(it => ({
      id: it.id,
      exerciseId: it.exerciseId,
      active: it.active,
      dosage: it.dosage,
      note: it.note,
      slots: it.slots,
      days: it.days,
    })),
  });
  /** Saves now (a switch, a move) or soon (typing). Items added get their id from the server's answer. */
  const save = (soon = false): void => {
    drawEst();
    clearTimeout(timer);
    const run = (): void => {
      saving = saving.then(async () => {
        try {
          await api('PUT', '/programs/' + encodeURIComponent(p.id), body());
          const fresh = await api<ProgramView>('GET', '/programs/' + encodeURIComponent(p.id));
          // Keep what is on screen; take the ids of new items.
          p.items = p.items.map(it => ({ ...it, id: fresh.items.find(f => f.exerciseId === it.exerciseId)?.id ?? it.id }));
          keepProgram(fresh);
        } catch (e) {
          oops(e);
        }
      });
    };
    if (soon) timer = setTimeout(run, 500);
    else run();
  };

  // ---------- Helpers ----------
  const ex = (it: ItemView): ExerciseView => p.exercises[it.exerciseId]!;
  const byPos = (pos: Position): ItemView[] => p.items.filter(it => p.exercises[it.exerciseId]?.position === pos);
  const posOn = (pos: Position): boolean => !p.positionsOff.includes(pos);
  const sw = (attr: string, val: string, on: boolean, label: string): string =>
    `<label class="sw"><input type="checkbox" role="switch" ${attr}="${esc(val)}" ${on ? 'checked' : ''} aria-label="${esc(label)}"></label>`;
  const nm = (e: ExerciseView): string =>
    `<span class="nm"><b>${esc(e.name)}</b>${e.source ? `<small>${esc(e.source)}</small>` : ''}</span>`;
  const mv = (label: string): string => grip(tx('config.move', { what: label }));
  const used = (): Position[] => p.positionOrder.filter(pos => byPos(pos).length);
  const picks = (name: string, opts: [string, string][], on: string[]): string =>
    `<div class="picks">${opts.map(([v, l]) => `<label class="pick"><input type="checkbox" data-${name}="${esc(v)}" ${on.includes(v) ? 'checked' : ''}>${esc(l)}</label>`).join('')}</div>`;
  /** How long each slot's session takes, and the week's total. */
  const drawEst = (): void => {
    const t = weekEstimate(p),
      el = document.getElementById('est');
    if (el) el.textContent = t ? tx('duration.estimate', { d: t }) : '';
  };
  /** How long an exercise takes, at the dosage set here. */
  const exEst = (it: ItemView): string => durationText(exerciseSeconds(effective(ex(it).dosage, it.dosage)));
  const dayOpts = (): [string, string][] => {
    const n = dayNames('short');
    return weekOrder().map(d => [String(d), n[d]!]);
  };

  // ---------- The tabs ----------
  const sel = (): string => `<p class="intro">${h('config.selIntro')}</p>
    ${
      used()
        .map(pos => {
          const its = byPos(pos);
          return `<div class="grp${posOn(pos) ? '' : ' off'}">
      <div class="grpH"><span class="nm">${esc(posName(pos))} <small>${h('config.chosenOf', { n: its.filter(i => i.active).length, total: its.length })}</small></span>${sw('data-pos', pos, posOn(pos), posName(pos))}</div>
      ${posOn(pos) ? its.map(it => `<div class="it${it.active ? '' : ' off'}">${thumb(ex(it))}${nm(ex(it))}${sw('data-on', it.exerciseId, it.active, ex(it).name)}</div>`).join('') : ''}
    </div>`;
        })
        .join('') || `<p class="empty">${h('config.empty')}</p>`
    }
    <div class="foot"><button type="button" class="btn" data-tab="add">${h('config.add')}</button>${p.items.length ? `<button type="button" class="btn ghost" id="allOn">${h('config.all')}</button>` : ''}</div>`;

  const ord = (): string => {
    const ps = used();
    return `<p class="intro">${h('config.ordIntro')}</p>
    <div data-sort="groups">${ps
      .map(pos => {
        const its = byPos(pos).filter(i => i.active);
        return `<div class="grp${posOn(pos) ? '' : ' off'}" data-key="${pos}" data-sort="items:${pos}">
      <div class="grpH">${mv(posName(pos))}<span class="nm">${esc(posName(pos))} <small>${posOn(pos) ? h('config.count', { n: its.length }) : h('config.hidden')}</small></span></div>
      ${posOn(pos) ? its.map(it => `<div class="it" data-key="${esc(it.exerciseId)}">${mv(ex(it).name)}${thumb(ex(it))}${nm(ex(it))}</div>`).join('') : ''}
    </div>`;
      })
      .join('')}</div>${ps.length ? '' : `<p class="empty">${h('config.empty')}</p>`}`;
  };

  /** A dosage field of an item: its own value, the exercise's as placeholder; a load in the person's unit. */
  const doseInput = (f: DosageField, it: ItemView, e: ExerciseView): string =>
    f === 'load'
      ? `<label>${h('config.field.load', { unit: unit() })}<input type="number" inputmode="decimal" min="0" step="any" data-f="load" value="${loadInput(it.dosage.load)}" placeholder="${e.dosage.load != null ? esc(loadInput(e.dosage.load)) : '–'}"></label>`
      : `<label>${h(`config.field.${f}` as const)}<input type="number" inputmode="numeric" min="1" data-f="${f}" value="${it.dosage[f] ?? ''}" placeholder="${e.dosage[f] != null ? esc(String(e.dosage[f])) : '–'}"></label>`;
  const dos = (): string => {
    const its = used()
      .filter(posOn)
      .flatMap(pos => byPos(pos).filter(i => i.active));
    return `<p class="intro">${h('config.dosIntro')}</p>
    ${
      its
        .map(it => {
          const e = ex(it);
          return `<div class="grp"><div class="dzRow" data-item="${esc(it.exerciseId)}"><div class="it">${thumb(e)}${nm(e)}<small class="tag" data-est title="${h('duration.exercise')}">${esc(exEst(it))}</small></div>
      <div class="dz">${DOSAGE_FIELDS.map(f => doseInput(f, it, e)).join('')}
        <label>${h('goal.title')}<select data-goal><option value="">–</option>${GOAL_KEYS.map(g => `<option value="${g}">${h(`goal.${g}` as const)}</option>`).join('')}</select></label>
        <label class="wide">${h('config.note')}<input type="text" maxlength="200" data-f="note" value="${esc(it.note ?? '')}" placeholder="${h('config.notePlaceholder')}"></label>
        ${hasOwn(it.dosage) ? `<button type="button" class="link" data-reset="${esc(it.exerciseId)}">${h('config.resetDose')}</button>` : ''}</div>
      ${e.doseNote || e.doseTodo ? `<p class="hint">${esc(e.doseNote ?? '')}${e.doseTodo ? ' ' + h('dose.todo') : ''}</p>` : ''}
      <details class="mt"><summary>${h('config.when')} : ${esc(whenText(it))}</summary>
        <p class="hint">${h('config.whenHint')}</p>
        ${picks(
          'islot',
          SLOTS.map(sl => [sl, slotName(sl)]),
          it.slots ?? p.slots,
        )}
        <div class="mt">${picks('iday', dayOpts(), (it.days ?? p.days).map(String))}</div></details>
    </div></div>`;
        })
        .join('') || `<p class="empty">${h('config.noneChosen')}</p>`
    }`;
  };

  const set =
    (): string => `${originalNote(orig)}<label class="f" for="pname">${h('config.name')}</label><input type="text" id="pname" maxlength="120" value="${esc(p.name)}">
    <label class="f" for="pdesc">${h('config.notes')}</label><textarea id="pdesc" maxlength="2000" rows="5">${esc(p.description ?? '')}</textarea><p class="hint">${h('config.notesHint')}</p>
    <label class="f">${h('config.slots')}</label>${picks(
      'pslot',
      SLOTS.map(sl => [sl, slotName(sl)]),
      p.slots,
    )}
    <label class="f">${h('config.days')}</label>${picks('pday', dayOpts(), p.days.map(String))}
    <h2 class="mt">${h('share.title')}</h2><p class="hint">${h('share.programHint')}</p>
    ${sharePicker('progShare', p.shares, async shares => {
      await api('PUT', '/programs/' + encodeURIComponent(p.id), { shares });
      p.shares = shares.map(x => ({ ...x, name: '', group: '' }));
    })}
    <details class="danger"><summary>${h('config.delete')}</summary><p class="hint">${h('config.deleteHint')}</p><button type="button" class="btn danger" id="del">${h('config.deleteNow')}</button></details>`;

  const add = (): string => {
    if (!banks) {
      void api<HomeView>('GET', '/home').then(v => {
        banks = v.banks;
        if (banks.length === 1) void openBank(banks[0]!.id);
        else drawBody();
      }, oops);
      return `<p>…</p>`;
    }
    if (!banks.length)
      return `<p class="empty">${h('config.noBank')}</p><p><a class="btn" href="#banks">${h('nav.banks')}</a> <a class="btn ghost" href="#import">${h('import.title')}</a></p>`;
    const inProg = new Set(p.items.map(it => it.exerciseId));
    return `<p class="intro">${h('config.addIntro')}</p><div class="picks">${banks.map(b => `<button type="button" class="pick" data-bank="${esc(b.id)}" aria-pressed="${bank?.id === b.id}">${esc(b.name)} (${b.count})</button>`).join('')}</div>
      ${
        bank
          ? `<div class="grp mt">${bank.exercises.map(e => `<div class="it">${thumb(e)}${nm(e)}<small class="tag">${esc(posName(e.position))}</small>${sw('data-add', e.id, inProg.has(e.id), e.name)}</div>`).join('') || `<p class="empty" style="padding:10px 14px">${h('config.bankEmpty')}</p>`}</div>
        <div class="foot"><button type="button" class="btn ghost" id="addAll">${h('config.addAll')}</button></div>`
          : ''
      }
      <div class="foot"><button type="button" class="btn" data-tab="sel">${h('config.done')}</button></div>`;
  };
  const whenText = (it: ItemView): string => {
    const sl = (it.slots ?? p.slots).map(slotName).join(', '),
      d = it.days ?? p.days;
    return d.length === 7
      ? sl
      : `${sl} · ${dayNames('short')
          .filter((_, i) => d.includes(i))
          .join(', ')}`;
  };
  const openBank = async (bid: string): Promise<void> => {
    try {
      bank = await api<BankView>('GET', '/banks/' + encodeURIComponent(bid));
      drawBody();
    } catch (e) {
      oops(e);
    }
  };

  const BODY: Record<Tab, () => string> = { sel, ord, dos, set, add };
  const drawBody = (focus?: string): void => {
    $('#cfgBody').innerHTML = BODY[tab]();
    drawEst();
    for (const b of $$('[role=tab]'))
      b.setAttribute('aria-selected', String(b.dataset.tab === tab || (tab === 'add' && b.dataset.tab === 'sel')));
    if (focus) {
      const el = $<HTMLElement>(focus);
      if (el && !(el as HTMLButtonElement).disabled) el.focus();
      else $<HTMLElement>(focus.replace(/data-d="(-?1)"/, (_, d) => `data-d="${d === '1' ? '-1' : '1'}"`))?.focus();
    }
  };

  app.innerHTML =
    top(navLinks(s, 'programs')) +
    `<main class="wrap narrow"><div class="row between"><h1 id="ptitle">${esc(p.name)}</h1>
      <a class="btn" href="#today=${esc(p.id)}">${h('config.toDay')}</a></div>${credit(p)}
    <p class="hint" id="est" title="${h('duration.hint')}"></p>
    <div class="tabs" role="tablist">${TABS.map((t, i) => `<button type="button" role="tab" data-tab="${t}" aria-selected="false">${i + 1}. ${h(`config.tab.${t}` as const)}</button>`).join('')}</div>
    <div id="cfgBody" role="tabpanel"></div></main>${footer()}`;
  title(p.name);
  drawBody();

  // ---------- Changes ----------
  // Dragged into a new order. Positions: those shown first, the others after. Exercises: the chosen ones of that
  // position take the new order; the others keep their places (as on the knee page).
  onSort('groups', keys => {
    const order = keys as Position[];
    p.positionOrder = [...order, ...POSITIONS.filter(x => !order.includes(x))];
    save();
  });
  onSort('items', (keys, name) => {
    const pos = name.split(':')[1] as Position;
    const moved = keys.map(k => p.items.find(x => x.exerciseId === k)!);
    let k = 0;
    p.items = p.items.map(x => (p.exercises[x.exerciseId]?.position === pos && x.active ? moved[k++]! : x));
    save();
  });
  app.onclick = async e => {
    const t = e.target as HTMLElement;
    const tb = t.closest<HTMLElement>('[data-tab]');
    if (tb) {
      tab = tb.dataset.tab as Tab;
      drawBody();
      history.replaceState(null, '', `#program=${encodeURIComponent(p.id)}&tab=${tab}`);
      return;
    }
    const bk = t.closest<HTMLElement>('[data-bank]');
    if (bk) {
      await openBank(bk.dataset.bank!);
      return;
    }
    if (t.id === 'allOn') {
      p.items.forEach(it => {
        it.active = true;
      });
      p.positionsOff = [];
      save();
      drawBody();
      return;
    }
    if (t.id === 'addAll' && bank) {
      const have = new Set(p.items.map(it => it.exerciseId));
      for (const e2 of bank.exercises)
        if (!have.has(e2.id)) {
          p.exercises[e2.id] = e2;
          p.items.push(newItem(e2.id));
        }
      save();
      drawBody();
      return;
    }
    const r = t.closest<HTMLElement>('[data-reset]');
    if (r) {
      const it = p.items.find(x => x.exerciseId === r.dataset.reset)!;
      for (const f of DOSAGE_FIELDS) it.dosage[f] = null;
      save();
      drawBody(`.dzRow[data-item="${CSS.escape(it.exerciseId)}"] [data-f="reps"]`);
      return;
    }
    if (t.id === 'del') {
      if (!confirm(tx('config.deleteConfirm', { name: p.name }))) return;
      try {
        await api('DELETE', '/programs/' + encodeURIComponent(p.id));
        forgetProgram(p.id);
        toast(tx('config.deleted'));
        go('programs');
      } catch (err) {
        oops(err);
      }
    }
  };
  const newItem = (exerciseId: string): ItemView => ({
    id: '',
    exerciseId,
    active: true,
    dosage: emptyDosage(),
    note: null,
    slots: null,
    days: null,
  });
  app.onchange = e => {
    const i = e.target as HTMLInputElement,
      d = i.dataset;
    // A goal: its repetitions, sets and rest between sets become the item's own (the select then shows none again).
    if (d.goal !== undefined) {
      const row = i.closest<HTMLElement>('.dzRow')!,
        it = p.items.find(x => x.exerciseId === row.dataset.item)!;
      if (isGoal(i.value)) {
        it.dosage = goalDosage(it.dosage, i.value);
        save();
        drawBody(`.dzRow[data-item="${CSS.escape(it.exerciseId)}"] [data-goal]`);
        toast(tx(`goal.${i.value}.hint` as const));
      }
      return;
    }
    if (d.pos) {
      const pos = d.pos as Position;
      p.positionsOff = i.checked ? p.positionsOff.filter(x => x !== pos) : [...new Set([...p.positionsOff, pos])];
      save();
      drawBody(`[data-pos="${pos}"]`);
      return;
    }
    if (d.on) {
      const it = p.items.find(x => x.exerciseId === d.on);
      if (it) {
        it.active = i.checked;
        save();
        drawBody(`[data-on="${CSS.escape(it.exerciseId)}"]`);
      }
      return;
    }
    if (d.add) {
      const e2 = bank?.exercises.find(x => x.id === d.add);
      if (!e2) return;
      if (i.checked) {
        p.exercises[e2.id] = e2;
        p.items.push(newItem(e2.id));
      } else p.items = p.items.filter(x => x.exerciseId !== e2.id);
      save();
      return;
    }
    if (d.islot || d.iday) {
      const row = i.closest<HTMLElement>('.dzRow')!,
        it = p.items.find(x => x.exerciseId === row.dataset.item)!;
      if (d.islot) {
        const on = $$<HTMLInputElement>('[data-islot]', row)
          .filter(x => x.checked)
          .map(x => x.dataset.islot as Slot);
        it.slots = !on.length || (on.length === p.slots.length && on.every(x => p.slots.includes(x))) ? null : on;
        if (!on.length) i.checked = true;
      } else {
        const on = $$<HTMLInputElement>('[data-iday]', row)
          .filter(x => x.checked)
          .map(x => Number(x.dataset.iday));
        it.days = !on.length || (on.length === p.days.length && on.every(x => p.days.includes(x))) ? null : on.sort();
        if (!on.length) i.checked = true;
      }
      row.querySelector('summary')!.textContent = `${tx('config.when')} : ${whenText(it)}`;
      save();
      return;
    }
    if (d.pslot) {
      const on = $$<HTMLInputElement>('[data-pslot]')
        .filter(x => x.checked)
        .map(x => x.dataset.pslot as Slot);
      if (!on.length) {
        i.checked = true;
        toast(tx('config.oneSlot'));
        return;
      }
      p.slots = on;
      save();
      return;
    }
    if (d.pday) {
      const on = $$<HTMLInputElement>('[data-pday]')
        .filter(x => x.checked)
        .map(x => Number(x.dataset.pday))
        .sort();
      if (!on.length) {
        i.checked = true;
        toast(tx('config.oneDay'));
        return;
      }
      p.days = on;
      save();
      return;
    }
  };
  app.oninput = e => {
    const i = e.target as HTMLInputElement;
    if (i.id === 'pname') {
      const v = i.value.trim();
      if (v) {
        p.name = v;
        $('#ptitle').textContent = v;
        title(v);
        save(true);
      }
      return;
    }
    if (i.id === 'pdesc') {
      p.description = i.value.trim() || null;
      save(true);
      return;
    }
    const f = i.dataset.f;
    if (!f) return;
    const row = i.closest<HTMLElement>('.dzRow')!,
      it = p.items.find(x => x.exerciseId === row.dataset.item)!;
    if (f === 'note') it.note = i.value.trim() || null;
    else if (f === 'load') {
      if (i.value !== '' && readLoad(i.value) == null) return;
      it.dosage.load = readLoad(i.value);
    } else {
      if (i.value !== '' && dosageValue(f as DosageField, i.value) == null) return;
      it.dosage[f as DosageField] = dosageValue(f as DosageField, i.value);
    }
    const est = row.querySelector('[data-est]');
    if (est) est.textContent = exEst(it);
    if (hasOwn(it.dosage) && !row.querySelector('[data-reset]'))
      row
        .querySelector('.dz')!
        .insertAdjacentHTML(
          'beforeend',
          `<button type="button" class="link" data-reset="${esc(it.exerciseId)}">${h('config.resetDose')}</button>`,
        );
    save(true);
  };
}

/** A program shared with the account: what is done and when, read only, to copy. */
function readOnly(s: SessionView, p: ProgramView): void {
  const items = p.items.filter(it => it.active && p.exercises[it.exerciseId]);
  const groups = p.positionOrder
    .filter(pos => !p.positionsOff.includes(pos))
    .map(pos => ({ pos, its: items.filter(it => p.exercises[it.exerciseId]!.position === pos) }))
    .filter(g => g.its.length);
  app.innerHTML =
    top(navLinks(s, 'programs')) +
    `<main class="wrap">
    <p><a href="#programs">← ${h('nav.programs')}</a></p>
    <h1>${esc(p.name)}</h1>${credit(p)}
    <p class="hint">${esc(p.slots.map(slotName).join(' · '))} — ${esc(daysText(p.days))}</p>
    ${p.description ? `<div class="hint">${notes(p.description)}</div>` : ''}
    <div class="row mt"><button type="button" class="btn" id="copy">${h('copy.program')}</button></div><p class="hint">${h('copy.programHint')}</p>
    ${groups.map(g => `<h2 class="pos">${esc(posName(g.pos))}</h2>${g.its.map(it => exerciseCard(p.exercises[it.exerciseId]!, it)).join('')}`).join('') || `<p class="empty">${h('config.noneChosen')}</p>`}
  </main>${footer()}`;
  title(p.name);
  app.onclick = e => {
    if ((e.target as HTMLElement).id === 'copy') void copyAndOpen('programs', p.id, false);
  };
}
