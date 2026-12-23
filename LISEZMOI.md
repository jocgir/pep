# Pep : vos exercices du jour, avec minuterie

*[English version: README.md](README.md)*

Pep garde les exercices qu’un ou une physiothérapeute, un entraîneur ou un guide vous a donnés, et montre chaque jour quoi faire — matin, midi et soir — avec une minuterie qui fait bip pour les maintiens, les repos et les séries. En douze langues, sans publicité, et elle fonctionne même sans réseau.

> **Pep n’est pas un avis médical.** Elle montre les exercices que vous entrez, tels que vous les entrez. Suivez les conseils de votre professionnel de la santé, et arrêtez un exercice qui fait mal. La page le dit à l’accueil, sous les exercices du jour et dans le pied de page.

- **Banques** d’exercices : chaque exercice a un nom, une description, une mise en garde, une position (couché, assis, debout, au sol, autre), un lien vidéo, des images et un dosage (répétitions, maintien, repos, séries, repos entre les séries, ou une durée, et une charge). Un dosage encore à confirmer est marqué « à confirmer ». Une charge est gardée en grammes et affichée en kilogrammes ou en livres (au choix dans « Mon compte », sinon selon la région de la langue : en-US en livres). Sur un appareil à poulies, le ratio de l’exercice (la part du poids de la pile vraiment déplacée, une poulie à 90 %) fait afficher la résistance réelle à côté de la charge. Ce qu’un exercice demande (rien, tapis, chaise, bande élastique, haltères, poulie, station multifonction…) est une de ses étiquettes.
- **Chaque image porte sa source** : la vôtre, ou le titre du document, son éditeur et son lien, affichés sous l’image. Une banque ou un programme est **privé** (seul son propriétaire le voit) jusqu’à ce que son propriétaire le partage.
- **Programmes** : les exercices choisis dans une ou plusieurs banques, dans un ordre, chacun avec son propre dosage au besoin (ou celui d’un objectif : endurance 15 × 3 avec 30 s de repos, force 10 × 3 avec 90 s, puissance 5 × 4 avec 3 min, pour les personnes déjà entraînées), les moments de la journée (matin, midi, soir) et les jours de la semaine. « Configurer » a quatre onglets : choisir, ordonner (avec les positions dans l’ordre où vous les faites, ou masquées), dosage, réglages. Au-dessus, la durée de la séance de chaque moment et le total de la semaine, à mesure que le dosage change ; chaque exercice montre son propre temps dans l’onglet du dosage.
- **Aujourd’hui** : une case par moment de la journée pour chaque exercice, cochée quand c’est fait, une barre de progression, la semaine et la minuterie. La minuterie part du dosage (mise en place, maintien, repos, repos entre les séries ; ou une durée ; ou un compte). Ses valeurs (la charge aussi, de 2,5 kg ou 5 lb) se changent sur le moment et se gardent comme « mon dosage », l’écran reste allumé, et à la fin elle coche la case suivante. Sous la date, la durée prévue de la séance de chaque moment (« Matin ≈ 12 min »). Chaque case cochée garde la charge utilisée : un exercice montre celles de ses derniers jours (« Avant : 50 lb (19 déc.) »), et `GET /api/exercises/:id/loads` donne son historique dans tous les programmes.
- **Hors ligne** : une fois ouverte, la page et les images sont gardées par un service worker (`public/sw.js`), le programme par le navigateur (`localStorage`). Les cases et dosages faits sans réseau attendent dans une file et partent au retour du réseau ; chaque case garde l’heure où elle a été cochée, si bien que deux appareils s’accordent (la plus récente l’emporte, par exercice, jour et moment).
- **Partager avec un groupe descaps** (les groupes créés dans Potluck ou Pigeon, et leurs sous-groupes) : une banque ou un programme peut être partagé avec des groupes entiers ou des sous-groupes de son propriétaire. Leurs membres le lisent, ne le modifient jamais, et voient qui l’a partagé et où ; qui quitte le groupe perd l’accès. Un programme partagé montre ses exercices, dosages, moments et jours, jamais les cases de son propriétaire.
- **« Faire une copie »** de ce qui vous est partagé : la copie est à vous, modifiable. Elle garde une ligne de crédit (« Copie de « Dos », de Ana », ou « Copie de la banque Pep … ») et chaque image garde sa source ; la copie d’une copie garde le premier crédit. Copier un programme copie ses exercices dans une nouvelle banque à vous, avec les dosages, moments et jours.
- **Banques Pep** : des banques de départ que tout compte connecté peut lire et copier, ou « commencer » (une copie et un programme d’un clic) : poids du corps avec une progression des pompes par niveaux, mobilité du matin, courtes séquences de tai-chi et de qi gong, équilibre (prévention des chutes), pauses au bureau, bas du dos, cou et épaules, gainage du tronc, étirements du soir, et un circuit de callisthénie de style militaire. Elles portent l’avis de santé. Leurs images sont dessinées sur cet ordinateur par un modèle d’images local à partir des bonshommes allumettes de Pep (`scripts/figures.mjs`), une fois pour chacun de neuf personnages : une femme, un homme ou une personne non genrée, chacun jeune adulte, adulte ou aîné, toujours dans les mêmes vêtements. Chaque compte choisit celui qu’il voit dans **Mon compte → Personnage des illustrations** (par défaut l’adulte non genré) ; un exercice qui n’a pas ce personnage montre le plus proche. Un exercice fait en étapes (un départ, puis la position atteinte) ou de chaque côté a une image pour chacun, montrées à tour de rôle avec l’étape indiquée. Les bonshommes allumettes ne servent que de référence au modèle : ils ne s’affichent que là où aucune image n’a encore été dessinée. Seul un éditeur (`PEP_EDITORS`) publie une banque comme banque Pep, et seulement si les droits de rendre publique chaque image externe sont confirmés (qui et quand) ; une copie ne garde jamais cette confirmation.
- **Les textes des banques dans votre langue** : une banque, un programme ou un exercice peut porter ses textes dans d’autres langues. Chacun le voit dans sa langue, son propriétaire compris, marqué « Traduit automatiquement » quand c’est le cas ; les formulaires qui changent ses textes (le nom de la banque, l’éditeur d’exercice, les réglages du programme) montrent le texte tel qu’écrit, pour qu’une traduction ne le remplace jamais. Une copie se fait dans la langue de qui la fait. Changer un texte retire ses traductions, qui ne disent plus la même chose. Les banques Pep sont traduites dans les 12 langues ; Pep n’appelle jamais lui-même un service de traduction.
- **Ce que travaille un exercice** : chaque exercice peut porter des étiquettes d’un vocabulaire fixe (`shared/tags.ts`, traduit comme le reste de la page) : sa région (haut du corps, tronc, bas du corps, corps entier), ses muscles principaux et secondaires (19 groupes), ses articulations, son type (force, mobilité, étirement, équilibre, cardio, respiration) et son mouvement (pousser, tirer, squat, charnière de hanche, fente, rotation, gainage, marche et port de charge). Elles s’affichent en pastilles sur l’exercice, et une banque se filtre par type, région, muscle ou articulation. Les étiquettes viennent avec un fichier de banque (les banques Pep et celle du genou sont étiquetées) ; réimporter un fichier apporte ses étiquettes à la banque déjà importée, et rien d’autre. Il n’y a pas encore d’écran pour étiqueter.
- **Rappels** (`#reminders`, depuis le menu du compte et la page du jour) : une liste de rappels pour le compte, chacun avec une heure (un quart d’heure), ses jours de la semaine, et un programme ou tous, par exemple 7 h 30 en semaine pour le genou, 9 h le week-end pour tous. Chaque appareil active les rappels pour lui-même (la permission des notifications est demandée seulement à ce moment) et reçoit les rappels du compte à leur heure, selon sa propre horloge (Web Push), seulement les jours où ce que vise le rappel a encore des exercices à cocher. Toucher la notification ouvre le jour. Sur iPhone et iPad, ils marchent seulement quand Pep est sur l’écran d’accueil (iOS 16.4 ou plus récent) ; la page explique comment faire. Le serveur les envoie avec ses propres clés VAPID par le service de notifications du navigateur, sans service payant : un petit Worker avec un déclencheur cron (`worker/`, tous les quarts d’heure, les heures que la page propose) trouve les rappels dus, puisque les Pages Functions ne peuvent pas tourner selon un horaire.
- **Groupes** (`#groups`) : pour chacun de vos groupes, un interrupteur pour lui montrer comment vont vos journées — les cases cochées sur les cases prévues, par jour, sur deux semaines, rien d’autre. Désactivé par défaut, groupe par groupe.
- **Importer une banque d’un fichier** (format `pep-bank/1`, plus bas), avec ses images et un programme. Importer deux fois le même fichier ouvre le premier import.
- **La page du genou d’avant Pep** (« Exercices – prothèse du genou », physio.descaps.ca) : ses 20 exercices deviennent un fichier de banque (`scripts/genou-bundle.mjs`). Si cette page a laissé ses réglages dans le navigateur (`ex-genou-*` dans `localStorage`), Pep propose une fois de les reprendre dans le programme : les exercices choisis, leur ordre, les positions masquées, les dosages, les notes et les cases cochées. Rien n’est effacé de l’ancienne page.

