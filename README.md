# Pep: your exercises of the day, with a timer

*[Version française : LISEZMOI.md](LISEZMOI.md)*

Pep keeps the exercises a physiotherapist, a coach or a guide gave you, and shows each day what to do — morning, noon and evening — with a timer that beeps the holds, the rests and the sets. In twelve languages, with no ads, and it keeps working without a network.

> **Pep is not medical advice.** It shows the exercises you enter, as you enter them. Follow the advice of your health professional, and stop an exercise that hurts. The page says so on the welcome page, under the day's exercises and in the footer.

- **Banks** of exercises: each exercise has a name, a description, a warning, a position (lying, sitting, standing, on the floor, other), a video link, pictures, and a dosage (repetitions, hold, rest, sets, rest between sets, or a duration, and a load). A dosage still to be confirmed is marked « to confirm ». A load is kept in grams and shown in kilograms or pounds (chosen under « My account », else by the language’s region: en-US in pounds). On a pulley machine, the exercise’s ratio (the share of the stack’s weight really moved, a pulley at 90 %) makes Pep show the actual resistance next to the load. What an exercise needs (none, mat, chair, band, dumbbells, pulley, home gym…) is one of its tags.
- **Every picture carries its source**: whether it is your own, or the document's title, its publisher and its link, shown under the picture. A bank or a program is **private** (only its owner sees it) until its owner shares it.
- **Programs**: the exercises chosen from one or more banks, in an order, each with its own dosage if needed (or one set by a goal: endurance 15 × 3 with 30 s rest, strength 10 × 3 with 90 s, power 5 × 4 with 3 min, for people already trained), the moments of the day (morning, noon, evening) and the days of the week. « Configure » has four tabs: choose, order (with the positions in the order you do them, or hidden), dosage, settings. Above them, how long each moment's session takes and the week's total, as the dosage changes; each exercise shows its own time in the dosage tab.
- **Today**: one box per moment of the day for each exercise, ticked when done, a progress bar, the week, and the timer. The timer starts from the dosage (lead-in, hold, rest, rest between sets; or a duration; or a count), its values (the load too, typed or by 2.5 kg or 5 lb, and offered for strength exercises even when none is given) can be changed on the spot and kept as « my dosage », the screen stays on, and at the end it ticks the next box. Under the date, how long each moment's session should take (« Morning ≈ 12 min »). Each box ticked keeps the load used, so an exercise shows the loads of its last days (« Before: 50 lb (Dec 19) »), and `GET /api/exercises/:id/loads` gives its history in every program.
- **Offline**: once opened, the page and the pictures are kept by a service worker (`public/sw.js`), the program by the browser (`localStorage`). Ticks and dosages made without a network wait in a queue and are sent when it returns; each tick keeps the time it was made, so two devices agree (the latest wins, per exercise, day and moment).
- **Sharing with a descaps group** (the groups made in Potluck or Pigeon, and their sub-groups): a bank or a program can be shared with whole groups or sub-groups of its owner. Their members read it, never change it, and see who shared it and where; someone who leaves the group loses access. A shared program shows its exercises, dosages, moments and days, never its owner's ticks.
- **« Make a copy »** of what is shared with you: the copy is yours to change. It keeps a credit line (« Copy of “Back”, by Ana », or « Copy of the Banque Pep … ») and every picture keeps its source; a copy of a copy keeps the first credit. Copying a program copies its exercises into a new bank of yours, with the dosages, moments and days.
- **Banques Pep**: starter banks every signed-in account can read and copy, or « start » (a copy and a program in one click): body weight with a push-up progression by levels, morning mobility, short tai chi and qi gong sequences, balance (fall prevention), desk breaks, the lower back, neck and shoulders, core stability, evening stretches, and a military-style calisthenics circuit. They carry the health notice. Their pictures are drawn on this computer by a local image model from Pep's own stick drawings (`scripts/figures.mjs`), once for each of nine people (« personas »: a woman, a man or a non-gendered person, each young, adult or senior, always in the same clothes). Each account picks the one it sees in **My account → Who the pictures show** (by default the non-gendered adult); an exercise missing that person shows the nearest one there is. An exercise done in steps (a start, then the position reached) or on each side has a picture for each, shown in turn with the step named on it. The stick drawings are only the model's reference: they are shown only where no picture was drawn yet. Only an editor (`PEP_EDITORS`) publishes a bank as a Banque Pep, and only if each external picture's rights to be made public are confirmed (who and when); a copy never carries that confirmation.
- **Bank texts in your language**: a bank, a program or an exercise may carry its texts in other languages. Everyone sees it in their language, its owner included, marked « Machine-translated » when it is; the forms that change its texts (the bank's name, the exercise editor, the program's settings) show the text as written, so a translation never replaces it. A copy is made in the reader's language. Changing a text drops that text's translations, which no longer say the same. The Banques Pep are translated in the 12 languages; Pep itself never calls a translation service.
- **What an exercise works**: each exercise may carry tags from a fixed vocabulary (`shared/tags.ts`, translated like the rest of the page): its region (upper body, core, lower body, full body), its main and helping muscles (19 groups), its joints, its type (strength, mobility, stretch, balance, cardio, breathing) and its movement (push, pull, squat, hinge, lunge, rotation, core bracing, walking and carrying). They show as chips on the exercise, and a bank can be filtered by type, region, muscle or joint. Tags come with a bank file (the Banques Pep and the knee bank are tagged); importing a file again brings its tags to the bank already imported, and nothing else. There is no tagging screen yet.
- **Reminders** (`#reminders`, from the account menu and the day page): a list of reminders for the account, each with a time (a quarter hour), its days of the week, and one program or all of them, e.g. 7:30 on weekdays for the knee, 9:00 on weekends for all. Each device turns reminders on for itself (notification permission is asked only then) and gets the account's reminders at their time on its own clock (Web Push), only on days when what the reminder is about still has exercises to tick. Touching the notification opens the day. On iPhone and iPad, they work only once Pep is on the home screen (iOS 16.4 or later); the page explains how. The server sends them with its own VAPID keys through the browser's push service, no paid service: a small Worker with a cron trigger (`worker/`, every quarter hour, the times the page offers) finds the reminders due, since Pages Functions cannot run on a schedule.
- **Groups** (`#groups`): for each of your groups, a switch to show it how your days go — the boxes ticked out of the boxes planned, per day, for the last two weeks, nothing else. Off by default, group by group.
- **Import a bank from a file** (format `pep-bank/1`, below), with its pictures and a program. Importing the same file twice opens the first import.
- **The knee page that came before Pep** (« Exercices – prothèse du genou », physio.descaps.ca): its 20 exercises become a bank file (`scripts/genou-bundle.mjs`), and if that page left its settings in the browser (`ex-genou-*` in `localStorage`), Pep offers once to bring them into the program: the exercises chosen, their order, the positions hidden, the dosages, the notes and the boxes ticked. Nothing is removed from the old page.

