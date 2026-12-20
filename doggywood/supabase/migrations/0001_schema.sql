-- Doggywood Pet Grooming: core schema.
-- Column names are the snake_case of the TypeScript types in src/shared/types.ts,
-- with these renames (see src/worker/repo/supabase.ts):
--   bookings.date -> appt_date, leave.from/to -> starts_on/ends_on,
--   closed_dates.date -> closed_on, outbox.to -> recipient.
-- Ids are text so the seed's readable ids (gr_kerry...) and app-generated UUIDs both fit.
-- Every table carries tenant_id so the white-label codebase can host more salons later.

create extension if not exists btree_gist;

-- Roles: owner/admin (Debbie), staff (groomers), client (dog owners).
create table if not exists profiles (
  id          text primary key,              -- auth.users.id
  tenant_id   text not null default 'doggywood',
  role        text not null default 'client' check (role in ('client','staff','owner','admin')),
  name        text not null default '',
  client_id   text,
  groomer_id  text,
  created_at  timestamptz not null default now()
);

create table if not exists clients (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  first_name  text not null,
  last_name   text not null default '',
  mobile      text not null,                 -- E.164
  email       text,
  user_id     text,                          -- auth.users.id once they sign in
  created_at  timestamptz not null default now()
);
create unique index if not exists clients_mobile_uq on clients (tenant_id, mobile);
create index if not exists clients_user_idx on clients (user_id);

create table if not exists dogs (
  id                    text primary key,
  tenant_id             text not null default 'doggywood',
  client_id             text not null references clients(id) on delete cascade,
  name                  text not null,
  breed                 text not null default '',
  sex                   text check (sex in ('male','female')),
  birth_date            date,
  weight_kg             numeric(5,1),
  size                  text not null check (size in ('small','medium','large','giant')),
  coat_notes            text,
  temperament           text[] not null default '{}',   -- nervous, senior, rescue, reactive, puppy, first_groom
  vaccination_notes     text,
  vet_notes             text,
  photo_url             text,
  social_photo_consent  boolean not null default false, -- Facebook consent gate
  created_at            timestamptz not null default now()
);
create index if not exists dogs_client_idx on dogs (client_id);

create table if not exists groomers (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  name        text not null,
  initials    text not null,
  role        text not null default 'Groomer',
  bio         text,
  avatar_url  text,
  -- { days: [1..5], startMin, endMin } within Mon–Fri 09:00–17:00 (540–1020)
  working     jsonb not null default '{"days":[1,2,3,4,5],"startMin":540,"endMin":1020}',
  skills      text[] not null default '{}',
  active      boolean not null default true,
  is_owner    boolean not null default false,  -- the owner is always bookable
  user_id     text,
  check (active or not is_owner)
);