La langue vient du témoin `lang` (commun à toutes les applis de descaps.ca), puis du compte, puis du navigateur, sinon l’anglais ; le menu du haut la change (celui de descaps-common).

Pep est un logiciel libre ([AGPL-3.0](LICENSE)) : vous pouvez l’héberger vous-même ou proposer des améliorations. Si vous mettez en ligne une version modifiée, la licence demande d’en publier le code.

## Comptes : communs à toutes les applis de descaps.ca

Pep utilise les comptes communs de descaps.ca ([descaps-common](https://github.com/jocgir/descaps-common)), comme [Potluck](https://github.com/jocgir/potluck), [Pigeon](https://github.com/jocgir/pigeon) et [Popote](https://github.com/jocgir/popote) : un compte et une session pour toutes les applis. La connexion (`#signin`) et « Mon compte » (`#account`) sont le formulaire et la page de descaps-common, dessinés dans le cadre de Pep (`mountSignIn`, `mountAccountPage`). Le serveur monte les gestionnaires de descaps-common sous `/api/auth` et `/api/account` (`server/auth.ts`), qui n’envoient leurs codes que dans l’apparence de Pep. Le logo ouvre les autres applis de descaps.ca, pour tout le monde (le sélecteur d’applis de descaps-common ; l’accueil de Pep en premier).

Ce qu’il faut :

- `wrangler.toml` relie la base commune (celle de Potluck, `PL`) : comptes, sessions, adresses, codes. Pep n’en change jamais le schéma.
- Le **secret `ACCOUNTS_SECRET`**, le même dans toutes les applis de descaps.ca (`npx wrangler pages secret put ACCOUNTS_SECRET`).
- **`COOKIE_DOMAIN = "descaps.ca"`** : le témoin de session vaut dans toutes les applis, physio.descaps.ca comprise.
- Sur une autre adresse (`*.pages.dev`), la page renvoie vers `PEP_URL`.

## Organisation

| Fichier | Rôle |
|---|---|
| `public/index.html`, `public/style.css`, `public/sw.js`, `public/manifest.webmanifest`, `public/icons/` | Le cadre de la page, ses styles, le service worker (hors ligne), la description de l’appli installable et ses icônes (des PNG tirés de `icon.svg` : iOS et Android veulent du PNG ; iOS prend `apple-touch-icon.png`, sinon il affiche une lettre sur une tuile de couleur) |
| `src/ui/*.ts` | L’interface, un module par vue : le jour (`today`, avec `timer`), les programmes et « Configurer » (`program`), les banques (`bank`), un exercice et ses images (`exercise`, avec `images`, qui réduit une image dans le navigateur), l’import d’un fichier (`importer`), les réglages de l’ancienne page du genou (`legacy`), l’accueil, le démarrage et les listes (`home`), les groupes et les résultats qu’on leur montre (`groups`), la connexion et le compte (`signin`, `account`), les rappels (`reminders`, avec `push` : l’abonnement de cet appareil) ; et les outils (`share` : le choix des groupes et sous-groupes ; `offline` : le programme gardé et les files ; `session`, `show`, `layout`, `dom`, `api`, `lang`, `nav`, `apps`). `main.ts` lit l’adresse (`#today=<programme>`, `#program=…&tab=…`, `#programs`, `#banks`, `#bank=…`, `#exercise=…`, `#newexercise=<banque>`, `#import`, `#groups`, `#reminders`, `#signin`, `#account`). `npm run build:ui` les regroupe dans `public/app.js` et un morceau par langue (générés, pas dans git) |
| `functions/api/[[path]].ts` | Le routeur de l’API (Cloudflare Pages Functions) : les écritures doivent être en JSON (415 sinon), chaque route a une taille maximale |
| `server/*.ts` | L’API : la session (`account`), les montages de connexion et de compte (`auth`), banques, exercices et images (`library`), programmes, leurs éléments et les cases (`programs`), l’import d’un fichier de banque (`importer`), qui lit quoi et les résultats montrés aux groupes (`sharing`), les copies (`copies`), les rappels : les routes de la page et l’envoi planifié (`reminders`), Web Push avec WebCrypto seulement, VAPID et aes128gcm (`webpush`) |
| `shared/*.ts` | Commun au serveur et à la page : les types de l’API (`api.ts`) et les règles (`rules.ts` : positions, moments, limites et valeurs par défaut du dosage, le plan de la minuterie, jours et semaines, fusion des cases ; `duration.ts` : la durée d’un exercice et d’une séance, d’après le plan de la minuterie ; `reminders.ts` : quels rappels sont dus) |
| `locales/server/<langue>.json`, `locales/ui/<langue>.json` | Les catalogues, en ICU MessageFormat ; le français est la source. L’API répond aux erreurs par `{ error, code }` |
| `migrations/*.sql` | Les tables D1 de Pep, suivies dans `pep_migrations` |
| `scripts/genou-bundle.mjs` | Fait le fichier de la banque du genou à partir du dossier exercices-genou (plus bas) |
| `scripts/dev-account.mjs` | Crée un compte local prêt à l’emploi |
| `scripts/pep-banks.mjs`, `scripts/figures.mjs`, `banks/*.json` | Les banques Pep : leurs exercices et leurs dessins (un personnage construit à partir des angles de ses membres, en SVG), écrits en fichiers de banque dans `banks/` (dans git : le contenu et les dessins sont originaux) |
| `worker/index.ts`, `worker/wrangler.example.toml` | Le Worker des rappels : un déclencheur cron tous les quarts d’heure, lié à la base de Pep, envoie les rappels dus (`server/reminders.ts`) ; votre `worker/wrangler.toml` n’est pas dans git |
| `scripts/vapid-keys.mjs` | Fait la paire de clés VAPID des rappels (`npm run vapid-keys`) |
| `wrangler.example.toml` | Modèle de la configuration Cloudflare ; votre `wrangler.toml` n’est pas dans git |

### Comment c’est rangé

`banks` → `exercises` (en ordre, avec leur dosage) → `exercise_images` → `images` (le fichier en BLOB, son cadrage, sa source : `own` ou `external` avec titre, éditeur, lien et note, et `public_rights_confirmed_by` / `_at`, vides tant que personne n’a confirmé les droits pour rendre publique une image externe, pour plus tard). `programs` (moments, jours, ordre des positions, positions masquées) → `program_items` (un par exercice, actif ou non, avec son propre dosage, sa note, ses moments et ses jours) → `checks` (compte, élément, jour, moment, fait, heure de la case). `banks.visibility` vaut `public` pour une banque Pep. `shares` (une banque ou un programme, un groupe ou un sous-groupe, et son groupe) ; `banks.parent` / `programs.parent` et `attribution` (JSON : nom, auteur, banque Pep ou non) pour une copie ; `result_shares` (un compte, un groupe à qui il montre ses résultats). `banks.lang` / `programs.lang` (la langue dans laquelle les textes sont écrits ; un exercice est dans celle de sa banque) et `i18n` sur les banques, programmes et exercices (JSON : les textes dans d’autres langues, `mt` pour une traduction automatique ; `server/translations.ts`). `exercises.tags` (JSON : regions, primary, secondary, joints, types, patterns). Qui est dans un groupe se lit dans la base commune à chaque requête ; Pep n’y écrit jamais.

Une image est servie à `/api/images/<id>` sans session et gardée en cache pour de bon : son identifiant est aléatoire, jamais réutilisé, et elle ne s’attache qu’aux exercices de son propriétaire. Un dessin (SVG) est servi isolé, sans rien à exécuter. Les images rattachées à rien depuis une heure sont supprimées. Limites : 100 banques, 300 exercices par banque, 2000 images (400 Ko chacune) par compte.

### Le fichier de banque (`pep-bank/1`)

```json
{ "format": "pep-bank/1", "origin": "un identifiant stable de sa provenance",
  "bank": { "name": "…", "description": "…" },
  "exercises": [{ "name": "…", "position": "sitting", "reps": 10, "hold": 5, "extKey": "…",
                  "images": [{ "data": "data:image/jpeg;base64,…", "fit": "cover",
                               "source": { "kind": "external", "title": "…", "publisher": "…", "url": "…" } }] }],
  "program": { "name": "…", "active": ["extKey d’un exercice choisi au départ"] } }
```

La page envoie les images une à une (`POST /api/images`), puis la banque avec leurs identifiants (`POST /api/import`), si bien qu’aucune requête n’est trop grosse. Une `origin` déjà importée par le compte ouvre le premier import.

## L’essayer en local

Pas besoin de compte Cloudflare.

```bash
npm install
cp wrangler.example.toml wrangler.toml
printf 'ACCOUNTS_SECRET=local-secret\nDEV=1\n' > .dev.vars
npm run db:local
npm run dev:account
npm run dev
```

Ouvrez ensuite http://localhost:8791 et inscrivez-vous avec n’importe quelle adresse : avec `DEV=1`, le code s’affiche sur la page. `npm run dev:account` crée un compte prêt à l’emploi (`move@example.test`) et dit quel témoin régler.

## Publier les banques Pep

```bash
node scripts/pep-banks.mjs
```

écrit les dix fichiers de banque dans `banks/`, avec leurs traductions, et les images de `banks/images/<banque>/<nom>-<personnage>.jpg` s’il y en a (les étapes et les côtés d’un exercice sont dans `STEPS` du script ; l’autre côté est la même image en miroir, `-miroir.jpg`). Les textes sont écrits en français dans le script, qui les liste dans `banks/i18n/fr.json` ; `banks/i18n/<langue>.json` en sont les traductions automatiques, faites à partir de ce fichier avec un petit modèle peu coûteux (Claude Haiku), une langue à la fois, puis vérifiées : `node scripts/pep-banks.mjs --check` échoue si un texte manque ou a perdu un nombre ou une ligne. Après avoir changé un texte, retraduisez les clés changées de la même façon. Le fichier de banque indique `"lang": "fr"` et donne les traductions de chaque texte dans `i18n`. Un éditeur (son identifiant de compte dans `PEP_EDITORS`, dans `wrangler.toml`) importe chacun (**Banques → Importer une banque à partir d'un fichier**), puis l’ouvre et coche **Publier comme banque Pep**. Décocher rend la banque privée de nouveau ; les copies déjà faites restent à leurs propriétaires. Importer un fichier de nouveau apporte ses nouvelles étiquettes et images à la banque déjà là (une image changée remplace l’ancienne, une que le fichier n’a plus s’en va), sans rien changer d’autre.

Ces images sont faites localement, sans service payant : `node scripts/pep-banks.mjs --kit DOSSIER BANQUE` écrit le dessin de chaque exercice, son squelette OpenPose et une consigne par personne (`jobs.json`) ; `node scripts/kit-draw.mjs DOSSIER` les envoie à l’API de l’app Draw Things (FLUX.3 [klein], avec le dessin comme image de référence) et garde les essais dans `DOSSIER/essais/`. Celles choisies vont dans `banks/images/<banque>/` en JPEG (768 px).

## Importer le programme du genou

Les images de la page du genou viennent de documents : le fichier de banque se fait sur votre ordinateur et s’importe dans votre compte, où il reste privé. Il ne va jamais dans le dépôt (`export/` est ignoré par git), et les PDF des documents ne sont jamais publiés.

```bash
node scripts/genou-bundle.mjs ../exercices-genou
```

Puis dans Pep : **Banques → Importer une banque d’un fichier**, et choisissez `export/genou.json`. Déjà importée ? La réimporter n’apporte que les étiquettes des exercices (faites dans `scripts/genou-bundle.mjs`) : aucune image n’est renvoyée. La banque (20 exercices, chaque image avec sa source) et le programme « Genou » sont créés, et le jour s’ouvre. Ouvrez ensuite Pep une fois dans le navigateur où vous utilisiez l’ancienne page (ou physio.descaps.ca, une fois qu’elle mène à Pep) : il propose d’en reprendre les réglages.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

`npm run lint` vérifie le style du code et les erreurs courantes avec [Biome](https://biomejs.dev) (`biome.json`) ; `npm run format` corrige ce qui peut l'être.

- `test/duration.test.ts` : la durée d’un exercice pour chaque sorte de dosage, d’un côté ou des deux, d’une séance avec ses transitions (plus longues quand la position change), et des moments d’un programme sur un jour et sur une semaine.
- `test/rules.test.ts` : les dosages et leurs limites, le plan de la minuterie, jours et semaines, les exercices du jour, la fusion des cases de deux appareils.
- `test/i18n.test.ts` : `checkCatalogs` ne trouve rien de manquant ni d’invalide, chaque message se met en forme dans chaque langue, chaque langue est traduite, et l’appli s’appelle Pep partout.
- `test/migrations.test.ts` : les migrations s’appliquent dans l’ordre sur une base SQLite vide, avec leurs contraintes.
- `test/reminders.test.ts` : quels rappels sont dus : les heures au quart d’heure, les fuseaux (de part et d’autre de minuit et de l’heure d’été, le jour de la semaine de l’appareil), les jours, la fenêtre et une fois par jour par appareil, et les cases du jour pas encore cochées dans les programmes que vise un rappel.
- `test/push.test.mjs` : le chiffrement Web Push donne exactement l’exemple de la RFC 8291 et s’ouvre avec les clés du navigateur, l’en-tête VAPID se vérifie, seuls les services de notifications des navigateurs sont acceptés, et l’envoi planifié sur les migrations (SQLite déguisé en D1) envoie chaque rappel une fois, dans la langue de l’appareil, et retire un abonnement que le service ne connaît plus.
- `test/api.test.mjs` démarre l’appli sur des bases locales jetables (les migrations de Pep et le vrai schéma de la base commune, des comptes inventés) et s’en sert comme la page : la session, l’inscription par code, les écritures en JSON seulement, banques, exercices et images avec leurs sources, l’isolement des dessins, la confidentialité entre comptes, les programmes et leurs éléments, les cases de deux appareils (la plus récente l’emporte), l’import d’un fichier deux fois, la suppression ; le partage avec un groupe ou un sous-groupe (membres seulement, en lecture), les copies avec leur crédit et la source des images, la publication d’une banque Pep (éditeurs seulement, droits confirmés), les résultats montrés à un groupe (sur demande, rien d’autre), l’import des fichiers des banques Pep, l’activation des rappels pour un appareil, et la liste des rappels du compte (son propre compte et ses programmes seulement).

Les tests roulent aussi sur GitHub pour chaque PR.

## L’héberger sur votre compte Cloudflare (gratuit)

1. `npx wrangler login`.
2. `cp wrangler.example.toml wrangler.toml`, mettez l’identifiant de la base commune (celle de Potluck) dans le bloc `PL`, gardez `COOKIE_DOMAIN`, et réglez `ACCOUNTS_SECRET` (le même que dans les autres applis) : `npx wrangler pages secret put ACCOUNTS_SECRET`.
3. `npx wrangler d1 create pep`, et copiez son `database_id` dans le bloc `DB`.
4. `npm run db:remote`.
5. `npm run deploy`. Il ne déploie que la dernière `main` : il vérifie d’abord (`scripts/deploy-check.mjs`, aussi lancé par `npm run deploy:reminders`) que la branche est `main`, qu’elle est le même commit que `origin/main`, qu’aucun fichier suivi n’est modifié et que les paquets installés sont ceux de `package-lock.json`, et s’arrête sinon.
6. **Workers & Pages → pep → Custom domains** : ajoutez `pep.descaps.ca`.
7. Rappels (facultatif) : `npm run vapid-keys` fait une paire de clés. Mettez la clé publique dans `VAPID_PUBLIC_KEY` dans `wrangler.toml` et dans `worker/wrangler.toml` (copié de `worker/wrangler.example.toml`, avec le même identifiant `DB`). Gardez la clé privée dans un gestionnaire de mots de passe, puis réglez-la sur les deux : `npx wrangler pages secret put VAPID_PRIVATE_KEY` et `npx wrangler secret put VAPID_PRIVATE_KEY -c worker/wrangler.toml`. Ensuite `npm run deploy` et `npm run deploy:reminders`. Changer de clés plus tard oblige chaque appareil à réactiver ses rappels.

## La suite

- **Ajuster la durée estimée** : l’estimation (`shared/duration.ts`) est le plan de la minuterie plus des hypothèses dans `PACE` (entrer et sortir d’un maintien, une répétition comptée, changer de côté, passer d’un exercice ou d’une position à l’autre). La minuterie sait quand elle commence et quand elle finit : si elle gardait ces heures avec chaque case (`checks` aurait `started_at`), on pourrait ajuster ces hypothèses à ce que les gens prennent vraiment, pour tous (un meilleur `PACE`) ou par compte (« vous prenez d’habitude 20 % de plus »), en comparant chaque séance gardée à son estimation. Pas fait : rien n’est encore gardé.
- **Traduire vos propres banques** : un bouton « Traduire » demanderait un service de traduction appelé par le serveur (Workers AI de Cloudflare, gratuit jusqu’à un quota quotidien, ou l’API d’Anthropic avec une clé et un petit coût par banque), chaque texte traduit une fois et gardé avec sa ligne. Pas fait : c’est au propriétaire de décider.
- **Étiquettes, la suite** : un écran pour étiqueter ses propres exercices (cases à cocher, ou une silhouette à cliquer), des programmes qui font tourner ce qu’ils travaillent d’un jour à l’autre, un avertissement quand un programme délaisse une région ou un muscle, et des filtres « à éviter si … » (un genou douloureux : aucun exercice qui charge le genou).
- **V3, la communauté** : des banques que chacun peut publier, signalement et modération. (Son troisième volet, d’autres banques Pep illustrées, est fait : bas du dos, cou et épaules, gainage, étirements du soir, callisthénie militaire.)

## Déploiement automatique

Chaque fusion dans `main` est déployée par GitHub Actions (la tâche `deploy` de `.github/workflows/tests.yml`) une fois les tests réussis. `npm run deploy` fonctionne toujours à la main. Le dépôt a besoin de ces secrets Actions : `CLOUDFLARE_API_TOKEN` (permissions : Cloudflare Pages Edit et D1 Read) et `CLOUDFLARE_ACCOUNT_ID`, plus `WRANGLER_TOML`, le contenu de votre `wrangler.toml` : après avoir modifié ce fichier, lancez `gh secret set WRANGLER_TOML < wrangler.toml`.

Les migrations restent manuelles : une fusion qui en apporte une n’est pas déployée tant qu’elle n’est pas appliquée (`npm run db:remote`) ; relancez ensuite la tâche échouée.

## Contribuer

Faites une copie (fork), une branche, puis une PR ; `npm test`, `npm run typecheck` et `npm run lint` doivent passer. N’ajoutez jamais de vraies données (noms, courriels, informations de santé) ni d’images tirées de documents au dépôt : `test/` n’utilise que des données inventées. Un nouveau texte reçoit une clé dans chaque catalogue de son côté, le français d’abord.
