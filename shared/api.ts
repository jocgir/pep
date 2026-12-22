// The API's response and request types, shared by the server (which produces them) and the page (which reads them).
import type { Dosage, LoadUnit, Persona, Position, Slot } from './rules.ts';
import type { ExerciseTags } from './tags.ts';
export type { ExerciseTags } from './tags.ts';
export type { Dosage, Position, Slot } from './rules.ts';

export interface Ok {
  ok: true;
}
export interface ErrorResponse {
  error: string;
  code: string;
}

/** GET /api/session: who is signed in, and where to sign in. */
export interface SessionView {
  /** Sign-up and sign-in are offered (the shared database and the accounts' secret are set). */
  enabled: boolean;
  /** Pep's address on the shared domain (pages.dev sends people there, to share the session). */
  site: string | null;
  signedIn: boolean;
  /** The account's primary address (null when signed out, or for an old account without a confirmed address). */
  email: string | null;
  lang: string | null;
  password: boolean;
  /** An old account with no confirmed address: it should add one. */
  needsEmail: boolean;
  /** The image the account shows in Pep, a cacheable URL, or null. */
  image: string | null;
  /** The signed-in account's id: the page keeps its offline data under it. */
  account: string | null;
  /** The account publishes « Banques Pep » (read by every signed-in account). */
  editor: boolean;
  /** The persona the account chose for the exercises' pictures (null: the default one, DEFAULT_PERSONA). */
  persona: Persona | null;
  /** The unit the account wants loads in (null: its language's region). */
  unit: LoadUnit | null;
}

/** Whom a copy credits: the bank or program it was copied from, its author, and whether it was a « Banque Pep ». */
export interface Attribution {
  name: string;
  author: string | null;
  official: boolean;
}
/** A group, or a sub-group of a group (Potluck calls them families), a bank or a program is shared with. */
export type ShareKind = 'group' | 'family';
/** A share as the owner sends it. */
export interface ShareTarget {
  kind: ShareKind;
  id: string;
}
/** A share as the page shows it: its name and its group's; `id` for the owner only (the picker). */
export interface ShareView {
  kind: ShareKind;
  name: string;
  group: string;
  id?: string;
}
/** GET /api/share-options: the account's groups, each with its sub-groups. */
export interface ShareGroup {
  id: string;
  name: string;
  families: { id: string; name: string }[];
}
/** How a bank or a program reaches the reader. */
export interface Access {
  /** The reader owns it: they may change it. Otherwise it is read only, and may be copied. */
  mine: boolean;
  /** A « Banque Pep » (banks only). */
  official: boolean;
  /** Its owner's name in a group the reader shares with them, for a reader who is not its owner (null for a Banque Pep). */
  author: string | null;
  /** The groups it reaches the reader through (their names), for a reader who is not its owner. */
  sharedIn: string[];
  /** Whom it is shared with: every share for its owner, else none. */
  shares: ShareView[];
  /** What it was copied from, if it is a copy. */
  attribution: Attribution | null;
  /** Shown in the reader's language by a machine translation. */
  machine?: boolean;
  /** To its owner, when shown translated: the texts as written, for the forms that change them. */
  original?: Original;
}

/** Where an image comes from, shown under it. */
export interface ImageSource {
  /** 'own': made by its owner; 'external': a document or a site, named below. */
  kind: 'own' | 'external';
  title: string | null;
  publisher: string | null;
  url: string | null;
  /** « Photo modified to show the roll under the ankle », « cropped »… */
  note: string | null;
}
export interface ImageView {
  id: string;
  /** Its address: cacheable for good (the id is the version). */
  url: string;
  fit: 'cover' | 'contain';
  source: ImageSource;
  /** Its owner confirmed having the right to make it public (an external image in a « Banque Pep »). */
  rightsConfirmed: boolean;
  /** Whom it shows, for a picture drawn once per person (a woman, a man); null for any other. */
  persona: Persona | null;
  /** Its step in the exercise's sequence (1: the start), and the side it shows (2: the other side); null when it is the only one. */
  step: number | null;
  side: 1 | 2 | null;
}
/** POST /api/images: an image as a data URL, with its source. */
export interface ImageInput {
  data: string;
  fit?: 'cover' | 'contain';
  source?: Partial<ImageSource>;
  persona?: Persona | null;
  step?: number | null;
  side?: 1 | 2 | null;
}

