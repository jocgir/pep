// The knee page that came before Pep (« Exercices – prothèse du genou », at physio.descaps.ca) kept its settings in
// the browser: the exercises chosen, the positions hidden, their order, the dosage, and each day's boxes. When Pep
// opens on a device that has them (physio.descaps.ca now serves Pep, so the same browser storage), it offers once to
// bring them into a program made from the knee bank (its exercises carry the old page's ids as « genou:<id> »).
// Nothing is removed from the device: the old settings stay where they were.
import type { ItemInput, ProgramView } from '../../shared/api.ts';
import { addDays, dayKey, type Position } from '../../shared/rules.ts';
import { api } from './api.ts';
import { oops, toast } from './dom.ts';
import { h, tx } from './lang.ts';
import { queueCheck } from './offline.ts';

const DONE = 'pep:legacy-done';
const PREFIX = 'genou:';
const GROUPS: Record<string, Position> = { couche: 'lying', assis: 'sitting', debout: 'standing' };
const SLOTS: Record<string, 'morning' | 'noon' | 'evening'> = { Matin: 'morning', Midi: 'noon', Soir: 'evening' };

const read = (k: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
};

/** What the old page left on this device. */
export interface Legacy {
  on: string[] | null;
  groupsOff: string[];
  order: { g: string[]; i: Record<string, string[]> };
  dosage: Record<string, { hold?: number; reps?: number; rest?: number; pd?: number; note?: string }>;
  /** The boxes checked, by day (YYYY-MM-DD): « g2-Matin » … */
  days: Record<string, string[]>;
}
export function readLegacy(): Legacy | null {
  let keys: string[];
  try {
    keys = Object.keys(localStorage).filter(k => k.startsWith('ex-genou-'));
  } catch {
    return null;
  }
  if (!keys.length) return null;
  const days: Legacy['days'] = {};
  for (const k of keys) {
    const m = k.match(/^ex-genou-(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) continue;
    const day = `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
    const v = read(k);
    if (v && typeof v === 'object') days[day] = Object.keys(v).filter(x => (v as Record<string, unknown>)[x]);
  }
  const on = read('ex-genou-actifs'),
    off = read('ex-genou-groupes-off'),
    order = read('ex-genou-ordre') as Legacy['order'] | null,
    dz = read('ex-genou-dosage');
  return {
    on: Array.isArray(on) ? on.map(String) : null,
    groupsOff: Array.isArray(off) ? off.map(String) : [],
    order: { g: Array.isArray(order?.g) ? order.g : [], i: order?.i && typeof order.i === 'object' ? order.i : {} },
    dosage: dz && typeof dz === 'object' ? (dz as Legacy['dosage']) : {},
    days,
  };
}
/** The old settings are on this device and were neither taken nor declined. */
export const legacyWaiting = (): boolean => {
  try {
    return !localStorage.getItem(DONE) && !!readLegacy();
  } catch {
    return false;
  }
};
const settle = (): void => {
  try {
    localStorage.setItem(DONE, new Date().toISOString());
  } catch {}
};

/** The program's items with the old page's choices, order, dosage and notes; and its positions. */
export function applyLegacy(p: ProgramView, old: Legacy): { items: ItemInput[]; positionOrder: Position[]; positionsOff: Position[] } {
  const keyOf = (exId: string): string | null => {
    const k = p.exercises[exId]?.extKey;
    return k?.startsWith(PREFIX) ? k.slice(PREFIX.length) : null;
  };
  const rank = (exId: string): number => {
    const k = keyOf(exId);
    if (!k) return 1e6;
    for (const list of Object.values(old.order.i)) {
      const i = Array.isArray(list) ? list.indexOf(k) : -1;
      if (i >= 0) return i;
    }
    return 1e3;
  };
  // A stable sort: exercises the old page did not order keep their place.
  const items = p.items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => rank(a.it.exerciseId) - rank(b.it.exerciseId) || a.i - b.i)
    .map(({ it }) => {
      const k = keyOf(it.exerciseId);
      const base: ItemInput = {
        id: it.id,
        exerciseId: it.exerciseId,
        active: it.active,
        dosage: it.dosage,
        note: it.note,
        slots: it.slots,
        days: it.days,
      };
      if (!k) return base;
      const dz = old.dosage[k] || {};
      const note = [dz.pd ? tx('legacy.perDay', { n: dz.pd }) : '', dz.note || ''].filter(Boolean).join(' · ') || it.note;
      return {
        ...base,
        active: old.on ? old.on.includes(k) : it.active,
        dosage: {
          ...it.dosage,
          ...(dz.reps ? { reps: dz.reps } : {}),
          ...(dz.hold ? { hold: dz.hold } : {}),
          ...(dz.rest ? { rest: dz.rest } : {}),
        },
        note,
      };
    });
  const order = old.order.g.map(g => GROUPS[g]).filter((x): x is Position => !!x);
  return {
    items,
    positionOrder: [...new Set([...order, ...p.positionOrder])],
    positionsOff: old.groupsOff.map(g => GROUPS[g]).filter((x): x is Position => !!x),
  };
}

/** Offers to bring the old settings into this program, if it is made from the knee bank and they wait on this device. */
export async function legacyBanner(el: HTMLElement | null, p: ProgramView, done: () => void): Promise<void> {
  if (!el || !legacyWaiting()) return;
  if (!Object.values(p.exercises).some(e => e.extKey?.startsWith(PREFIX))) return;
  const old = readLegacy()!;
  const chosen = old.on?.length ?? 0,
    boxes = Object.values(old.days).reduce((n, d) => n + d.length, 0);
  el.innerHTML = `<div class="notice"><p style="margin:0 0 10px">${h('legacy.offer', { chosen, boxes })}</p>
    <div class="row"><button type="button" class="btn sm" id="legacyYes">${h('legacy.yes')}</button><button type="button" class="btn sm ghost" id="legacyNo">${h('legacy.no')}</button></div></div>`;
  el.querySelector('#legacyNo')!.addEventListener('click', () => {
    settle();
    el.innerHTML = '';
  });
  el.querySelector('#legacyYes')!.addEventListener('click', async () => {
    try {
      const a = applyLegacy(p, old);
      await api('PUT', '/programs/' + encodeURIComponent(p.id), a);
      // The boxes of the last weeks, as checked on that day.
      const items = new Map(p.items.map(it => [p.exercises[it.exerciseId]?.extKey?.slice(PREFIX.length), it.id]));
      const since = addDays(dayKey(new Date()), -27);
      for (const [day, list] of Object.entries(old.days)) {
        if (day < since) continue;
        for (const k of list) {
          const m = k.match(/^(.+)-(Matin|Midi|Soir)$/),
            item = m && items.get(m[1]!);
          if (item) queueCheck(p.id, { item, day, slot: SLOTS[m[2]!]!, done: true, at: new Date(day + 'T12:00:00').toISOString() });
        }
      }
      settle();
      toast(tx('legacy.done'));
      done();
    } catch (e) {
      oops(e);
    }
  });
}
