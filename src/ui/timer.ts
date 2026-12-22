// The timer: a full-screen ring that counts down with beeps, the same as on the knee page, for three kinds of dosage
// (shared/rules.ts's timerPlan):
// - held repetitions: 3 seconds to get ready, then hold (a beep at the end), relax, again, for each repetition and
//   each set, with a longer rest between sets;
// - a duration (a plank, a stretch, a qi gong form): a countdown, for each set;
// - counted repetitions (push-ups): the person taps « +1 », the ring fills; rest between sets is timed.
// + and − change the dosage before starting; the change is saved as the program's own dosage (onChange). The screen
// stays on while it runs (Wake Lock), and it works offline: nothing here needs the network.
import { timerPlan, type Dosage, type DosageField, DOSAGE_MAX } from '../../shared/rules.ts';
import { loadStep, loadText } from './units.ts';
import { PACE } from '../../shared/duration.ts';
import { $, esc } from './dom.ts';
import { h, tx } from './lang.ts';
import { formatNumber } from 'descaps-common/i18n';
import { lang } from './lang.ts';

export interface TimerOptions {
  name: string;
  /** The dosage done: the program's own values over the exercise's. */
  dosage: Dosage;
  /** The dosage is still to be set with a professional. */
  todo: boolean;
  /** A value changed with + or −. */
  onChange: (field: DosageField, value: number) => void;
  /** The exercise is done: returns the note to show (« Morning box checked »). */
  onDone: () => string;
}

/** The « get ready » countdown: the same one the session's estimate counts. */
const LEAD = PACE.lead;
type Phase = 'idle' | 'lead' | 'hold' | 'rest' | 'setrest' | 'run' | 'count' | 'done';
const STEP: Partial<Record<DosageField, number>> = { hold: 1, rest: 1, reps: 1, sets: 1, setRest: 5, duration: 5 };

/** Seconds as « 45 » or « 2:05 ». */
const clock = (s: number): string =>
  s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : String(Math.ceil(s));

let ac: AudioContext | null = null;
function beep(f = 880, ms = 180): void {
  try {
    if (ac) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ac.destination);
      g.gain.setValueAtTime(0.3, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
      o.start();
      o.stop(ac.currentTime + ms / 1000);
    }
  } catch {}
  try {
    navigator.vibrate?.(ms);
  } catch {}
}