/** An exercise as the editor sends it. Each dosage field may be empty. */
export interface ExerciseInput extends Partial<Dosage> {
  /** What it works (a bank file's exercises; no screen sets them yet). */
  tags?: ExerciseTags | null;
  /** A machine's ratio, percent of the stack's weight really moved (a pulley at 90 %); null: 100 %. */
  ratio?: number | null;
  name: string;
  description?: string | null;
  warning?: string | null;
  caption?: string | null;
  note?: string | null;
  source?: string | null;
  position?: Position;
  videoUrl?: string | null;
  doseNote?: string | null;
  doseTodo?: boolean;
  /** Its images' ids, in order (images of the account, from POST /api/images). */
  images?: string[];
  extKey?: string | null;
}
export interface ExerciseView {
  id: string;
  bankId: string;
  name: string;
  description: string | null;
  warning: string | null;
  caption: string | null;
  note: string | null;
  source: string | null;
  position: Position;
  videoUrl: string | null;
  dosage: Dosage;
  doseNote: string | null;
  doseTodo: boolean;
  images: ImageView[];
  extKey: string | null;
  /** What it works, if tagged. */
  tags: ExerciseTags | null;
  /** A machine's ratio, percent of the stack's weight really moved; null: none. */
  ratio: number | null;
  /** To its owner, when shown translated (GET /exercises/:id): the texts as written, for the editor. */
  original?: Original;
  /** GET /api/exercises/:id only: the reader owns it, and may change it. */
  mine?: boolean;
}

export interface BankSummary {
  id: string;
  name: string;
  description: string | null;
  count: number;
  updated: string;
  /** A « Banque Pep ». */
  official?: boolean;
  /** For a bank shared with the reader: its owner's name, and the groups it is shared in. */
  author?: string | null;
  sharedIn?: string[];
}
export interface BankView extends Access {
  id: string;
  name: string;
  description: string | null;
  origin: string | null;
  exercises: ExerciseView[];
}
/** PUT /api/banks/:id: its name and notes; `order`, its exercises' ids; `shares`, whom it is shared with (all of them);
 *  `official`, a « Banque Pep » (editors only). */
export interface BankInput {
  name: string;
  description?: string | null;
  order?: string[];
  shares?: ShareTarget[];
  official?: boolean;
}

/** An exercise in a program. `dosage` holds the program's own values only (null: the exercise's). */
export interface ItemView {
  id: string;
  exerciseId: string;
  active: boolean;
  dosage: Dosage;
  note: string | null;
  /** Its own slots and days, or null for the program's. */
  slots: Slot[] | null;
  days: number[] | null;
}
export interface ItemInput {
  /** Kept for an exercise already in the program; a new one gets an id. */
  id?: string;
  exerciseId: string;
  active?: boolean;
  dosage?: Partial<Dosage>;
  note?: string | null;
  slots?: Slot[] | null;
  days?: number[] | null;
}
export interface ProgramSummary {
  id: string;
  name: string;
  description: string | null;
  count: number;
  updated: string;
  author?: string | null;
  sharedIn?: string[];
}
export interface ProgramSettings {
  name: string;
  description: string | null;
  slots: Slot[];
  days: number[];
  positionOrder: Position[];
  positionsOff: Position[];
}
/** A check-off: an exercise of the program (item) done or undone in a slot of a day (local date, YYYY-MM-DD). */
/** `load`: the load used (grams), kept with a box checked. */
export interface Check {
  item: string;
  day: string;
  slot: Slot;
  done: boolean;
  at: string;
  load?: number | null;
}
/** GET /api/exercises/:id/loads: for each day the exercise was done with a load, the heaviest (grams), latest first. */
export interface LoadPoint {
  day: string;
  load: number;
}
export interface LoadHistory {
  loads: LoadPoint[];
}
/** GET /api/programs/:id: what the daily view and the settings need, kept by the page to work offline. */
export interface ProgramView extends ProgramSettings, Access {
  id: string;
  /** The items, in order. */
  items: ItemView[];
  /** The exercises of the items, by id. */
  exercises: Record<string, ExerciseView>;
  /** The account's check-offs of the last weeks (done or undone); none for a program shared with the reader. */
  checks: Check[];
  updated: string;
}
/** PUT /api/programs/:id: its settings and, when given, all its items in order. */
export interface ProgramInput extends Partial<ProgramSettings> {
  items?: ItemInput[];
  shares?: ShareTarget[];
}

