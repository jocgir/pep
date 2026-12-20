-- What an exercise works (shared/tags.ts): JSON { regions, primary, secondary, joints, types, patterns }, each a list of
-- values of a fixed vocabulary. NULL: not tagged.
ALTER TABLE exercises ADD COLUMN tags TEXT;