export function openTimer(o: TimerOptions): void {
  document.getElementById('tm')?.remove();
  const d: Dosage = { ...o.dosage };
  let plan = timerPlan(d);
  let phase: Phase = 'idle',
    rep = 0,
    set = 0,
    t0 = 0,
    dur = 0,
    left = 0,
    paused = false;
  let tick: ReturnType<typeof setInterval> | null = null,
    lock: WakeLockSentinel | null = null;
  const back = document.activeElement as HTMLElement | null;

  const el = document.createElement('div');
  el.id = 'tm';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'tmName');
  el.innerHTML = `<h2 id="tmName">${esc(o.name)}</h2><div id="tmPhase" aria-live="polite"></div>
    <div id="tmRing"><div id="tmNum">0</div></div><div id="tmCount"></div><div class="set" id="tmSet"></div>
    <div class="row" style="justify-content:center"><button type="button" class="main" id="tmGo">${h('timer.start')}</button>
    <button type="button" id="tmPlus" hidden>${h('timer.plusOne')}</button><button type="button" id="tmClose">${h('timer.close')}</button></div>
    <p id="tmNote"></p>`;
  document.body.append(el);
  document.body.style.overflow = 'hidden';

  const LABEL: Record<Phase, string> = {
    idle: tx('timer.ready'),
    lead: tx('timer.lead'),
    hold: tx('timer.hold'),
    rest: tx('timer.rest'),
    setrest: tx('timer.setRest'),
    run: tx('timer.run'),
    count: tx('timer.count'),
    done: tx('timer.done'),
  };
  /** The values + and − change, for this kind of dosage. */
  const fields = (): DosageField[] => {
    const f: DosageField[] =
      plan.mode === 'hold' ? ['hold', 'rest', 'reps', 'sets'] : plan.mode === 'duration' ? ['duration', 'sets'] : ['reps', 'sets'];
    return [...(plan.sets > 1 ? [...f, 'setRest' as const] : f), ...(d.load != null ? ['load' as const] : [])];
  };
  const shown = (f: DosageField): string => {
    if (f === 'load') return loadText(d.load!);
    const v = f === 'setRest' ? plan.setRest : f === 'duration' ? plan.duration : plan[f as 'hold' | 'rest' | 'reps' | 'sets'];
    return f === 'reps' || f === 'sets' ? formatNumber(lang(), v) : f === 'duration' ? clock(v) : tx('timer.seconds', { n: v });
  };
  const drawSet = (): void => {
    $('#tmSet', el).innerHTML = fields()
      .map(
        f =>
          `<div>${h(`timer.field.${f}`)} <button type="button" data-f="${f}" data-d="-1" aria-label="${h('timer.less', { what: tx(`timer.field.${f}`) })}">−</button><output>${esc(shown(f))}</output><button type="button" data-f="${f}" data-d="1" aria-label="${h('timer.more', { what: tx(`timer.field.${f}`) })}">+</button></div>`,
      )
      .join('');
  };
  const drawCount = (): void => {
    const c = $('#tmCount', el);
    const sets = plan.sets > 1 ? ' · ' + tx('timer.setOf', { n: Math.min(set + 1, plan.sets), total: plan.sets }) : '';
    c.innerHTML = plan.mode === 'duration' ? esc(sets.replace(/^ · /, '')) : h('timer.repOf', { n: rep, total: plan.reps }) + esc(sets);
  };
  const draw = (): void => {
    drawCount();
    const ring = $('#tmRing', el),
      num = $('#tmNum', el);
    if (phase === 'count') {
      ring.style.setProperty('--p', String(rep / plan.reps));
      num.textContent = String(rep);
      return;
    }
    const p = phase === 'done' ? 1 : dur ? 1 - left / dur : 0;
    ring.style.setProperty('--p', String(Math.max(0, Math.min(1, p))));
    num.textContent =
      phase === 'done'
        ? '✓'
        : phase === 'idle'
          ? plan.mode === 'hold'
            ? clock(plan.hold)
            : plan.mode === 'duration'
              ? clock(plan.duration)
              : String(plan.reps)
          : clock(left);
  };
  const setPhase = (ph: Phase, sec: number): void => {
    phase = ph;
    dur = sec;
    left = sec;
    t0 = Date.now();
    el.classList.toggle('rest', ph === 'rest' || ph === 'lead' || ph === 'setrest');
    $('#tmPhase', el).textContent = LABEL[ph];
    $('#tmPlus', el).hidden = !(ph === 'count' || ph === 'hold');
    draw();
  };
  const getLock = async (): Promise<void> => {
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch {
      lock = null;
    }
  };
  const relLock = (): void => {
    try {
      void lock?.release();
    } catch {}
    lock = null;
  };
  const stop = (): void => {
    if (tick) clearInterval(tick);
    tick = null;
  };

  const finish = (): void => {
    stop();
    setPhase('done', 0);
    beep(660, 150);
    setTimeout(() => beep(990, 300), 200);
    $('#tmNote', el).textContent = o.onDone();
    $('#tmGo', el).textContent = tx('timer.again');
    $('#tmPlus', el).hidden = true;
    $('#tmSet', el).hidden = false;
    relLock();
  };
  /** A set is over: the next one after a rest, or the end. */
  const endSet = (): void => {
    set++;
    if (set >= plan.sets) {
      finish();
      return;
    }
    rep = 0;
    beep();
    setPhase('setrest', plan.setRest);
  };
  /** The work phase of this kind of dosage. */
  const work = (): void => {
    if (plan.mode === 'hold') setPhase('hold', plan.hold);
    else if (plan.mode === 'duration') setPhase('run', plan.duration);
    else setPhase('count', 0);
  };
  const step = (): void => {
    if (paused || phase === 'count' || phase === 'idle' || phase === 'done') return;
    left = dur - (Date.now() - t0) / 1000;
    if (left > 0) {
      // A small beep each of the last 3 seconds of a pause (or of a duration).
      if (phase !== 'hold' && left <= 3 && Math.ceil(left) !== Math.ceil(left + 0.1)) beep(520, 60);
      draw();
      return;
    }
    if (phase === 'lead' || phase === 'rest' || phase === 'setrest') {
      beep(700, 120);
      work();
      return;
    }
    if (phase === 'hold') {
      rep++;
      beep();
      if (rep >= plan.reps) endSet();
      else setPhase('rest', plan.rest);
      return;
    }
    if (phase === 'run') endSet();
  };
  const plusOne = (): void => {
    if (phase === 'count') {
      rep++;
      beep(880, 80);
      if (rep >= plan.reps) endSet();
      else draw();
      return;
    }
    // During a hold: this repetition is done now.
    if (phase === 'hold') {
      rep++;
      if (rep >= plan.reps) endSet();
      else setPhase('rest', plan.rest);
    }
  };
  const close = (): void => {
    stop();
    relLock();
    el.remove();
    document.body.style.overflow = '';
    removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    back?.focus?.();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  const onVis = (): void => {
    if (document.visibilityState === 'visible' && tick && !lock) void getLock();
  };

  $('#tmGo', el).addEventListener('click', () => {
    try {
      ac = ac || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      void ac.resume?.();
    } catch {}
    if (phase === 'idle' || phase === 'done') {
      rep = 0;
      set = 0;
      paused = false;
      $('#tmSet', el).hidden = true;
      $('#tmNote', el).textContent = plan.mode === 'count' ? tx('timer.countNote') : tx('timer.running');
      setPhase('lead', LEAD);
      stop();
      tick = setInterval(step, 100);
      void getLock();
      $('#tmGo', el).textContent = tx('timer.pause');
      return;
    }
    if (phase === 'count') return;
    if (!paused) {
      paused = true;
      left = dur - (Date.now() - t0) / 1000;
      $('#tmGo', el).textContent = tx('timer.resume');
      $('#tmPhase', el).textContent = tx('timer.paused');
    } else {
      paused = false;
      t0 = Date.now() - (dur - left) * 1000;
      $('#tmGo', el).textContent = tx('timer.pause');
      $('#tmPhase', el).textContent = LABEL[phase];
    }
  });
  $('#tmPlus', el).addEventListener('click', plusOne);
  $('#tmClose', el).addEventListener('click', close);
  $('#tmSet', el).addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-f]');
    if (!b) return;
    const f = b.dataset.f as DosageField,
      step = f === 'load' ? loadStep() : (STEP[f] ?? 1) * (f === 'duration' && plan.duration >= 120 ? 3 : 1);
    const cur =
      f === 'load'
        ? d.load!
        : f === 'setRest'
          ? plan.setRest
          : f === 'duration'
            ? plan.duration
            : plan[f as 'hold' | 'rest' | 'reps' | 'sets'];
    const v = Math.max(1, Math.min(DOSAGE_MAX[f], cur + Number(b.dataset.d) * step));
    d[f] = v;
    plan = timerPlan(d);
    o.onChange(f, v);
    drawSet();
    draw();
    $<HTMLButtonElement>(`#tmSet button[data-f="${f}"][data-d="${b.dataset.d}"]`, el)?.focus();
  });
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);

  drawSet();
  setPhase('idle', 0);
  $('#tmNote', el).textContent = o.todo
    ? tx('timer.todo')
    : plan.mode === 'hold'
      ? tx('timer.holdNote', { rest: plan.rest })
      : plan.mode === 'duration'
        ? tx('timer.durationNote')
        : tx('timer.countNote');
  $<HTMLButtonElement>('#tmGo', el).focus();
}
