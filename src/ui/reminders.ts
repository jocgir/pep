// The « Reminders » page (#reminders, from the account menu and the day page): turns reminders on or off for this
// device, and sets the time of each slot's reminder. Reminders are Web Push notifications, sent by the server at those
// times on the device's clock, only on days and slots where a program still has exercises to check off. The times are
// quarter hours, the times the server's scheduled Worker runs at, so a reminder comes at the time picked
// (server/reminders.ts). Notification permission is asked only when the person turns them on. On iPhone and iPad they
// work only once Pep is on the home screen (iOS 16.4+): the page says so, with how to add it.
import type { ReminderStatus, SessionView } from '../../shared/api.ts';
import { DEFAULT_TIMES, TIME_CHOICES, readTime, readTimes, timeText, type ReminderTimes } from '../../shared/reminders.ts';
import { SLOTS } from '../../shared/rules.ts';
import { langOf, locale } from 'descaps-common/i18n';
import { app, esc, toast } from './dom.ts';
import { api } from './api.ts';
import { top, footer, fatal, title, offlineBanner } from './layout.ts';
import { navLinks, isOffline } from './session.ts';
import { h, tx, lang } from './lang.ts';
import { slotName } from './show.ts';
import { currentSubscription, isIos, pushOff, pushSupported, standalone, worker } from './push.ts';

/** The times chosen on this device while reminders are off, for the next time they are turned on. */
const TIMES = 'pep:reminder-times';
const keptTimes = (): ReminderTimes => { try { return readTimes(JSON.parse(localStorage.getItem(TIMES) || 'null')); } catch { return { ...DEFAULT_TIMES }; } };
const keepTimes = (t: ReminderTimes): void => { try { localStorage.setItem(TIMES, JSON.stringify(t)); } catch {} };
/** A time of day as the page's language writes it (« 16 h 45 », « 4:45 PM »). */
const timeLabel = (n: number): string =>
  new Intl.DateTimeFormat(locale(lang()), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, 0, n)));
const timezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const keyBytes = (b64: string): Uint8Array<ArrayBuffer> => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};

export async function viewReminders(s: SessionView): Promise<void> {
  const frame = (inner: string): void => {
    title(tx('reminders.title'));
    app.innerHTML = top(navLinks(s, 'account')) + `<main class="wrap narrow">${offlineBanner()}<h1>${h('reminders.title')}</h1>
      <p>${h('reminders.intro')}</p>${inner}
      <div class="card mt ios"><p>${h('reminders.ios')}</p></div></main>${footer()}`;
  };
  if (isOffline()) { frame(`<p class="notice">${h('reminders.offline')}</p>`); return; }
  let sub = await currentSubscription();
  let status: ReminderStatus;
  try { status = await api<ReminderStatus>('POST', '/reminders/status', sub ? { endpoint: sub.endpoint } : {}); }
  catch (e) { fatal((e as Error).message, navLinks(s, 'account')); return; }
  if (!status.available || !status.publicKey) { frame(`<p class="notice">${h('reminders.unavailable')}</p>`); return; }
  if (!pushSupported()) { frame(`<p class="notice">${h(isIos() && !standalone() ? 'reminders.iosFirst' : 'reminders.unsupported')}</p>`); return; }
  const publicKey = status.publicKey;
  let on = !!(sub && status.device);
  let times: ReminderTimes = status.device ? readTimes(status.device.times) : keptTimes();

  const draw = (): void => {
    const blocked = Notification.permission === 'denied';
    frame(`<div class="card mt">
      ${blocked ? `<p class="notice">${h('reminders.blocked')}</p>` : ''}
      <label class="switch"><input type="checkbox" id="remOn"${on ? ' checked' : ''}${blocked && !on ? ' disabled' : ''}> <span>${h('reminders.on')}</span></label>
      <p class="hint">${h('reminders.device')}</p>
      <h2 class="mt">${h('reminders.times')}</h2>
      <p class="hint">${h('reminders.timesHint')}</p>
      <div class="times">${SLOTS.map(sl => `<label class="f">${esc(slotName(sl))}<select id="t-${sl}" data-slot="${sl}">${TIME_CHOICES.map(n =>
        `<option value="${timeText(n)}"${n === times[sl] ? ' selected' : ''}>${esc(timeLabel(n))}</option>`).join('')}</select></label>`).join('')}</div>
      <p class="hint">${h('reminders.timezone', { tz: status.device?.tz ?? timezone() })}</p>
      ${on ? `<p class="mt"><button type="button" class="btn ghost" id="remTest">${h('reminders.test')}</button></p>` : ''}
    </div>`);
  };
  /** Sends this device's settings: its subscription, timezone, language and times. */
  const save = async (p: PushSubscription): Promise<void> => {
    await api('PUT', '/reminders', { subscription: p.toJSON(), tz: timezone(), lang: langOf(lang()), times: Object.fromEntries(SLOTS.map(sl => [sl, timeText(times[sl])])) });
  };
  /** Turns reminders on: the permission (asked here, on the person's tap), the subscription, then the server. */
  const turnOn = async (): Promise<void> => {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { draw(); return; }
    const reg = await worker();
    if (!reg) throw new Error(tx('reminders.failed'));
    let p = await reg.pushManager.getSubscription();
    // A subscription made with another key (the server's keys changed): replaced.
    const key = p?.options.applicationServerKey;
    if (p && key && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== publicKey) { await p.unsubscribe(); p = null; }
    p ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    await save(p);
    sub = p; on = true;
    toast(tx('reminders.saved'));
  };

  draw();
  app.onchange = async e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'remOn') {
      t.disabled = true;
      try {
        if (t.checked) await turnOn();
        else { await pushOff(); sub = null; on = false; toast(tx('reminders.off')); }
      } catch (err) { toast((err as Error).message || tx('reminders.failed'), 6000, true); }
      draw();
      return;
    }
    if (t.dataset.slot) {
      const v = readTime(t.value);
      if (v == null) return;
      times = { ...times, [t.dataset.slot]: v };
      keepTimes(times);
      if (on && sub) { try { await save(sub); toast(tx('common.saved')); } catch (err) { toast((err as Error).message, 6000, true); } }
    }
  };
  app.onclick = async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('#remTest');
    if (!b || !sub) return;
    b.disabled = true;
    try { await api('POST', '/reminders/test', { endpoint: sub.endpoint }); toast(tx('reminders.testSent')); }
    catch (err) { toast((err as Error).message, 6000, true); }
    b.disabled = false;
  };
}