/** GET /api/home: the account's banks and programs, the « Banques Pep », and what its groups share with it. */
export interface HomeView {
  banks: BankSummary[];
  programs: ProgramSummary[];
  pepBanks: BankSummary[];
  shared: { banks: BankSummary[]; programs: ProgramSummary[] };
}

/** POST /api/banks/:id/copy and /api/programs/:id/copy: what was made (a bank, and a program when asked or copied). */
export interface Copied {
  bank: string;
  program: string | null;
}

/** One day of someone's results: boxes ticked, out of the boxes planned (morning, noon, evening of each exercise). */
export interface DayResult {
  day: string;
  done: number;
  planned: number;
}
/** GET /api/groups: the account's groups, whether it shows its results to each, and the results of the members who do. */
export interface GroupResults {
  id: string;
  name: string;
  /** The account shows its results to this group. */
  sharing: boolean;
  people: { name: string; me: boolean; days: DayResult[] }[];
}

/** POST /api/checks: check-offs made on this device, maybe offline. */
export interface ChecksInput {
  ops: Check[];
}

/**
 * POST /api/import: a bank file (format pep-bank/1), its images already sent one by one (POST /api/images) and
 * replaced by their ids. With `program`, a program of its exercises is made too.
 */
export interface BankFile {
  format: 'pep-bank/1';
  origin?: string | null;
  /** The language its texts are written in (default fr). */
  lang?: string;
  bank: BankInput & { i18n?: Translations };
  exercises: (Omit<ExerciseInput, 'images'> & { images?: (ImageInput | string)[]; i18n?: Translations })[];
  program?: (Partial<ProgramSettings> & { active?: string[]; i18n?: Translations }) | null;
}
/** Texts as written (by field: name, description…) and their language. */
export interface Original {
  lang: string;
  texts: Record<string, string | null>;
}
/** The same texts in other languages, by language: { en: { name, description, mt: true } }; mt: machine-translated. */
export type Translations = Record<string, Record<string, string | boolean>>;
export interface Imported {
  bank: string | null;
  program: string | null;
  existing?: boolean /** Exercises already there whose tags the file brought. */;
  tagged?: number;
  /** Imported already: the file's pictures drawn once per person that its exercises lack or have in another version, by exercise key: their keys (pictureKey), to send. */ missing?: Record<
    string,
    string[]
  >;
  /** Pictures the file brought to the exercises already there. */ pictured?: number;
}
export interface Created {
  id: string;
}

/** A reminder of the account: its time (HH:MM, a quarter hour), its days (0 = Sunday … 6), its program (null: all). */
export interface ReminderView {
  id: string;
  time: string;
  days: number[];
  program: string | null;
}
/** POST /api/reminders/status: whether the server sends reminders (its VAPID keys are set), the key a browser subscribes
 *  with, this device's settings when it has reminders on, the account's reminders and its programs (to pick from). */
export interface ReminderStatus {
  available: boolean;
  publicKey: string | null;
  device: { tz: string } | null;
  reminders: ReminderView[];
  programs: { id: string; name: string }[];
}
