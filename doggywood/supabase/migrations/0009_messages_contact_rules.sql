-- The texts and emails, contact details, drop-off notes and booking rules,
-- which the owner can now edit. Empty until she changes them: until then the
-- app uses its own (src/shared/settings.ts and src/shared/messages.ts).
alter table salon_settings add column if not exists messages jsonb;
alter table salon_settings add column if not exists contact  jsonb;
alter table salon_settings add column if not exists drop_off jsonb;
alter table salon_settings add column if not exists rules    jsonb;
