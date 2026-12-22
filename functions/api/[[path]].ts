// Pep: the API (Cloudflare Pages Functions + D1)
//
// Accounts are descaps.ca's shared accounts (descaps-common): Pep serves sign-up and sign-in itself (server/auth.ts),
// with one session for every app of the domain. Everything else belongs to the signed-in account: banks of exercises
// and their images (server/library.ts), programs and daily check-offs (server/programs.ts), importing a bank file
// (server/importer.ts). Banks and programs may be shared with descaps groups, and results shown to them
// (server/sharing.ts), and copied (server/copies.ts). Reminders are Web Push notifications (server/reminders.ts), sent by
// the scheduled Worker in worker/. Images are served by their random id, without a session.
//
// The code lives in server/ (one module per area) and shared/ (rules shared with the page). This file only routes requests.
// Errors are { error, code }: `error` in the request's language (server/i18n.ts, locales/server/, or descaps-common's
// catalogs for a Refusal of the accounts code), `code` the message key.

import { json, fail, HttpError } from '../../server/util.ts';
import { pickLang, Refusal } from 'descaps-common';
import { t } from '../../server/i18n.ts';
import type { ErrorResponse } from '../../shared/api.ts';
import { sessionView, saveLang, savePrefs } from '../../server/account.ts';
import { authRoute, accountRoute } from '../../server/auth.ts';
import {
  homeView,
  createBank,
  bankView,
  updateBank,
  deleteBank,
  createExercise,
  exerciseView,
  updateExercise,
  deleteExercise,
  createImage,
  updateImage,
  serveImage,
} from '../../server/library.ts';
import { createProgram, programView, updateProgram, updateItem, deleteProgram, saveChecks, loadHistory } from '../../server/programs.ts';
import { importBank } from '../../server/importer.ts';
import { copyBank, copyProgram } from '../../server/copies.ts';
import { shareOptions, groupsView, setResultShare } from '../../server/sharing.ts';
import {
  reminderStatus,
  saveReminders,
  reminderOff,
  renewReminders,
  testReminder,
  createRule,
  updateRule,
  deleteRule,
} from '../../server/reminders.ts';
import type { Env, Body } from '../../server/types.ts';
import type { Lang } from 'descaps-common';

type Handler = (env: Env, req: Request, body: Body, params: Record<string, string>, lang: Lang) => Promise<Response>;
const routes: { method: string; re: RegExp; fn: Handler; max: number }[] = [];
/** A route. `max`: the largest JSON body it takes. */
const on = (method: string, pattern: string, fn: Handler, max = MAX_JSON): void => {
  routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, max });
};
/** A JSON body: a long exercise or a whole program stays well under this. */
const MAX_JSON = 200_000;

on('GET', '/session', (env, req, b, p, lang) => sessionView(env, req, lang));
on('PUT', '/lang', (env, req, b) => saveLang(env, req, b));
on('PUT', '/prefs', (env, req, b) => savePrefs(env, req, b));
// Signing up, in and out (descaps-common): any path under /auth, its handler answers its own routes (404 otherwise).
const auth: Handler = (env, req, b, p, lang) => authRoute(env, req, new URL(req.url).pathname.replace(/^\/api\/auth/, ''), b, lang);
on('POST', '/auth(?:/.*)?', auth);
// « My account » (descaps-common): any path under /account, its handler answers its own routes (404 otherwise).
// An account image added comes as a data URL: up to 70,000 characters.
const myAccount: Handler = (env, req, b, p, lang) =>
  accountRoute(env, req, new URL(req.url).pathname.replace(/^\/api\/account/, ''), b, lang);
for (const m of ['GET', 'POST', 'PUT']) on(m, '/account(?:/.*)?', myAccount);

