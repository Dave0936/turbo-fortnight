-- The Facebook subjects and their starting words, which the owner can now edit.
-- Empty until she changes one: until then the app uses its own (src/shared/posts.ts).
alter table salon_settings add column if not exists post_subjects jsonb;
