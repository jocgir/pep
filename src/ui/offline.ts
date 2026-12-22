// What this device keeps so the day works without a network, under the signed-in account:
// - each program as last read (GET /api/programs/:id), so the day's exercises, their images (kept by the service
//   worker) and the timer work offline;
// - the check-offs made here and not yet sent: a queue, sent as soon as the server answers (now, when the network
//   comes back, when the page is shown again). Each carries the device's time: on the server, the latest wins, so
//   check-offs made on two devices offline merge;
// - dosage changes made by the timer offline, sent the same way.
import type { Check, ProgramView } from '../../shared/api.ts';
import type { Dosage } from '../../shared/rules.ts';
import { mergeChecks } from '../../shared/rules.ts';
import { api } from './api.ts';
import { known } from './session.ts';

const key = (what: string): string => `pep:${known()?.account || 'anon'}:${what}`;
const read = <T>(k: string, d: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v == null ? d : (v as T);
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown): void => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

/** A program as last read on this device, with the check-offs not yet sent applied. */
export function keptProgram(id: string): ProgramView | null {
  const p = read<ProgramView | null>(key('program:' + id), null);
  if (!p) return null;
  return { ...p, checks: mergeChecks(p.checks, pendingChecks()) };
}
export function keepProgram(p: ProgramView): void {
  write(key('program:' + p.id), p);
}
export function forgetProgram(id: string): void {
  try {
    localStorage.removeItem(key('program:' + id));
  } catch {}
}

/** The program the day shows by default: the last one opened. */
export const lastProgram = (): string | null => read<string | null>(key('last'), null);
export const setLastProgram = (id: string): void => write(key('last'), id);

/** Reads a program from the server and keeps it; offline (or on a server error), the copy kept here. */
export async function loadProgram(id: string): Promise<{ program: ProgramView; offline: boolean } | null> {
  try {
    const p = await api<ProgramView>('GET', '/programs/' + encodeURIComponent(id));
    // The server's check-offs, with this device's unsent ones over them.
    keepProgram(p);
    return { program: { ...p, checks: mergeChecks(p.checks, pendingChecks()) }, offline: false };
  } catch (e) {
    if ((e as { status?: number }).status && (e as { status: number }).status < 500) {
      forgetProgram(id);
      throw e;
    }
    const p = keptProgram(id);
    return p ? { program: p, offline: true } : null;
  }
}

// ---------- The queue ----------

interface DosageOp {
  program: string;
  item: string;
  dosage: Dosage;
}
const pendingChecks = (): Check[] => read<Check[]>(key('queue:checks'), []);
const pendingDosage = (): DosageOp[] => read<DosageOp[]>(key('queue:dosage'), []);
/** How many changes wait to be sent. */
export const pendingCount = (): number => pendingChecks().length + pendingDosage().length;

/** A check-off made here: kept in the program's copy and queued, then sent. */
export function queueCheck(programId: string, c: Check): void {
  write(key('queue:checks'), mergeChecks(pendingChecks(), [c]));
  const p = read<ProgramView | null>(key('program:' + programId), null);
  if (p) keepProgram({ ...p, checks: mergeChecks(p.checks, [c]) });
  void sync();
}
/** A dosage changed by the timer: kept in the program's copy and queued, then sent. */
export function queueDosage(programId: string, item: string, dosage: Dosage): void {
  write(key('queue:dosage'), [...pendingDosage().filter(o => o.item !== item), { program: programId, item, dosage }]);
  const p = read<ProgramView | null>(key('program:' + programId), null);
  if (p) keepProgram({ ...p, items: p.items.map(it => (it.id === item ? { ...it, dosage } : it)) });
  void sync();
}

let syncing: Promise<void> | null = null,
  again = false;
const listeners = new Set<(pending: number) => void>();
/** Called after each sync with how many changes still wait (to show « offline, 3 to send »). */
export const onSync = (fn: (pending: number) => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Sends what waits. Check-offs go in one request; each is removed from the queue once the server has it. A refusal
 *  (an item deleted since, on another device) drops the change; a network error keeps it for later. */
export function sync(): Promise<void> {
  // A change queued while a sync runs is sent by another one right after.
  if (syncing) {
    again = true;
    return syncing;
  }
  syncing = (async () => {
    if (!known()?.signedIn) return;
    const checks = pendingChecks();
    if (checks.length) {
      try {
        await api('POST', '/checks', { ops: checks });
        // Keep only what was queued while the request ran.
        const sent = new Set(checks.map(c => JSON.stringify(c)));
        write(
          key('queue:checks'),
          pendingChecks().filter(c => !sent.has(JSON.stringify(c))),
        );
      } catch (e) {
        if (!(e as { status?: number }).status || (e as { status: number }).status >= 500) return;
        write(key('queue:checks'), []);
      }
    }
    for (const op of pendingDosage()) {
      try {
        await api('PUT', `/programs/${encodeURIComponent(op.program)}/items/${encodeURIComponent(op.item)}`, { dosage: op.dosage });
      } catch (e) {
        if (!(e as { status?: number }).status || (e as { status: number }).status >= 500) return;
      }
      // Sent (or refused): gone from the queue, unless a newer dosage for the same item was queued meanwhile.
      const same = JSON.stringify(op.dosage);
      write(
        key('queue:dosage'),
        pendingDosage().filter(o => !(o.item === op.item && JSON.stringify(o.dosage) === same)),
      );
    }
  })().finally(() => {
    syncing = null;
    if (again) {
      again = false;
      void sync();
      return;
    }
    for (const fn of listeners) fn(pendingCount());
  });
  return syncing;
}
addEventListener('online', () => {
  void sync();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void sync();
});
