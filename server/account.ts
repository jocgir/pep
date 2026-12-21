// Who is signed in. The accounts are descaps.ca's shared accounts (descaps-common), kept in the shared database
// (Potluck's, binding PL); the session cookie (pl_session) is for the whole domain, so one sign-in is valid in every
// app. Pep serves sign-up and sign-in itself (server/auth.ts). Everything in Pep belongs to an account.
// Pep never changes the shared database's schema: descaps-common's migrations do, applied from Potluck.
import type { SessionView } from '../shared/api.ts';
import { appImageIds, imageUrl, isLang, needsEmail, sessionAccount, sessionCookies, setAccountLang, type Lang, type SessionAccount } from 'descaps-common';
import { json, fail, now } from './util.ts';
import { isPersona, type Persona } from '../shared/rules.ts';
import { IMAGE_BASE } from './auth.ts';
import type { Body, Env } from './types.ts';

/** The session of this browser, with what sign-in and the account page need, or null. */
export async function signedIn(env: Env, req: Request): Promise<SessionAccount | null> {
  if (!env.PL) return null;
  try { return await sessionAccount(env.PL, req); }
  catch (e) { console.log('Accounts:', (e as Error).message); return null; }
}
/** The signed-in account's id, or 401. */
export async function needAccount(env: Env, req: Request): Promise<string> {
  return (await signedIn(env, req))?.id || fail(401, 'account.loginRequired');
}

/** The account publishes « Banques Pep »: its id is in PEP_EDITORS. */
export const isEditor = (env: Env, account: string): boolean => (env.PEP_EDITORS || '').split(',').map(x => x.trim()).filter(Boolean).includes(account);

/** Sign-up and sign-in are offered: the shared database is bound and the accounts' secret is set. */
export const accountsOn = (env: Env): boolean => !!(env.PL && env.ACCOUNTS_SECRET);

/** GET /api/session */
export async function sessionView(env: Env, req: Request, _lang: Lang): Promise<Response> {
  const out: SessionView = { enabled: accountsOn(env), site: env.PEP_URL || null, signedIn: false, email: null, lang: null,
    password: false, needsEmail: false, image: null, account: null, editor: false, persona: null };
  const a = await signedIn(env, req);
  if (!a || !env.PL) return json(out);
  out.signedIn = true;
  out.account = a.id;
  out.editor = isEditor(env, a.id);
  out.email = a.email;
  out.lang = a.lang;
  out.password = a.password;
  out.needsEmail = await needsEmail(env.PL, a.id);
  out.persona = await personaOf(env, a.id);
  const image = (await appImageIds(env.PL, [a.id], 'pep'))[a.id];
  out.image = image ? imageUrl(IMAGE_BASE, image) : null;
  const r = json(out);
  // The session was just extended (once a day): its cookie is set again for as long.
  if (a.refresh) for (const c of sessionCookies(req, a.token, env.COOKIE_DOMAIN)) r.headers.append('set-cookie', c);
  return r;
}
/** The persona the account chose for the exercises' pictures, or null (the default one, shared/rules.ts). */
export async function personaOf(env: Env, account: string): Promise<Persona | null> {
  const f = await env.DB.prepare('SELECT persona FROM account_prefs WHERE account=?').bind(account).first<string | null>('persona');
  return isPersona(f) ? f : null;
}
/** PUT /api/prefs: { persona: one of PERSONAS, or null for the default }, whom the exercises' pictures show for the account. */
export async function savePrefs(env: Env, req: Request, b: Body): Promise<Response> {
  const a = await needAccount(env, req);
  if (b.persona !== null && !isPersona(b.persona)) fail(400, 'prefs.bad');
  await env.DB.prepare(`INSERT INTO account_prefs (account, persona, updated) VALUES (?,?,?)
    ON CONFLICT(account) DO UPDATE SET persona=excluded.persona, updated=excluded.updated`).bind(a, b.persona, now()).run();
  return json({ persona: b.persona });
}
/** PUT /api/lang: keeps the language chosen on the account, so it follows the person to their other devices and apps. */
export async function saveLang(env: Env, req: Request, b: Body): Promise<Response> {
  const a = await needAccount(env, req);
  if (!isLang(b.lang)) fail(400, 'request.badLang');
  if (env.PL) await setAccountLang(env.PL, a, b.lang);
  return json({ ok: true });
}