on('GET', '/home', (env, req, b, p, lang) => homeView(env, req, lang));
on('POST', '/banks', (env, req, b) => createBank(env, req, b));
on('GET', '/banks/:id', (env, req, b, { id }, lang) => bankView(env, req, id!, lang));
on('POST', '/banks/:id/copy', (env, req, b, { id }, lang) => copyBank(env, req, id!, b, lang));
on('PUT', '/banks/:id', (env, req, b, { id }) => updateBank(env, req, id!, b));
on('DELETE', '/banks/:id', (env, req, b, { id }) => deleteBank(env, req, id!));
on('POST', '/banks/:id/exercises', (env, req, b, { id }) => createExercise(env, req, id!, b));
on('GET', '/exercises/:id', (env, req, b, { id }, lang) => exerciseView(env, req, id!, lang));
on('GET', '/exercises/:id/loads', (env, req, b, { id }) => loadHistory(env, req, id!));
on('PUT', '/exercises/:id', (env, req, b, { id }) => updateExercise(env, req, id!, b));
on('DELETE', '/exercises/:id', (env, req, b, { id }) => deleteExercise(env, req, id!));
// An image as a data URL: 400 KB of bytes is about 540,000 characters.
on('POST', '/images', (env, req, b) => createImage(env, req, b), 560_000);
on('PUT', '/images/:id', (env, req, b, { id }) => updateImage(env, req, id!, b));
on('GET', '/images/:id', (env, req, b, { id }) => serveImage(env, id!));
on('POST', '/programs', (env, req, b) => createProgram(env, req, b));
on('GET', '/programs/:id', (env, req, b, { id }, lang) => programView(env, req, id!, lang));
on('POST', '/programs/:id/copy', (env, req, b, { id }, lang) => copyProgram(env, req, id!, lang));
on('PUT', '/programs/:id', (env, req, b, { id }) => updateProgram(env, req, id!, b));
on('DELETE', '/programs/:id', (env, req, b, { id }) => deleteProgram(env, req, id!));
on('PUT', '/programs/:id/items/:item', (env, req, b, { id, item }) => updateItem(env, req, id!, item!, b));
on('POST', '/checks', (env, req, b) => saveChecks(env, req, b));
on('POST', '/import', (env, req, b) => importBank(env, req, b));
on('GET', '/share-options', (env, req, b, p, lang) => shareOptions(env, req, lang));
on('GET', '/groups', (env, req, b, p, lang) => groupsView(env, req, lang));
on('PUT', '/groups/:id/results', (env, req, b, { id }) => setResultShare(env, req, id!, b));
// Reminders (server/reminders.ts): the endpoint of this device's push subscription comes in the body, never in the address.
on('POST', '/reminders/status', (env, req, b, p, lang) => reminderStatus(env, req, b, lang));
on('PUT', '/reminders', (env, req, b) => saveReminders(env, req, b));
on('POST', '/reminders/off', (env, req, b) => reminderOff(env, req, b));
on('POST', '/reminders/renew', (env, req, b) => renewReminders(env, req, b));
on('POST', '/reminders/test', (env, req, b) => testReminder(env, req, b));
on('POST', '/reminders/rules', (env, req, b) => createRule(env, req, b));
on('PUT', '/reminders/rules/:id', (env, req, b, { id }) => updateRule(env, req, id!, b));
on('DELETE', '/reminders/rules/:id', (env, req, b, { id }) => deleteRule(env, req, id!));

export async function onRequest({ request, env, params }: EventContext<Env, 'path', unknown>): Promise<Response> {
  const path = '/' + ([] as string[]).concat(params.path || []).join('/');
  const lang = pickLang(request);
  try {
    for (const r of routes) {
      if (r.method !== request.method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      // Untrusted JSON: each handler reads the fields it needs and checks them.
      let body: Body = {};
      if (request.method !== 'GET' && request.method !== 'DELETE') {
        // Writes are JSON only: another site's form cannot send one without a CORS preflight.
        if (!(request.headers.get('content-type') || '').startsWith('application/json')) fail(415, 'request.jsonExpected');
        const text = await request.text();
        if (text.length > r.max) fail(413, 'request.tooBig');
        try {
          body = text ? JSON.parse(text) : {};
        } catch {
          fail(400, 'request.badJson');
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
      }
      const groups = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
      return await r.fn(env, request, body, groups, lang);
    }
    fail(404, 'request.notFound');
  } catch (e) {
    if (e instanceof HttpError) return json({ error: t(lang, e.key, e.params), code: e.key } satisfies ErrorResponse, e.status);
    if (e instanceof Refusal) return json({ error: e.text(lang), code: e.key } satisfies ErrorResponse, e.status);
    console.error(e);
    return json({ error: t(lang, 'request.serverError'), code: 'request.serverError' } satisfies ErrorResponse, 500);
  }
}
