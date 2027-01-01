-- Dogs removed from a client's record are kept (soft removal) so past visits
-- keep their name; the app hides any dog with removed_at set.
alter table dogs add column if not exists removed_at timestamptz;
