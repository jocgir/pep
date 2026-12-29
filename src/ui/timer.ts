// The timer: a full-screen ring that counts down with beeps, the same as on the knee page, for three kinds of dosage
// (shared/rules.ts's timerPlan):
// - held repetitions: 3 seconds to get ready, then hold (a beep at the end), relax, again, for each repetition and
//   each set, with a longer rest between sets;
// - a duration (a plank, a stretch, a qi gong form): a countdown, for each set;
// - counted repetitions (push-ups): the person taps « +1 », the ring fills; rest between sets is timed.
// + and − change the dosage before starting; the change is saved as the program's own dosage (onChange). The load is
// also typed; it is offered even when none is given yet, on the exercises that can take one (takesLoad).
// Before starting, it explains the exercise: its pictures, how it is done, the dosage and the loads used before. While
// it runs, the picture follows the phase (frames.ts), and « How to » pauses and brings the explanation back; during the
// rest between sets, both are shown with what comes next.
// The screen stays on while it runs (Wake Lock), and it works offline: nothing here needs the network.
import { stepLoad, timerPlan, type Dosage, type DosageField, DOSAGE_MAX } from '../../shared/rules.ts';
import { takesLoad } from '../../shared/tags.ts';
import { loadInput, loadStep, readLoad, unit } from './units.ts';
import { PACE } from '../../shared/duration.ts';
import type { ExerciseView } from '../../shared/api.ts';
import { phaseFrames, type Phase } from './frames.ts';
import { howTo, picturesFor, somePictures } from './show.ts';
import { $, esc } from './dom.ts';
import { h, tx } from './lang.ts';
import { formatNumber } from 'descaps-common/i18n';
import { lang } from './lang.ts';

export interface TimerOptions {
  ex: ExerciseView;
  /** The program's own note for this exercise. */
  itemNote: string | null;
  /** The loads used before, ready to show, or ''. */
  last: string;
  /** The day's exercise after this one. */
  next: string | null;
  /** The dosage done: the program's own values over the exercise's. */
  dosage: Dosage;
  /** The dosage is still to be set with a professional. */
  todo: boolean;
  /** A value changed with + or −, or a load typed (null: no load any more). */
  onChange: (field: DosageField, value: number | null) => void;
  /** The exercise is done: returns the note to show (« Morning box checked »). */
  onDone: () => string;
}

