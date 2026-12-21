-- Who an image shows, for the pictures drawn once per person (a woman, a man): null for any other image.
ALTER TABLE images ADD COLUMN figure TEXT CHECK (figure IN ('woman', 'man'));

-- An account's choices in Pep (the account itself lives in the shared database, which Pep never writes):
-- whom the exercises' pictures show (null: everyone).
CREATE TABLE account_prefs (
  account TEXT PRIMARY KEY,
  figure  TEXT CHECK (figure IN ('woman', 'man')),
  updated TEXT NOT NULL
);