create table if not exists leave (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  groomer_id  text not null references groomers(id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,
  kind        text not null check (kind in ('holiday','sick','training','other')),
  note        text,
  start_min   int check (start_min between 540 and 1020),
  end_min     int check (end_min between 540 and 1020),
  check (ends_on >= starts_on)
);
create index if not exists leave_groomer_idx on leave (groomer_id, starts_on);

-- Extra closures and bank-holiday overrides (Scottish bank holidays are built into the app).
create table if not exists closed_dates (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  closed_on   date not null,
  reason      text not null default 'Salon closed',
  kind        text not null default 'salon_closed' check (kind in ('bank_holiday','salon_closed','open_override'))
);
create unique index if not exists closed_dates_uq on closed_dates (tenant_id, closed_on);

-- Yearly standing series (owner/admin only; see 0002_rls.sql).
create table if not exists series (
  id                text primary key,
  tenant_id         text not null default 'doggywood',
  client_id         text not null references clients(id) on delete cascade,
  dog_id            text not null references dogs(id) on delete cascade,
  groomer_id        text not null references groomers(id),
  package_id        text not null,
  interval_weeks    int not null check (interval_weeks in (4,6,8,12)),
  weekday           int not null check (weekday between 1 and 5),
  start_min         int not null check (start_min between 540 and 1020),
  start_date        date not null,
  end_date          date not null,
  status            text not null default 'active' check (status in ('active','cancelled','completed')),
  send_year_summary boolean not null default true,
  reminders48h      boolean not null default true,
  created_by        text not null,
  created_at        timestamptz not null default now()
);

create table if not exists bookings (
  id                     text primary key,
  tenant_id              text not null default 'doggywood',
  reference              text not null,
  access_token           text not null,
  client_id              text not null references clients(id) on delete cascade,
  dog_id                 text not null references dogs(id) on delete cascade,
  groomer_id             text not null references groomers(id),
  package_id             text not null,
  add_on_ids             text[] not null default '{}',
  appt_date              date not null,
  start_min              int not null check (start_min >= 540),
  ready_min              int not null,
  end_min                int not null check (end_min <= 1020 and end_min > start_min),
  status                 text not null default 'booked' check (status in ('booked','checked_in','bathing','drying_styling','ready_for_collection','collected','cancelled','no_show')),
  source                 text not null default 'client' check (source in ('client','owner','series')),
  series_id              text references series(id) on delete set null,
  occurrence             int,
  intake                 jsonb not null,   -- coat, temperament, vaccination/vet/groomer notes, consent, policyAccepted
  size_at_booking        text not null,
  price                  jsonb not null,   -- pence: base, sizeUplift, addOns, matting, total, deposit
  deposit_paid           boolean not null default false,
  consultation_required  boolean not null default false,
  note                   text,
  moved_reason           text,
  rescheduled_from       jsonb,
  status_history         jsonb not null default '[]',
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  -- Weekdays only: Postgres isodow 6/7 = Sat/Sun.
  check (extract(isodow from appt_date) between 1 and 5),
  -- The blocked interval, in minutes after midnight on that date.
  slot int4range generated always as (int4range(start_min, end_min, '[)')) stored
);
create unique index if not exists bookings_reference_uq on bookings (tenant_id, reference);
create index if not exists bookings_date_idx on bookings (tenant_id, appt_date);
create index if not exists bookings_series_idx on bookings (series_id);
create index if not exists bookings_dog_idx on bookings (dog_id, appt_date);

-- No double-booking: one groomer can't have two live bookings overlapping on the same day.
alter table bookings drop constraint if exists bookings_no_overlap;
alter table bookings add constraint bookings_no_overlap
  exclude using gist (groomer_id with =, appt_date with =, slot with &&)
  where (status not in ('cancelled','no_show'));

create table if not exists social_posts (
  id             text primary key,
  tenant_id      text not null default 'doggywood',
  template       text not null default 'custom',
  caption        text not null,
  dog_id         text references dogs(id) on delete set null,
  before_url     text,
  after_url      text,
  status         text not null default 'draft' check (status in ('draft','scheduled','published','failed')),
  scheduled_for  timestamptz,
  published_at   timestamptz,
  fb_post_id     text,
  error          text,
  attempts       int not null default 0,
  practice       boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists social_posts_due_idx on social_posts (status, scheduled_for);

-- Consent gate at the database too: a post with photos must name a dog whose owner opted in.
create or replace function enforce_social_photo_consent() returns trigger language plpgsql as $$
begin
  if (new.before_url is not null or new.after_url is not null) then
    if new.dog_id is null or not exists (select 1 from dogs d where d.id = new.dog_id and d.social_photo_consent) then
      raise exception 'social_photo_consent: this dog''s owner has not agreed to photos on Facebook';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists social_posts_consent on social_posts;
create trigger social_posts_consent before insert or update on social_posts
  for each row execute function enforce_social_photo_consent();

create table if not exists outbox (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  channel     text not null check (channel in ('sms','email','push')),
  recipient   text not null,
  subject     text,
  body        text not null,
  kind        text not null,
  booking_id  text,
  series_id   text,
  status      text not null,
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists outbox_booking_idx on outbox (booking_id, kind);

create table if not exists callback_requests (
  id          text primary key,
  tenant_id   text not null default 'doggywood',
  name        text not null,
  mobile      text not null,
  message     text,
  handled     boolean not null default false,
  created_at  timestamptz not null default now()
);