/** The « get ready » countdown: the same one the session's estimate counts. */
const LEAD = PACE.lead;
/** What the screen is for, in each phase: its layout in style.css. */
const VIEW: Record<Phase, 'before' | 'work' | 'pause' | 'done'> = {
  idle: 'before',
  lead: 'work',
  hold: 'work',
  rest: 'work',
  setrest: 'pause',
  run: 'work',
  count: 'work',
  done: 'done',
};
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
    paused = false,
    /** « How to » is open, and it is what paused the timer. */
    helping = false,
    held = false;
  let tick: ReturnType<typeof setInterval> | null = null,
    lock: WakeLockSentinel | null = null;
  const back = document.activeElement as HTMLElement | null;

  const el = document.createElement('div');
  el.id = 'tm';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'tmName');
  const { ex } = o,
    imgs = picturesFor(ex.images),
    how = howTo(ex);
  el.innerHTML = `<header><h2 id="tmName">${esc(ex.name)}</h2><button type="button" id="tmClose">${h('timer.close')}</button></header>
    <div class="tmBody"><div id="tmPic"></div><div class="tmMain">
      <div class="tmClock"><div id="tmPhase" aria-live="polite"></div><div id="tmRing"><div id="tmNum">0</div></div><div id="tmCount"></div></div>
      <div id="tmHow">${how}${[ex.doseNote, o.itemNote].map(x => (x ? `<p class="cap">${esc(x)}</p>` : '')).join('')}${ex.videoUrl ? `<p><a href="${esc(ex.videoUrl)}" target="_blank" rel="noopener">${h('today.video')}</a></p>` : ''}</div>
      <div class="set" id="tmSet"></div><div id="tmLast">${o.last}</div><p id="tmNote"></p>
      ${o.next ? `<p id="tmNext">${h('timer.next', { name: o.next })}</p>` : ''}</div></div>
    <div class="tmBar"><button type="button" id="tmHelp" aria-expanded="false" aria-controls="tmHow">${h('timer.how')}</button>
      <button type="button" class="main" id="tmGo">${h('timer.start')}</button><button type="button" id="tmSkip">${h('timer.skip')}</button>
      <button type="button" class="main" id="tmPlus" hidden>${h('timer.plusOne')}</button></div>`;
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
    return [...(plan.sets > 1 ? [...f, 'setRest' as const] : f), ...(d.load != null || takesLoad(ex.tags) ? ['load' as const] : [])];
  };
  const shown = (f: Exclude<DosageField, 'load'>): string => {
    const v = f === 'setRest' ? plan.setRest : f === 'duration' ? plan.duration : plan[f];
    return f === 'reps' || f === 'sets' ? formatNumber(lang(), v) : f === 'duration' ? clock(v) : tx('timer.seconds', { n: v });
  };
  const drawSet = (): void => {
    $('#tmSet', el).innerHTML = fields()
      .map(
        f =>
          `<div>${f === 'load' ? h('config.field.load', { unit: unit() }) : h(`timer.field.${f}`)} <button type="button" data-f="${f}" data-d="-1" aria-label="${h('timer.less', { what: tx(`timer.field.${f}`) })}">−</button>${f === 'load' ? `<input type="number" inputmode="decimal" min="0" step="any" id="tmLoad" value="${loadInput(d.load)}" placeholder="–" aria-label="${h('config.field.load', { unit: unit() })}">` : `<output>${esc(shown(f))}</output>`}<button type="button" data-f="${f}" data-d="1" aria-label="${h('timer.more', { what: tx(`timer.field.${f}`) })}">+</button></div>`,
      )
      .join('');
  };
  /** The load, changed with + or − or typed: kept, and shown in its field. */
  const setLoad = (v: number | null): void => {
    d.load = v;
    o.onChange('load', v);
    $<HTMLInputElement>('#tmLoad', el).value = loadInput(v);
  };
  const drawCount = (): void => {
    const c = $('#tmCount', el);
    if (phase === 'setrest') {
      c.textContent = tx('timer.nextSet', { n: set + 1, total: plan.sets });
      return;
    }
    const sets = plan.sets > 1 ? tx('timer.setOf', { n: Math.min(set + 1, plan.sets), total: plan.sets }) : '';
    // While holding, the repetition being done; else those done.
    const n = phase === 'hold' ? rep + 1 : rep;
    c.innerHTML =
      (plan.mode === 'duration' ? '' : `<span>${h('timer.repOf', { n, total: plan.reps })}</span>`) + (sets && `<span>${esc(sets)}</span>`);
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
  /** The pictures of the phase; the same ones are left as they are, turning. */
  let framed = '';
  const drawPic = (): void => {
    const now = phaseFrames(imgs, phase),
      key = now.map(i => i.id).join();
    if (key === framed) return;
    framed = key;
    $('#tmPic', el).innerHTML = somePictures(ex, now, imgs);
  };
  const setPhase = (ph: Phase, sec: number): void => {
    phase = ph;
    dur = sec;
    left = sec;
    t0 = Date.now();
    el.classList.toggle('rest', ph === 'rest' || ph === 'lead' || ph === 'setrest');
    $('#tmPhase', el).textContent = LABEL[ph];
    el.dataset.view = VIEW[ph];
    if (helping && VIEW[ph] !== 'work') help(false);
    // With held repetitions, « +1 » keeps its place while it does not apply: the other buttons do not move.
    const plus = $('#tmPlus', el);
    plus.hidden = VIEW[ph] !== 'work' || plan.mode === 'duration' || (ph === 'lead' && plan.mode === 'count');
    plus.style.visibility = ph === 'count' || ph === 'hold' ? '' : 'hidden';
    plus.classList.toggle('main', ph === 'count');
    $('#tmGo', el).hidden = ph === 'count';
    $('#tmSkip', el).hidden = ph !== 'setrest';
    $('#tmHelp', el).hidden = VIEW[ph] !== 'work' || !how;
    drawPic();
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
  const pause = (on: boolean): void => {
    paused = on;
    if (on) left = dur - (Date.now() - t0) / 1000;
    else t0 = Date.now() - (dur - left) * 1000;
    $('#tmGo', el).textContent = tx(on ? 'timer.resume' : 'timer.pause');
    $('#tmPhase', el).textContent = on ? tx('timer.paused') : LABEL[phase];
  };
  /** « How to »: the explanation over the running timer, which waits meanwhile; closed, it goes on if it was going. */
  const help = (on: boolean): void => {
    helping = on;
    el.classList.toggle('help', on);
    $('#tmHelp', el).setAttribute('aria-expanded', String(on));
    $('#tmHelp', el).textContent = tx(on ? 'timer.howClose' : 'timer.how');
    if (phase === 'count') return;
    if (on) {
      held = !paused;
      if (held) pause(true);
    } else if (held) pause(false);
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
    if (e.key !== 'Escape') return;
    // A load being typed is kept.
    (document.activeElement as HTMLElement | null)?.blur();
    close();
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
      $('#tmNote', el).textContent = plan.mode === 'count' ? tx('timer.countNote') : tx('timer.running');
      setPhase('lead', LEAD);
      stop();
      tick = setInterval(step, 100);
      void getLock();
      $('#tmGo', el).textContent = tx('timer.pause');
      return;
    }
    if (phase === 'count') return;
    // « Resume » while the explanation is open closes it too.
    if (helping) {
      held = true;
      help(false);
    } else pause(!paused);
  });
  $('#tmHelp', el).addEventListener('click', () => help(!helping));
  $('#tmSkip', el).addEventListener('click', () => {
    if (phase !== 'setrest') return;
    if (paused) pause(false);
    work();
  });
  $('#tmPlus', el).addEventListener('click', plusOne);
  $('#tmClose', el).addEventListener('click', close);
  $('#tmSet', el).addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-f]');
    if (!b) return;
    const f = b.dataset.f as DosageField;
    if (f === 'load') {
      setLoad(stepLoad(d.load, Number(b.dataset.d), loadStep(), ex.dosage.load));
      return;
    }
    const step = (STEP[f] ?? 1) * (f === 'duration' && plan.duration >= 120 ? 3 : 1);
    const cur = f === 'setRest' ? plan.setRest : f === 'duration' ? plan.duration : plan[f];
    const v = Math.max(1, Math.min(DOSAGE_MAX[f], cur + Number(b.dataset.d) * step));
    d[f] = v;
    plan = timerPlan(d);
    o.onChange(f, v);
    drawSet();
    draw();
    $<HTMLButtonElement>(`#tmSet button[data-f="${f}"][data-d="${b.dataset.d}"]`, el)?.focus();
  });
  // Not drawn again here: a click on another button is what ends the typing, and that button must still be there.
  $('#tmSet', el).addEventListener('change', e => {
    const i = e.target as HTMLInputElement;
    if (i.id === 'tmLoad') setLoad(readLoad(i.value) ?? ex.dosage.load);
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
