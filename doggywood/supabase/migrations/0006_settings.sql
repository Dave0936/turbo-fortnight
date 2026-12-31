-- Owner-editable settings (src/shared/settings.ts), one photo per Facebook post,
-- and room for the salon to open earlier or later than 09:00-17:00.

create table if not exists salon_settings (
  id                 text not null,
  tenant_id          text not null default 'doggywood',
  packages           jsonb not null,
  add_ons            jsonb not null,
  sizes              jsonb not null,
  skills             jsonb not null,
  matting            jsonb not null,
  prices_confirmed   boolean not null default false,
  hours              jsonb not null,
  policy             jsonb not null,
  updated_at         timestamptz not null default now(),
  primary key (tenant_id, id)
);
alter table salon_settings enable row level security;
create policy salon_settings_owner_all on salon_settings for all using (is_owner()) with check (is_owner());

-- The cancellation policy as it stood when the visit was booked.
alter table bookings add column if not exists terms jsonb;

-- The owner can add her own dog sizes. The app checks a dog's size is one of them.
alter table dogs drop constraint if exists dogs_size_check;

-- The app checks times against the salon's own hours, which the owner can change.
alter table leave    drop constraint if exists leave_start_min_check;
alter table leave    drop constraint if exists leave_end_min_check;
alter table leave    add constraint leave_times_check check (start_min between 0 and 1440 and end_min between 0 and 1440);
alter table series   drop constraint if exists series_start_min_check;
alter table series   add constraint series_start_min_check check (start_min between 0 and 1440);
alter table bookings drop constraint if exists bookings_start_min_check;
alter table bookings drop constraint if exists bookings_end_min_check;
alter table bookings drop constraint if exists bookings_check;
alter table bookings add constraint bookings_times_check check (start_min >= 0 and end_min > start_min and end_min <= 1440);

-- One photo per post. Where there was a pair, keep the "after".
alter table social_posts add column if not exists photo_url text;
drop trigger if exists social_posts_consent on social_posts;
update social_posts set photo_url = coalesce(after_url, before_url) where photo_url is null;
alter table social_posts drop column if exists before_url;
alter table social_posts drop column if exists after_url;

create or replace function enforce_social_photo_consent() returns trigger language plpgsql as $$
begin
  if new.photo_url is not null then
    if new.dog_id is null or not exists (select 1 from dogs d where d.id = new.dog_id and d.social_photo_consent) then
      raise exception 'social_photo_consent: this dog''s owner has not agreed to photos on Facebook';
    end if;
  end if;
  return new;
end $$;
create trigger social_posts_consent before insert or update on social_posts
  for each row execute function enforce_social_photo_consent();
