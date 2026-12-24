// The environment, the table rows and the request bodies.

export interface Env {
  DB: D1Database;
  /** The shared database of descaps.ca (Potluck's): the accounts, their sessions and addresses. */
  PL?: D1Database;
  /** The secret every app of descaps.ca holds (a Pages secret): it keys the emailed codes and decrypts the mail key. */
  ACCOUNTS_SECRET?: string;
  /** The domain the session cookie is set for (descaps.ca), so that one sign-in is valid in every app. */
  COOKIE_DOMAIN?: string;
  /** '1' on a local run: without a mail key, the codes are not emailed but shown on the page. */
  DEV?: string;
  /** '1' with DEV=1 (the tests): new passwords are not checked against known breaches, so nothing leaves the machine. */
  OFFLINE?: string;
  /** Pep's address on the shared domain: elsewhere (pages.dev), people are sent there, to share the session. */
  PEP_URL?: string;
  /** The accounts that publish « Banques Pep » (read by every signed-in account): their ids, separated by commas. */
  PEP_EDITORS?: string;
  /** Reminders (Web Push): the app's VAPID public key (a variable) and private key (a secret, on the Pages project and on
   *  the reminders Worker). Without both, reminders are not offered. VAPID_SUBJECT: how push services may reach the
   *  operator (https: or mailto:), PEP_URL when not set. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

/** An untrusted JSON body: each handler reads the fields it needs and checks them. */
export type Body = Record<string, unknown>;

export interface BankRow {
  id: string;
  owner: string;
  name: string;
  description: string | null;
  visibility: string;
  origin: string | null;
  parent: string | null;
  attribution: string | null;
  created: string;
  updated: string;
  lang: string | null;
  i18n: string | null;
}
export interface ExerciseRow {
  id: string;
  bank_id: string;
  pos: number;
  name: string;
  description: string | null;
  warning: string | null;
  caption: string | null;
  note: string | null;
  source: string | null;
  position: string;
  video_url: string | null;
  reps: number | null;
  hold: number | null;
  rest: number | null;
  sets: number | null;
  set_rest: number | null;
  duration: number | null;
  load: number | null;
  ratio: number | null;
  dose_note: string | null;
  dose_todo: number;
  ext_key: string | null;
  created: string;
  updated: string;
  i18n: string | null;
  tags: string | null;
}
export interface ImageRow {
  id: string;
  owner: string;
  type: string;
  fit: string;
  source_kind: string;
  source_title: string | null;
  source_publisher: string | null;
  source_url: string | null;
  source_note: string | null;
  public_rights_confirmed_at?: string | null;
  persona?: string | null;
  step?: number | null;
  side?: number | null;
  by_hand?: number;
}
export interface ProgramRow {
  id: string;
  owner: string;
  name: string;
  description: string | null;
  slots: string;
  days: string;
  position_order: string;
  positions_off: string;
  origin: string | null;
  parent: string | null;
  attribution: string | null;
  created: string;
  updated: string;
  lang: string | null;
  i18n: string | null;
}
export interface ItemRow {
  id: string;
  program_id: string;
  exercise_id: string;
  pos: number;
  active: number;
  reps: number | null;
  hold: number | null;
  rest: number | null;
  sets: number | null;
  set_rest: number | null;
  duration: number | null;
  load: number | null;
  note: string | null;
  slots: string | null;
  days: string | null;
}
