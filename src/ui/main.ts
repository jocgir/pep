// Entry point: reads the address's hash and draws the matching view.
//   (empty) the day of the last program (signed in), else the welcome page · #today=<program> a program's day
//   (&try=1: a trial, any day, nothing kept)
//   #programs the programs · #program=<id>[&tab=sel|ord|dos|set|add] configuring one
//   #banks the banks · #bank=<id> a bank · #exercise=<id> / #newexercise=<bank> writing an exercise · #import a bank file
//   #signin[&back=…] signing in or up · #account the account's addresses, password, language and images
//   #reminders this device's exercise reminders (notifications)
// The service worker (sw.js) keeps the page and its files for offline use; the queued check-offs are sent on start.
import { app } from './dom.ts';
import { setRouter, redraw } from './nav.ts';
import { langOf } from 'descaps-common/i18n';
import { bindAppSwitchers } from 'descaps-common/ui/apps';
import { bindHeaderEnds } from 'descaps-common/ui/header-end';
import { lang, setLang, useLang, tx } from './lang.ts';
import { api } from './api.ts';
import { getSession, known, loginUrl } from './session.ts';
import { fatal } from './layout.ts';
import { enableDrag } from './drag.ts';
import { wantPersona } from './show.ts';
import { wantUnit } from './units.ts';
import { viewHome, viewPrograms, viewBanks } from './home.ts';
import { viewToday } from './today.ts';
import { viewProgram } from './program.ts';
import { viewBank } from './bank.ts';
import { viewExercise } from './exercise.ts';
import { viewImport } from './importer.ts';
import { viewGroups } from './groups.ts';
import { viewSignIn } from './signin.ts';
import { viewAccount } from './account.ts';
import { viewReminders } from './reminders.ts';
import { sync } from './offline.ts';

async function route(): Promise<void> {
  const q = new URLSearchParams(location.hash.slice(1));
  scrollTo(0, 0);
  // Each view sets its own handlers on #app.
  app.onclick = app.onchange = app.oninput = null;
  if (q.has('signin')) {
    void viewSignIn();
    return;
  }
  if (q.has('account')) {
    return viewAccount();
  }
  const s = await getSession();
  if (s === 'away') return;
  if (s === 'down') {
    fatal(tx('common.serverDown'));
    return;
  }
  if (!s.signedIn) {
    if (location.hash.length > 1) location.replace(loginUrl());
    else void viewHome(s);
    return;
  }
  wantPersona(s.persona ?? null);
  wantUnit(s.unit ?? null);
  void sync();
  const today = q.get('today'),
    program = q.get('program'),
    bank = q.get('bank'),
    exercise = q.get('exercise'),
    newEx = q.get('newexercise');
  if (today) return viewToday(s, today, q.has('try'));
  if (program) return viewProgram(s, program, q.get('tab'));
  if (bank) return viewBank(s, bank);
  if (exercise) return viewExercise(s, exercise, null);
  if (newEx) return viewExercise(s, null, newEx);
  if (q.has('programs')) return viewPrograms(s);
  if (q.has('banks')) return viewBanks(s);
  if (q.has('import')) return viewImport(s);
  if (q.has('groups')) return viewGroups(s);
  if (q.has('reminders')) return viewReminders(s);
  return viewHome(s);
}
setRouter(route);
addEventListener('hashchange', () => {
  void route();
});
const describe = (): void => {
  document.querySelector('meta[name="description"]')?.setAttribute('content', tx('layout.description'));
};
enableDrag();
// The logo's menu of the other apps of descaps.ca.
bindAppSwitchers();
// The language menu, in the top bar or on « My account »: the page is drawn again in the chosen language (the API answers in it too).
// Signed in, the choice is kept on the account too, so it follows the person to their other devices and apps.
bindHeaderEnds(async l => {
  await setLang(l);
  // The account keeps the language (fr for fr-FR); the region stays this domain's cookie.
  if (known()?.signedIn) api('PUT', '/lang', { lang: langOf(l) }).catch(() => {});
  describe();
  // « My account » is drawn after a call: its language menu gets the focus back once it is there.
  await redraw();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
await useLang(lang());
describe();
void route();
