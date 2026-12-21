-- The pictures drawn once per person now show one of several people (« personas »: a woman, a man or an androgynous
-- person, each young, adult or senior; shared/rules.ts), checked by the app. The first ones were the adult woman and man.
ALTER TABLE images ADD COLUMN persona TEXT;
UPDATE images SET persona = figure || '-adult' WHERE figure IS NOT NULL;
ALTER TABLE images DROP COLUMN figure;
-- Such a picture may be one of several of its exercise: a step of a sequence (1: the start, then the positions reached,
-- in order) and the side it is done on (1, or 2 for the other side), for exercises done on each side. Null for a picture
-- that is the only one.
ALTER TABLE images ADD COLUMN step INTEGER CHECK (step BETWEEN 1 AND 9);
ALTER TABLE images ADD COLUMN side INTEGER CHECK (side IN (1, 2));

-- Whom an account sees in the pictures (null: the default one).
ALTER TABLE account_prefs ADD COLUMN persona TEXT;
UPDATE account_prefs SET persona = figure || '-adult' WHERE figure IS NOT NULL;
ALTER TABLE account_prefs DROP COLUMN figure;
