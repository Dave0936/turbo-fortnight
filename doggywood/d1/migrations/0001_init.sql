-- Doggywood Pet Grooming: Cloudflare D1 (SQLite) schema.
--
-- Each record is stored whole as JSON in `data`, exactly as the TypeScript
-- types in src/shared/types.ts describe it, so the Worker's services work the
-- same on D1, Supabase and the in-memory mock. The readable columns after
-- `data` are generated from it: they show up in the D1 console and carry the
-- indexes the app's lookups use. They can't drift from the record.
--
-- Rules Supabase enforces in Postgres (roles, the Facebook photo-consent gate,
-- one booking per groomer per slot) are enforced in the Worker, which is the
-- only thing that can reach a D1 database.
--
-- Apply: npx wrangler d1 migrations apply doggywood --remote

create table if not exists profiles (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  role        text generated always as (json_extract(data, '$.role')) virtual,
  name        text generated always as (json_extract(data, '$.name')) virtual,
  client_id   text generated always as (json_extract(data, '$.clientId')) virtual,
  groomer_id  text generated always as (json_extract(data, '$.groomerId')) virtual,
  primary key (tenant_id, id)
);

create table if not exists clients (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  first_name  text generated always as (json_extract(data, '$.firstName')) virtual,
  last_name   text generated always as (json_extract(data, '$.lastName')) virtual,
  mobile      text generated always as (json_extract(data, '$.mobile')) virtual,
  email       text generated always as (json_extract(data, '$.email')) virtual,
  primary key (tenant_id, id)
);
create index if not exists clients_mobile_idx on clients (tenant_id, mobile);

create table if not exists dogs (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  client_id   text generated always as (json_extract(data, '$.clientId')) virtual,
  name        text generated always as (json_extract(data, '$.name')) virtual,
  breed       text generated always as (json_extract(data, '$.breed')) virtual,
  size        text generated always as (json_extract(data, '$.size')) virtual,
  social_photo_consent integer generated always as (json_extract(data, '$.socialPhotoConsent')) virtual,
  primary key (tenant_id, id)
);
create index if not exists dogs_client_idx on dogs (tenant_id, client_id);

create table if not exists groomers (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  name        text generated always as (json_extract(data, '$.name')) virtual,
  role        text generated always as (json_extract(data, '$.role')) virtual,
  active      integer generated always as (json_extract(data, '$.active')) virtual,
  is_owner    integer generated always as (json_extract(data, '$.isOwner')) virtual,
  primary key (tenant_id, id)
);

create table if not exists leave (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  groomer_id  text generated always as (json_extract(data, '$.groomerId')) virtual,
  starts_on   text generated always as (json_extract(data, '$.from')) virtual,
  ends_on     text generated always as (json_extract(data, '$.to')) virtual,
  kind        text generated always as (json_extract(data, '$.kind')) virtual,
  primary key (tenant_id, id)
);
create index if not exists leave_groomer_idx on leave (tenant_id, groomer_id);

create table if not exists closed_dates (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  closed_on   text generated always as (json_extract(data, '$.date')) virtual,
  reason      text generated always as (json_extract(data, '$.reason')) virtual,
  kind        text generated always as (json_extract(data, '$.kind')) virtual,
  primary key (tenant_id, id)
);

create table if not exists bookings (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  reference   text generated always as (json_extract(data, '$.reference')) virtual,
  appt_date   text generated always as (json_extract(data, '$.date')) virtual,
  start_min   integer generated always as (json_extract(data, '$.startMin')) virtual,
  status      text generated always as (json_extract(data, '$.status')) virtual,
  client_id   text generated always as (json_extract(data, '$.clientId')) virtual,
  dog_id      text generated always as (json_extract(data, '$.dogId')) virtual,
  groomer_id  text generated always as (json_extract(data, '$.groomerId')) virtual,
  series_id   text generated always as (json_extract(data, '$.seriesId')) virtual,
  total_pence integer generated always as (json_extract(data, '$.price.total')) virtual,
  primary key (tenant_id, id)
);
create index if not exists bookings_date_idx on bookings (tenant_id, appt_date);
create unique index if not exists bookings_reference_uq on bookings (tenant_id, reference);
create index if not exists bookings_client_idx on bookings (tenant_id, client_id);
create index if not exists bookings_dog_idx on bookings (tenant_id, dog_id);
create index if not exists bookings_series_idx on bookings (tenant_id, series_id);

create table if not exists series (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  client_id   text generated always as (json_extract(data, '$.clientId')) virtual,
  dog_id      text generated always as (json_extract(data, '$.dogId')) virtual,
  groomer_id  text generated always as (json_extract(data, '$.groomerId')) virtual,
  status      text generated always as (json_extract(data, '$.status')) virtual,
  start_date  text generated always as (json_extract(data, '$.startDate')) virtual,
  end_date    text generated always as (json_extract(data, '$.endDate')) virtual,
  primary key (tenant_id, id)
);

create table if not exists social_posts (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  status      text generated always as (json_extract(data, '$.status')) virtual,
  dog_id      text generated always as (json_extract(data, '$.dogId')) virtual,
  scheduled_for text generated always as (json_extract(data, '$.scheduledFor')) virtual,
  primary key (tenant_id, id)
);
create index if not exists social_posts_status_idx on social_posts (tenant_id, status);

create table if not exists outbox (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  channel     text generated always as (json_extract(data, '$.channel')) virtual,
  recipient   text generated always as (json_extract(data, '$.to')) virtual,
  kind        text generated always as (json_extract(data, '$.kind')) virtual,
  booking_id  text generated always as (json_extract(data, '$.bookingId')) virtual,
  status      text generated always as (json_extract(data, '$.status')) virtual,
  created_at  text generated always as (json_extract(data, '$.createdAt')) virtual,
  primary key (tenant_id, id)
);
create index if not exists outbox_booking_idx on outbox (tenant_id, booking_id);

create table if not exists callback_requests (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  name        text generated always as (json_extract(data, '$.name')) virtual,
  mobile      text generated always as (json_extract(data, '$.mobile')) virtual,
  handled     integer generated always as (json_extract(data, '$.handled')) virtual,
  primary key (tenant_id, id)
);
