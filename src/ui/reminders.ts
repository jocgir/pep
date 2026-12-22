// The « Reminders » page (#reminders, from the account menu and the day page). Two parts:
// - This device: turns reminders on or off here (notification permission is asked only then), a test reminder. On
//   iPhone and iPad they work only once Pep is on the home screen (iOS 16.4+): the page says so, with how to add it.
// - The account's reminders, for every device with reminders on: a list, each with a time (a quarter hour, the times
//   the server's scheduled Worker runs at, so a reminder comes at the time picked), the days of the week it goes on,
//   and the program it is about (or all of them). Each change is saved at once. A reminder goes only when what it is
//   about still has exercises to check off that day (server/reminders.ts).
import type { ReminderStatus, ReminderView, SessionView } from '../../shared/api.ts';
import { DEFAULT_REMINDER_TIME, TIME_CHOICES, readTime, timeText } from '../../shared/reminders.ts';
import { langOf, locale } from 'descaps-common/i18n';
import { app, esc, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title, offlineBanner } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { h, tx, lang } from './lang.ts';
import { dayNames, weekOrder } from './show.ts';
import { currentSubscription, isIos, pushOff, pushSupported, standalone, worker } from './push.ts';

const timezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
/** A time of day as the page's language writes it (« 16 h 45 », « 4:45 PM »). */
const timeLabel = (n: number): string =>
  new Intl.DateTimeFormat(locale(lang()), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, 0, 1, 0, n)),
  );
