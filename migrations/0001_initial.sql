-- Pep: exercises, banks, programs and daily check-offs. The accounts are descaps.ca's (Potluck's database, binding
-- PL); here an account is only its id. Everything is private to its owner in this version: `visibility` and the
-- rights confirmation on images are there for sharing with groups and the community, later.

-- A bank: a themed collection of exercises (knee rehab, push-up progressions, mobility…).
-- origin: where an imported bank comes from (its file's `origin`), so importing the same file twice is noticed.
-- parent and attribution: the bank this one was copied from, and whom to credit (later versions).
CREATE TABLE banks (
  id          TEXT PRIMARY KEY,
  owner       TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  visibility  TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'groups', 'public')),
  origin      TEXT,
  parent      TEXT,
  attribution TEXT,
  created     TEXT NOT NULL,
  updated     TEXT NOT NULL
);
CREATE INDEX banks_owner ON banks(owner);

-- An exercise, in one bank, at its place (pos) in it.
-- position: lying, sitting, standing, floor (on hands and knees, kneeling) or other; the daily view groups by it.
-- source: a short label of where it comes from (« Guide – exercise 2 »); the images carry their own full source.
-- The default dosage: repetitions, seconds held, seconds of rest between repetitions, sets, seconds of rest between
-- sets, or a duration in seconds (a timed exercise). Any of them may be empty. dose_note says it in words
-- (« 5 to 10, twice a day »); dose_todo: the dosage is to be set with a professional.
-- ext_key: a stable key given by an import (« genou:g1 »), to match older data.
CREATE TABLE exercises (
  id          TEXT PRIMARY KEY,
  bank_id     TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
  pos         INTEGER NOT NULL DEFAULT 0,
  name        TEXT NOT NULL,
  description TEXT,
  warning     TEXT,
  caption     TEXT,
  note        TEXT,
  source      TEXT,
  position    TEXT NOT NULL DEFAULT 'other' CHECK (position IN ('lying', 'sitting', 'standing', 'floor', 'other')),
  video_url   TEXT,
  reps        INTEGER,
  hold        INTEGER,
  rest        INTEGER,
  sets        INTEGER,
  set_rest    INTEGER,
  duration    INTEGER,
  dose_note   TEXT,
  dose_todo   INTEGER NOT NULL DEFAULT 0,
  ext_key     TEXT,
  created     TEXT NOT NULL,
  updated     TEXT NOT NULL
);
CREATE INDEX exercises_bank ON exercises(bank_id, pos);

-- An image: its bytes, and where it comes from. source_kind: 'own' (made by its owner) or 'external' (a document,
-- a site: its title, publisher and address are shown under it). fit: 'cover' (a photo, cropped to its frame) or
-- 'contain' (a drawing, shown whole). The id is random and never reused: it is also the image's version.
-- public_rights_confirmed_by/at: who confirmed having the right to make an external image public, and when
-- (required before sharing it beyond its owner, in a later version).
CREATE TABLE images (
  id               TEXT PRIMARY KEY,
  owner            TEXT NOT NULL,
  type             TEXT NOT NULL,
  data             BLOB NOT NULL,
  fit              TEXT NOT NULL DEFAULT 'cover' CHECK (fit IN ('cover', 'contain')),
  source_kind      TEXT NOT NULL DEFAULT 'own' CHECK (source_kind IN ('own', 'external')),
  source_title     TEXT,
  source_publisher TEXT,
  source_url       TEXT,
  source_note      TEXT,
  public_rights_confirmed_by TEXT,
  public_rights_confirmed_at TEXT,
  created          TEXT NOT NULL
);
CREATE INDEX images_owner ON images(owner);

-- The images of an exercise, in order (the first one is shown in lists).
CREATE TABLE exercise_images (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  image_id    TEXT NOT NULL REFERENCES images(id),
  pos         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (exercise_id, image_id)
);
CREATE INDEX exercise_images_image ON exercise_images(image_id);

-- A program: exercises picked from banks, in an order, with a dosage of its own, done in some slots of the day
-- (slots: a JSON array of morning, noon, evening) on some days of the week (days: a JSON array of 0 = Sunday … 6).
-- position_order: the order of the positions in the daily view (JSON array); positions_off: positions hidden
-- (their exercises stay chosen).
CREATE TABLE programs (
  id             TEXT PRIMARY KEY,
  owner          TEXT NOT NULL,
  name           TEXT NOT NULL,
  description    TEXT,
  slots          TEXT NOT NULL DEFAULT '["morning","noon","evening"]',
  days           TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  position_order TEXT NOT NULL DEFAULT '["lying","sitting","standing","floor","other"]',
  positions_off  TEXT NOT NULL DEFAULT '[]',
  origin         TEXT,
  created        TEXT NOT NULL,
  updated        TEXT NOT NULL
);
CREATE INDEX programs_owner ON programs(owner);

-- An exercise in a program: chosen or not (active), its place, its own dosage (each empty field takes the
-- exercise's), a note (« red band »), and its own slots and days (NULL: the program's).
CREATE TABLE program_items (
  id          TEXT PRIMARY KEY,
  program_id  TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  pos         INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  reps        INTEGER,
  hold        INTEGER,
  rest        INTEGER,
  sets        INTEGER,
  set_rest    INTEGER,
  duration    INTEGER,
  note        TEXT,
  slots       TEXT,
  days        TEXT,
  UNIQUE (program_id, exercise_id)
);
CREATE INDEX program_items_exercise ON program_items(exercise_id);

-- A check-off: an account did (done = 1) or undid (done = 0) an exercise of a program in a slot of a day (the
-- person's local date). at: when, by the device's clock; the latest wins, so check-offs made offline on two devices
-- merge when they sync.
CREATE TABLE checks (
  account TEXT NOT NULL,
  item_id TEXT NOT NULL REFERENCES program_items(id) ON DELETE CASCADE,
  day     TEXT NOT NULL,
  slot    TEXT NOT NULL CHECK (slot IN ('morning', 'noon', 'evening')),
  done    INTEGER NOT NULL,
  at      TEXT NOT NULL,
  PRIMARY KEY (account, item_id, day, slot)
);
CREATE INDEX checks_day ON checks(account, day);
