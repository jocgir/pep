-- Pep V2: sharing with descaps groups, copies with attribution, results shown to a group, and « Banques Pep ».

-- A bank or a program shared with a group, or a sub-group of it (Potluck's families), the owner belongs to. Its
-- members read it (never change it) and may copy it. Who is in a group is read in the shared database at each
-- request, so someone who leaves loses access. kind: 'group' or 'family'; group_id: the group (of the family).
CREATE TABLE shares (
  item_kind TEXT NOT NULL CHECK (item_kind IN ('bank', 'program')),
  item_id   TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('group', 'family')),
  target    TEXT NOT NULL,
  group_id  TEXT NOT NULL,
  created   TEXT NOT NULL,
  PRIMARY KEY (item_kind, item_id, target)
);
CREATE INDEX shares_target ON shares(target, item_kind);

-- An account shows its daily results (the boxes ticked, per day) to the members of one of its groups. Opt-in, per
-- group; the row's presence is the consent, removed when the account stops sharing.
CREATE TABLE result_shares (
  account  TEXT NOT NULL,
  group_id TEXT NOT NULL,
  created  TEXT NOT NULL,
  PRIMARY KEY (account, group_id)
);
CREATE INDEX result_shares_group ON result_shares(group_id);

-- banks.visibility = 'public': a « Banque Pep », read by every signed-in account, published by Pep's editors (their
-- account ids in the PEP_EDITORS variable). Its images must be the editor's own, or have their rights confirmed.
-- A program copied from another one keeps where it comes from, like a bank (banks.parent, banks.attribution):
-- attribution is JSON { name, author, official }, shown on the copy.
ALTER TABLE programs ADD COLUMN parent TEXT;
ALTER TABLE programs ADD COLUMN attribution TEXT;
