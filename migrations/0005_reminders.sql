-- Reminders (Web Push): a device that turned them on. endpoint, p256dh and auth: its browser's push subscription (the
-- address its push service gives, and the keys a message is encrypted with). tz: its timezone (IANA name), lang: the
-- language of its notifications. morning, noon, evening: the time of each slot's reminder, in minutes after midnight on
-- the device's clock. sent_<slot>: the local date (YYYY-MM-DD) that slot's reminder was last considered, so it goes at
-- most once a day. A subscription the push service no longer knows (404, 410) is removed.
CREATE TABLE push_subscriptions (
  endpoint     TEXT PRIMARY KEY,
  account      TEXT NOT NULL,
  p256dh       TEXT NOT NULL,
  auth         TEXT NOT NULL,
  tz           TEXT NOT NULL,
  lang         TEXT NOT NULL DEFAULT 'fr',
  morning      INTEGER NOT NULL DEFAULT 480 CHECK (morning BETWEEN 0 AND 1439),
  noon         INTEGER NOT NULL DEFAULT 720 CHECK (noon BETWEEN 0 AND 1439),
  evening      INTEGER NOT NULL DEFAULT 1080 CHECK (evening BETWEEN 0 AND 1439),
  sent_morning TEXT,
  sent_noon    TEXT,
  sent_evening TEXT,
  created      TEXT NOT NULL,
  updated      TEXT NOT NULL
);
CREATE INDEX push_subscriptions_account ON push_subscriptions(account);
