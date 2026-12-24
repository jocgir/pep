-- Whom a picture shows (its persona, step and side) may now be chosen in the exercise's editor. Such a choice is the
-- owner's: importing the bank's file again neither replaces nor removes the picture.
ALTER TABLE images ADD COLUMN by_hand INTEGER NOT NULL DEFAULT 0 CHECK (by_hand IN (0, 1));
