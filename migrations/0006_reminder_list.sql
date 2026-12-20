-- Reminders become a list, per account: each has a time (minutes after midnight, a quarter hour), the days of the week
-- it goes on (JSON array, 0 = Sunday … 6), and the program it is about (NULL: all the account's programs). Every device
-- of the account with reminders on (push_subscriptions) gets them, at that time on its own clock. A reminder goes only
-- when what it is about still has exercises to check off that day.
CREATE TABLE reminders (
  id         TEXT PRIMARY KEY,
  account    TEXT NOT NULL,
  time       INTEGER NOT NULL CHECK (time BETWEEN 0 AND 1439),
  days       TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  program_id TEXT REFERENCES programs(id) ON DELETE CASCADE,
  created    TEXT NOT NULL
);
CREATE INDEX reminders_account ON reminders(account);

-- The local date (YYYY-MM-DD) a reminder was last considered for a device, so it goes at most once a day.
CREATE TABLE reminder_sends (
  endpoint    TEXT NOT NULL REFERENCES push_subscriptions(endpoint) ON DELETE CASCADE ON UPDATE CASCADE,
  reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  PRIMARY KEY (endpoint, reminder_id)
);
CREATE INDEX reminder_sends_reminder ON reminder_sends(reminder_id);

-- The times a device had per slot become the account's first reminders (from one of its devices), on every day, for
-- all its programs, moved to the nearest quarter hour.
INSERT INTO reminders (id, account, time, created)
  SELECT lower(hex(randomblob(9))), account, min(((t + 7) / 15) * 15, 1425), updated FROM (
    SELECT endpoint, account, morning t, updated FROM push_subscriptions
    UNION ALL SELECT endpoint, account, noon, updated FROM push_subscriptions
    UNION ALL SELECT endpoint, account, evening, updated FROM push_subscriptions)
  WHERE endpoint IN (SELECT min(endpoint) FROM push_subscriptions GROUP BY account);

ALTER TABLE push_subscriptions DROP COLUMN morning;
ALTER TABLE push_subscriptions DROP COLUMN noon;
ALTER TABLE push_subscriptions DROP COLUMN evening;
ALTER TABLE push_subscriptions DROP COLUMN sent_morning;
ALTER TABLE push_subscriptions DROP COLUMN sent_noon;
ALTER TABLE push_subscriptions DROP COLUMN sent_evening;
