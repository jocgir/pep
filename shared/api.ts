// The API's response and request types, shared by the server (which produces them) and the page (which reads them).
import type { Dosage, Position, Slot } from './rules.ts';
export type { Dosage, Position, Slot } from './rules.ts';

export interface Ok { ok: true }
export interface ErrorResponse { error: string; code: string }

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
}
/** POST /api/images: an image as a data URL, with its source. */
export interface ImageInput {
  data: string;
  fit?: 'cover' | 'contain';
  source?: Partial<ImageSource>;
}

/** An exercise as the editor sends it. Each dosage field may be empty. */
export interface ExerciseInput extends Partial<Dosage> {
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
}

export interface BankSummary { id: string; name: string; description: string | null; count: number; updated: string }
export interface BankView { id: string; name: string; description: string | null; origin: string | null; exercises: ExerciseView[] }
export interface BankInput { name: string; description?: string | null }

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
export interface ProgramSummary { id: string; name: string; description: string | null; count: number; updated: string }
export interface ProgramSettings {
  name: string;
  description: string | null;
  slots: Slot[];
  days: number[];
  positionOrder: Position[];
  positionsOff: Position[];
}
/** A check-off: an exercise of the program (item) done or undone in a slot of a day (local date, YYYY-MM-DD). */
export interface Check { item: string; day: string; slot: Slot; done: boolean; at: string }
/** GET /api/programs/:id: what the daily view and the settings need, kept by the page to work offline. */
export interface ProgramView extends ProgramSettings {
  id: string;
  /** The items, in order. */
  items: ItemView[];
  /** The exercises of the items, by id. */
  exercises: Record<string, ExerciseView>;
  /** The account's check-offs of the last weeks (done or undone). */
  checks: Check[];
  updated: string;
}
/** PUT /api/programs/:id: its settings and, when given, all its items in order. */
export interface ProgramInput extends Partial<ProgramSettings> { items?: ItemInput[] }

/** GET /api/home */
export interface HomeView { banks: BankSummary[]; programs: ProgramSummary[] }

/** POST /api/checks: check-offs made on this device, maybe offline. */
export interface ChecksInput { ops: Check[] }

/**
 * POST /api/import: a bank file (format pep-bank/1), its images already sent one by one (POST /api/images) and
 * replaced by their ids. With `program`, a program of its exercises is made too.
 */
export interface BankFile {
  format: 'pep-bank/1';
  origin?: string | null;
  bank: BankInput;
  exercises: (Omit<ExerciseInput, 'images'> & { images?: (ImageInput | string)[] })[];
  program?: (Partial<ProgramSettings> & { active?: string[] }) | null;
}
export interface Imported { bank: string; program: string | null; existing?: boolean }
export interface Created { id: string }
