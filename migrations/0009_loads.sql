-- Loads: the weight lifted or pulled, in grams (shown in kilograms or pounds), in an exercise's dosage and in a
-- program's own; a machine's ratio (percent of the stack's weight really moved, a pulley at 90 %) on the exercise; and
-- the load used, kept with each check-off, for the exercise's history (its progression).
ALTER TABLE exercises ADD COLUMN load INTEGER;
ALTER TABLE exercises ADD COLUMN ratio INTEGER;
ALTER TABLE program_items ADD COLUMN load INTEGER;
ALTER TABLE checks ADD COLUMN load INTEGER;
CREATE INDEX checks_item ON checks(account, item_id, day);

-- The unit an account sees loads in (null: its language's region, en-US in pounds).
ALTER TABLE account_prefs ADD COLUMN unit TEXT CHECK (unit IN ('kg', 'lb'));