const keyBytes = (b64: string): Uint8Array<ArrayBuffer> => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
const b64u = (b: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const byTime = (a: ReminderView, b: ReminderView): number => a.time.localeCompare(b.time);

export async function viewReminders(s: SessionView): Promise<void> {
  const frame = (inner: string): void => {
    title(tx('reminders.title'));
    app.innerHTML =
      top(navLinks(s, 'account')) +
      `<main class="wrap narrow">${offlineBanner()}<h1>${h('reminders.title')}</h1>
      <p>${h('reminders.intro')}</p>${inner}
      <div class="card mt ios"><p>${h('reminders.ios')}</p></div></main>${footer()}`;
  };
  if (isOffline()) {
    frame(`<p class="notice">${h('reminders.offline')}</p>`);
    return;
  }
  let sub = await currentSubscription();
  let status: ReminderStatus;
  const load = async (): Promise<void> => {
    status = await api<ReminderStatus>('POST', '/reminders/status', sub ? { endpoint: sub.endpoint } : {});
  };
  try {
    await load();
  } catch (e) {
    fatal((e as Error).message, navLinks(s, 'account'));
    return;
  }
  if (!status!.available || !status!.publicKey) {
    frame(`<p class="notice">${h('reminders.unavailable')}</p>`);
    return;
  }
  const publicKey = status!.publicKey;
  let on = !!(sub && status!.device);
  let list = [...status!.reminders].sort(byTime);

  /** This device's part: on or off, or why it cannot be. */
  const deviceCard = (): string => {
    if (!pushSupported())
      return `<div class="card mt"><h2>${h('reminders.thisDevice')}</h2><p class="notice">${h(isIos() && !standalone() ? 'reminders.iosFirst' : 'reminders.unsupported')}</p></div>`;
    const blocked = Notification.permission === 'denied';
    return `<div class="card mt"><h2>${h('reminders.thisDevice')}</h2>
      ${blocked ? `<p class="notice">${h('reminders.blocked')}</p>` : ''}
      <label class="switch mt"><input type="checkbox" id="remOn"${on ? ' checked' : ''}${blocked && !on ? ' disabled' : ''}> <span>${h('reminders.on')}</span></label>
      <p class="hint">${h('reminders.device')}</p>
      <p class="hint">${h('reminders.timezone', { tz: status!.device?.tz ?? timezone() })}</p>
      ${on ? `<p class="mt"><button type="button" class="btn ghost" id="remTest">${h('reminders.test')}</button></p>` : ''}
    </div>`;
  };
  /** One reminder: its time, its program, its days, and a button to delete it. */
  const row = (r: ReminderView): string => {
    const t = readTime(r.time) ?? DEFAULT_REMINDER_TIME,
      names = dayNames('short');
    return `<div class="rem" data-id="${esc(r.id)}">
      <div class="rem-top">
        <select class="rem-time" aria-label="${h('reminders.time')}">${TIME_CHOICES.map(n => `<option value="${timeText(n)}"${n === t ? ' selected' : ''}>${esc(timeLabel(n))}</option>`).join('')}</select>
        <select class="rem-prog" aria-label="${h('reminders.program')}"><option value="">${h('reminders.allPrograms')}</option>${status!.programs
          .map(p => `<option value="${esc(p.id)}"${p.id === r.program ? ' selected' : ''}>${esc(p.name)}</option>`)
          .join('')}</select>
        <button type="button" class="btn sm ghost rem-del" aria-label="${h('reminders.delete')}" title="${h('reminders.delete')}">✕</button>
      </div>
      <div class="days" role="group" aria-label="${h('reminders.days')}">${weekOrder()
        .map(
          d => `<label><input type="checkbox" value="${d}"${r.days.includes(d) ? ' checked' : ''}><span>${esc(names[d]!)}</span></label>`,
        )
        .join('')}</div>
    </div>`;
  };
  const rows = (): string => (list.length ? list.map(row).join('') : `<p class="empty">${h('reminders.none')}</p>`);
  const draw = (): void =>
    frame(
      deviceCard() +
        `<div class="card mt"><h2>${h('reminders.list')}</h2><p class="hint">${h('reminders.listHint')}</p>
    <div id="remList">${rows()}</div>
    <p class="mt"><button type="button" class="btn ghost" id="remAdd">${h('reminders.add')}</button></p></div>`,
    );
  const drawList = (): void => {
    const el = document.getElementById('remList');
    if (el) el.innerHTML = rows();
  };

  /** Turns reminders on: the permission (asked here, on the person's tap), the subscription, then the server. */
  const turnOn = async (): Promise<void> => {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return;
    const reg = await worker();
    if (!reg) throw new Error(tx('reminders.failed'));
    let p = await reg.pushManager.getSubscription();
    // A subscription made with another key (the server's keys changed): replaced.
    const key = p?.options.applicationServerKey;
    if (p && key && b64u(key) !== publicKey) {
      await p.unsubscribe();
      p = null;
    }
    p ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    await api('PUT', '/reminders', { subscription: p.toJSON(), tz: timezone(), lang: langOf(lang()) });
    sub = p;
    on = true;
    // The server may have made a first reminder.
    await load();
    list = [...status!.reminders].sort(byTime);
    toast(tx('reminders.saved'));
  };
  /** Saves a reminder from its row: time, program and days. */
  const saveRow = async (el: HTMLElement): Promise<void> => {
    const id = el.dataset.id!;
    const days = [...el.querySelectorAll<HTMLInputElement>('.days input:checked')].map(i => Number(i.value));
    const body = {
      time: el.querySelector<HTMLSelectElement>('.rem-time')!.value,
      program: el.querySelector<HTMLSelectElement>('.rem-prog')!.value || null,
      days,
    };
    const r = await api<ReminderView>('PUT', `/reminders/rules/${encodeURIComponent(id)}`, body);
    const timeChanged = list.find(x => x.id === id)?.time !== r.time;
    list = list.map(x => (x.id === id ? r : x)).sort(byTime);
    // A new time may move it in the list (by time).
    if (timeChanged) drawList();
  };

  draw();
  app.onchange = async e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'remOn') {
      t.disabled = true;
      try {
        if (t.checked) await turnOn();
        else {
          await pushOff();
          sub = null;
          on = false;
          toast(tx('reminders.off'));
        }
      } catch (err) {
        toast((err as Error).message || tx('reminders.failed'), 6000, true);
      }
      draw();
      return;
    }
    const el = t.closest<HTMLElement>('.rem');
    if (!el) return;
    // At least one day: the last one stays checked.
    if (t.type === 'checkbox' && !el.querySelector('.days input:checked')) {
      t.checked = true;
      toast(tx('reminders.noDay'), 4000, true);
      return;
    }
    try {
      await saveRow(el);
    } catch (err) {
      toast((err as Error).message, 6000, true);
      drawList();
    }
  };
  app.onclick = async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.id === 'remTest' && sub) {
      b.disabled = true;
      try {
        await api('POST', '/reminders/test', { endpoint: sub.endpoint });
        toast(tx('reminders.testSent'));
      } catch (err) {
        toast((err as Error).message, 6000, true);
      }
      b.disabled = false;
      return;
    }
    if (b.id === 'remAdd') {
      b.disabled = true;
      try {
        const r = await api<ReminderView>('POST', '/reminders/rules', {});
        list = [...list, r].sort(byTime);
        drawList();
      } catch (err) {
        toast((err as Error).message, 6000, true);
      }
      b.disabled = false;
      return;
    }
    const el = b.closest<HTMLElement>('.rem');
    if (b.classList.contains('rem-del') && el) {
      try {
        await api('DELETE', `/reminders/rules/${encodeURIComponent(el.dataset.id!)}`);
        list = list.filter(x => x.id !== el.dataset.id);
        drawList();
      } catch (err) {
        toast((err as Error).message, 6000, true);
      }
    }
  };
}