The language comes from the `lang` cookie (shared by every app of descaps.ca), then from the account, then from the browser, else English; the menu at the top changes it (descaps-common's).

Pep is free software ([AGPL-3.0](LICENSE)): you may run it yourself or propose improvements. If you put a modified version online, the license asks you to publish its code.

## Accounts: shared with every app of descaps.ca

Pep uses descaps.ca's shared accounts ([descaps-common](https://github.com/jocgir/descaps-common)), like [Potluck](https://github.com/jocgir/potluck), [Pigeon](https://github.com/jocgir/pigeon) and [Popote](https://github.com/jocgir/popote): one account and one session for every app. Sign-in (`#signin`) and « My account » (`#account`) are descaps-common's form and page, drawn in Pep's frame (`mountSignIn`, `mountAccountPage`); the server mounts descaps-common's handlers under `/api/auth` and `/api/account` (`server/auth.ts`), which only email their codes in Pep's look. The logo opens the other apps of descaps.ca, for everyone (descaps-common's app switcher; Pep's home first).

What it needs:

- `wrangler.toml` binds the shared database (Potluck's, `PL`): accounts, sessions, addresses, codes. Pep never changes its schema.
- The **`ACCOUNTS_SECRET` secret**, the same in every app of descaps.ca (`npx wrangler pages secret put ACCOUNTS_SECRET`).
- **`COOKIE_DOMAIN = "descaps.ca"`**: the session cookie is valid in every app, physio.descaps.ca included.
- On another address (`*.pages.dev`), the page goes to `PEP_URL`.

## Layout

| File | Role |
|---|---|
| `public/index.html`, `public/style.css`, `public/sw.js`, `public/manifest.webmanifest`, `public/icons/` | The page frame, its styles, the service worker (offline), the installable app's description and its icons (PNG drawings of `icon.svg`: iOS and Android need PNG; iOS uses `apple-touch-icon.png`, else it shows a letter on a colored tile) |
| `src/ui/*.ts` | The UI, one module per view: the day (`today`, with `timer`), the programs and « Configure » (`program`), the banks (`bank`), an exercise and its pictures (`exercise`, with `images`, which shrinks a picture in the browser), importing a file (`importer`), the old knee page's settings (`legacy`), the welcome and start pages and the lists (`home`), the groups and the results shown to them (`groups`), sign-in and the account (`signin`, `account`), reminders (`reminders`, with `push`: this device's subscription); and the tools (`share`: choosing the groups and sub-groups; `offline`: the kept program and the queues; `session`, `show`, `layout`, `dom`, `api`, `lang`, `nav`, `apps`). `main.ts` reads the address (`#today=<program>`, `#program=…&tab=…`, `#programs`, `#banks`, `#bank=…`, `#exercise=…`, `#newexercise=<bank>`, `#import`, `#groups`, `#reminders`, `#signin`, `#account`). `npm run build:ui` bundles them into `public/app.js` and one chunk per language (generated, not in git) |
| `functions/api/[[path]].ts` | The API router (Cloudflare Pages Functions): writes must be JSON (415 otherwise), each route has a body size limit |
| `server/*.ts` | The API: the session (`account`), sign-in and account mounts (`auth`), banks, exercises and pictures (`library`), programs, their items and the ticks (`programs`), importing a bank file (`importer`), who reads what and the results shown to groups (`sharing`), copies (`copies`), reminders: the page's routes and the scheduled run (`reminders`), Web Push with WebCrypto only, VAPID and aes128gcm (`webpush`) |
| `shared/*.ts` | Shared by the server and the page: the API's types (`api.ts`) and the rules (`rules.ts`: positions, moments, dosage limits and defaults, the timer's plan, days and weeks, merging ticks; `duration.ts`: how long an exercise and a session take, from the timer's plan; `reminders.ts`: which reminders are due) |
| `locales/server/<lang>.json`, `locales/ui/<lang>.json` | The catalogs, ICU MessageFormat; French is the source. The API answers errors as `{ error, code }` |
| `migrations/*.sql` | Pep's D1 tables, tracked in `pep_migrations` |
| `scripts/genou-bundle.mjs` | Makes the knee bank file from the exercices-genou folder (below) |
| `scripts/dev-account.mjs` | Makes a ready-made local account |
| `scripts/pep-banks.mjs`, `scripts/figures.mjs`, `banks/*.json` | The Banques Pep: their exercises and their drawings (a figure built from the angles of its limbs, as SVG), written as bank files in `banks/` (in git: the content and drawings are original) |
| `worker/index.ts`, `worker/wrangler.example.toml` | The reminders Worker: a cron trigger every quarter hour, bound to Pep's database, sends the reminders due (`server/reminders.ts`); your `worker/wrangler.toml` is not in git |
| `scripts/vapid-keys.mjs` | Makes the VAPID key pair for reminders (`npm run vapid-keys`) |
| `wrangler.example.toml` | Template of the Cloudflare configuration; your `wrangler.toml` is not in git |

### How it is stored

`banks` → `exercises` (in order, with their dosage) → `exercise_images` → `images` (the file as a BLOB, its fit, its source: `own` or `external` with title, publisher, link and note, and `public_rights_confirmed_by` / `_at`, empty until someone confirms the rights to make an external picture public, for later). `programs` (moments, days, order of positions, positions hidden) → `program_items` (one per exercise, active or not, with its own dosage, note, moments and days) → `checks` (account, item, day, moment, done, time of the tick). `banks.visibility` is `public` for a Banque Pep. `shares` (a bank or a program, a group or a sub-group, and its group); `banks.parent` / `programs.parent` and `attribution` (JSON: name, author, Banque Pep or not) for a copy; `result_shares` (an account, a group it shows its results to). `banks.lang` / `programs.lang` (the language the texts are written in; an exercise is in its bank's) and `i18n` on banks, programs and exercises (JSON: the texts in other languages, `mt` for a machine translation; `server/translations.ts`). `exercises.tags` (JSON: regions, primary, secondary, joints, types, patterns). Who is in a group is read from the shared database at each request; Pep never writes there.

A picture is served at `/api/images/<id>` without a session and cached for good: its id is random and never reused, and it is attached only to its owner's exercises. A drawing (SVG) is served sandboxed, with nothing to run. Pictures not attached to anything for an hour are removed. Limits: 100 banks, 300 exercises per bank, 2000 pictures (400 KB each) per account.

### The bank file (`pep-bank/1`)

```json
{ "format": "pep-bank/1", "origin": "a stable id of where it comes from",
  "bank": { "name": "…", "description": "…" },
  "exercises": [{ "name": "…", "position": "sitting", "reps": 10, "hold": 5, "extKey": "…",
                  "images": [{ "data": "data:image/jpeg;base64,…", "fit": "cover",
                               "source": { "kind": "external", "title": "…", "publisher": "…", "url": "…" } }] }],
  "program": { "name": "…", "active": ["extKey of an exercise chosen at first"] } }
```

The page sends the pictures one by one (`POST /api/images`), then the bank with their ids (`POST /api/import`), so no request is too big. An `origin` already imported by the account opens the first import.

## Try it locally

No Cloudflare account needed.

```bash
npm install
cp wrangler.example.toml wrangler.toml
printf 'ACCOUNTS_SECRET=local-secret\nDEV=1\n' > .dev.vars
npm run db:local
npm run dev:account
npm run dev
```

Then open http://localhost:8791 and sign up with any address: with `DEV=1` the code shows on the page. `npm run dev:account` makes a ready-made account (`move@example.test`) and says which cookie to set.

## Publishing the Banques Pep

```bash
node scripts/pep-banks.mjs
```

writes the ten bank files in `banks/`, with their translations, and the pictures of `banks/images/<bank>/<name>-<persona>.jpg` when there are any (an exercise's steps and sides are listed in the script's `STEPS`; the other side is the same picture mirrored, `-miroir.jpg`). The texts are written in French in the script, which lists them in `banks/i18n/fr.json`; `banks/i18n/<lang>.json` are their machine translations, made from that file with a small, cheap model (Claude Haiku), one language at a time, then checked: `node scripts/pep-banks.mjs --check` fails if a text is missing or lost a number or a line. After changing a text, translate the changed keys again the same way. The bank file says `"lang": "fr"` and gives each text's translations in `i18n`. An editor (their account id in `PEP_EDITORS`, in `wrangler.toml`) imports each one (**Banks → Import a bank from a file**), then opens it and ticks **Publish as a Banque Pep**. Unticking it makes the bank private again; copies already made stay with their owners. Importing a file again brings its new tags and pictures to the bank already there (a changed picture replaces the old one, one the file no longer has leaves), and changes nothing else.

Those pictures are made locally, with no paid service: `node scripts/pep-banks.mjs --kit DIR BANK` writes each exercise's drawing, its OpenPose skeleton and a prompt per person (`jobs.json`); `node scripts/kit-draw.mjs DIR` sends them to the Draw Things app's API (FLUX.3 [klein], with the drawing as its reference image) and saves the tries in `DIR/essais/`. The chosen ones go to `banks/images/<bank>/` as JPEGs (768 px).

## Importing the knee program

The knee page's pictures come from documents: the bank file is made on your computer and imported into your account, where it stays private. It never goes into the repository (`export/` is git-ignored), and the documents' PDFs are never published.

```bash
node scripts/genou-bundle.mjs ../exercices-genou
```

Then in Pep: **Banks → Import a bank from a file**, and choose `export/genou.json`. Already imported? Importing it again only brings the exercises' tags (made in `scripts/genou-bundle.mjs`): no picture is sent again. The bank (20 exercises, each picture with its source) and the program « Genou » are created, and the day opens. Then open Pep once in the browser where you used the old page (or physio.descaps.ca, once it points to Pep): it offers to bring that page's settings.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

`npm run lint` checks the code's style and common mistakes with [Biome](https://biomejs.dev) (`biome.json`); `npm run format` fixes what it can.

- `test/rules.test.ts`: dosages and their limits, the timer's plan, days and weeks, which exercises are due, merging ticks from two devices.
- `test/duration.test.ts`: how long an exercise takes for each kind of dosage, on one side or both, a session with its transitions (longer when the position changes), and a program's moments on a day and over a week.
- `test/i18n.test.ts`: `checkCatalogs` finds nothing missing or invalid, every message formats in every language, every language is translated, and the app is Pep everywhere.
- `test/migrations.test.ts`: the migrations run in order on an empty SQLite database, with their constraints.
- `test/reminders.test.ts`: which reminders are due: quarter-hour times, timezones (across midnight and daylight saving time, the device's day of the week), days, the window and once a day per device, and the boxes of that day not yet ticked in the programs a reminder is about.
- `test/push.test.mjs`: Web Push encryption gives RFC 8291's example exactly and opens with the browser's keys, the VAPID header verifies, only the browsers' push services are accepted, and the scheduled run on the migrations (SQLite dressed as D1) sends each reminder once, in the device's language, and removes a subscription the push service no longer knows.
- `test/api.test.mjs` starts the app on throwaway local databases (Pep's migrations and the shared database's real schema, made-up accounts) and uses it the way the page does: the session, signing up by code, JSON-only writes, banks, exercises and pictures with their sources, the drawings' sandbox, privacy between accounts, programs and their items, ticks from two devices (the latest wins), importing a file twice, deleting; sharing with a group or a sub-group (members only, read only), copies with their credit and pictures' sources, publishing a Banque Pep (editors only, rights confirmed), the results shown to a group (opt-in, nothing else), importing the Banques Pep files, turning reminders on and off for a device, and the account’s list of reminders (its own account and programs only).

The tests also run on GitHub for every PR.

## Run it on your own Cloudflare account (free)

1. `npx wrangler login`.
2. `cp wrangler.example.toml wrangler.toml`, put the shared (Potluck's) database id in the `PL` block, keep `COOKIE_DOMAIN`, and set `ACCOUNTS_SECRET` (the same as the other apps'): `npx wrangler pages secret put ACCOUNTS_SECRET`.
3. `npx wrangler d1 create pep`, and copy its `database_id` into the `DB` block.
4. `npm run db:remote`.
5. `npm run deploy`. It deploys only the latest `main`: it first checks (`scripts/deploy-check.mjs`, also run by `npm run deploy:reminders`) that the branch is `main`, that it is the same commit as `origin/main`, that no tracked file is changed and that the installed packages are those of `package-lock.json`, and stops otherwise.
6. **Workers & Pages → pep → Custom domains**: add `pep.descaps.ca`.
7. Reminders (optional): `npm run vapid-keys` makes a key pair. Put the public key in `VAPID_PUBLIC_KEY` in `wrangler.toml` and in `worker/wrangler.toml` (copied from `worker/wrangler.example.toml`, with the same `DB` id). Keep the private key in a password manager, then set it on both: `npx wrangler pages secret put VAPID_PRIVATE_KEY` and `npx wrangler secret put VAPID_PRIVATE_KEY -c worker/wrangler.toml`. Then `npm run deploy` and `npm run deploy:reminders`. Changing the keys later makes every device turn reminders on again.

## What comes next

- **Calibrating the estimated duration**: the estimate (`shared/duration.ts`) is the timer's plan plus guesses in `PACE` (moving in and out of a hold, a counted repetition, switching sides, going from one exercise or position to the next). The timer knows when it starts and when it ends: if it recorded those times with each tick (`checks` would get `started_at`), the guesses could be fitted to what people really take, for everyone (a better `PACE`) or per account (« you usually take 20 % longer »), by comparing each recorded session with its estimate. Not done: nothing is recorded yet.
- **Translating your own banks**: a « Translate » button would need a translation service called by the server (Cloudflare Workers AI, free up to a daily quota, or the Anthropic API with a key and a small cost per bank), each text translated once and kept with its row. Not done: it is for the owner to decide.
- **Tags, next steps**: a tagging screen for one's own exercises (checkboxes, or a body to click), programs that rotate what they work from day to day, a warning when a program leaves a region or a muscle aside, and « avoid if … » filters (a sore knee: no exercise loading the knee).
- **V3, community**: banks anyone can publish, and reporting and moderation. (Its third part, more illustrated Banques Pep, is done: lower back, neck and shoulders, core, evening stretches, military-style calisthenics.)

## Automatic deploy

Every merge to `main` is deployed by GitHub Actions (the `deploy` job of `.github/workflows/tests.yml`) once the tests pass. `npm run deploy` still works by hand. The repository needs these Actions secrets: `CLOUDFLARE_API_TOKEN` (permissions: Cloudflare Pages Edit and D1 Read) and `CLOUDFLARE_ACCOUNT_ID`, plus `WRANGLER_TOML`, the content of your `wrangler.toml`: after changing that file, run `gh secret set WRANGLER_TOML < wrangler.toml`.

Migrations stay manual: a merge that brings one is not deployed until it is applied (`npm run db:remote`); then run the failed job again.

## Contributing

Fork, branch, then open a PR; `npm test`, `npm run typecheck` and `npm run lint` must pass. Never add real data (names, emails, health information) or pictures from documents to the repository: `test/` uses only made-up data. A new text gets a key in every catalog of its side, French first.
