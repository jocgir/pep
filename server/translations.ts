// Translations of a bank's, a program's and an exercise's texts. A row keeps its texts in its source language (banks and
// programs have `lang`; an exercise is in its bank's language) and, in `i18n`, the same texts in other languages:
// { "en": { "name": "…", "description": "…", "mt": true }, … } (mt: a machine translation). They come with a bank file
// (the Banques Pep are translated when they are made, scripts/pep-banks.mjs); the app makes none itself.
//
// Who reads a bank or a program shared with them, or a Banque Pep, sees it in their language when it has it, else as
// written. Its owner always sees and edits the source texts. A copy is made in the reader's language: its texts become
// that translation, and the source texts join the other translations, so the copy can be shared on. When the owner
// changes a text, the translations of that row no longer say the same thing: they are dropped.
import { LANGS, type Lang } from 'descaps-common';
import type { Original } from '../shared/api.ts';

/** The texts each kind translates, and their longest length (the same as the editor's). */
const FIELDS = {
  bank: { name: 120, description: 2000 },
  program: { name: 120, description: 2000 },
  exercise: { name: 160, description: 4000, warning: 600, caption: 600, note: 600, doseNote: 300 },
} as const;
export type TextKind = keyof typeof FIELDS;
type Texts = Record<string, string | boolean>;
type I18n = Partial<Record<Lang, Texts>>;
/** A field's column (doseNote is dose_note). */
const col = (f: string): string => (f === 'doseNote' ? 'dose_note' : f);
const isLang = (x: unknown): x is Lang => (LANGS as readonly unknown[]).includes(x);
export const langOf = (x: unknown): Lang | null => (isLang(x) ? x : null);

const parse = (s: string | null | undefined): I18n => {
  try {
    const o = s ? JSON.parse(s) : null;
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
};

/** Translations from untrusted input (a bank file): known languages and fields only, clipped. As JSON, or null. */
export function readI18n(kind: TextKind, raw: unknown, source: Lang | null): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const out: I18n = {};
  for (const [lang, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isLang(lang) || lang === source || !v || typeof v !== 'object') continue;
    const t: Texts = {};
    for (const [f, max] of Object.entries(FIELDS[kind])) {
      const s = (v as Record<string, unknown>)[f];
      if (typeof s === 'string' && s.trim()) t[f] = s.trim().slice(0, max);
    }
    if (Object.keys(t).length) {
      if ((v as { mt?: unknown }).mt === true) t.mt = true;
      out[lang] = t;
    }
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

/** The row with its texts in `lang`, when it has that translation; `machine` when it is a machine translation. */
export function localize<T extends object>(
  kind: TextKind,
  row: T & { i18n?: string | null },
  lang: Lang,
  source: string | null,
): { row: T; machine: boolean } {
  if (source === lang) return { row, machine: false };
  const t = parse(row.i18n)[lang];
  if (!t) return { row, machine: false };
  const out: Record<string, unknown> = { ...row };
  for (const f of Object.keys(FIELDS[kind])) if (typeof t[f] === 'string') out[col(f)] = t[f];
  return { row: out as T, machine: t.mt === true };
}

/** The texts as written, for their owner's forms, when the page shows them translated (null otherwise). */
export function originalOf(kind: TextKind, row: object, shown: object, source: string | null): Original | null {
  if (row === shown) return null;
  const r = row as Record<string, unknown>;
  return { lang: source ?? 'fr', texts: Object.fromEntries(Object.keys(FIELDS[kind]).map(f => [f, (r[col(f)] as string | null) ?? null])) };
}

/** A copy's texts in the reader's language: its columns, its translations (the source texts among them) and its
 *  language. Without that translation, the texts as they are. */
export function forCopy(
  kind: TextKind,
  r: object,
  reader: Lang,
  source: string | null,
): { texts: Record<string, string | null>; i18n: string | null; lang: string | null } {
  const row = r as Record<string, unknown> & { i18n?: string | null };
  const fields = Object.keys(FIELDS[kind]);
  const own = Object.fromEntries(fields.map(f => [col(f), (row[col(f)] as string | null) ?? null]));
  const all = parse(row.i18n),
    t = source === reader ? undefined : all[reader];
  if (!t) return { texts: own, i18n: row.i18n ?? null, lang: source };
  const texts = Object.fromEntries(fields.map(f => [col(f), typeof t[f] === 'string' ? (t[f] as string) : own[col(f)]!]));
  delete all[reader];
  if (isLang(source)) {
    const src: Texts = {};
    for (const f of fields) if (own[col(f)]) src[f] = own[col(f)]!;
    all[source] = src;
  }
  return { texts, i18n: Object.keys(all).length ? JSON.stringify(all) : null, lang: reader };
}

/** Whether an owner's change touches the translated texts (then the row's translations go). */
export function textsChanged(kind: TextKind, cur: object, next: object): boolean {
  const c = cur as Record<string, unknown>,
    n = next as Record<string, unknown>;
  return Object.keys(FIELDS[kind]).some(f => (c[col(f)] ?? null) !== (n[f] ?? null));
}
