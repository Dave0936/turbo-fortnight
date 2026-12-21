-- Stark Heating & Gas: initial schema
--
-- One table per collection in the app's data object (see public/stark-store.js
-- for the column mapping). Ids are text so they match the ids the app makes
-- ('c1', 'j1734...'). Nested parts of a record (job history, quote lines,
-- invoice payments) are jsonb. Any field the app adds later that has no column
-- yet lands in `extra`, so nothing is lost.
--
-- Access: nobody can read anything without signing in.
--   * Staff (a row in public.staff for their auth user) can read and write everything.
--   * A customer (customers.user_id = their auth user) can read their own records,
--     add properties and booking requests, and update their own bookings.

-- ---------------------------------------------------------------- helpers

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- staff

create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null default '',
  role       text not null default 'owner' check (role in ('owner', 'engineer', 'office')),
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- settings

create table public.app_settings (
  id            int primary key default 1 check (id = 1),
  job_seq       int not null default 1000,
  quote_seq     int not null default 2000,
  reminder_days int not null default 28,
  categories    jsonb not null default '{}'::jsonb,
  extra         jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- customers

create table public.customers (
  id           text primary key,
  user_id      uuid unique references auth.users (id) on delete set null,
  name         text not null default '',
  first_name   text,
  last_name    text,
  email        text,
  phone        text,
  customer_type text,
  contact_pref text,
  notify       jsonb,
  extra        jsonb not null default '{}'::jsonb,
  sort_order   bigint not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.my_customer_ids()
returns setof text language sql stable security definer set search_path = '' as $$
  select id from public.customers where user_id = auth.uid();
$$;

create table public.properties (
  id            text primary key,
  customer_id   text not null references public.customers (id) on delete cascade,
  nickname      text,
  address       text,
  town          text,
  postcode      text,
  property_type text,
  relationship  text,
  access_notes  text,
  extra         jsonb not null default '{}'::jsonb,
  sort_order    bigint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.appliances (
  id             text primary key,
  property_id    text not null references public.properties (id) on delete cascade,
  appliance_type text,
  make           text,
  model          text,
  serial         text,
  installed_on   date,
  warranty_until date,
  last_service   date,
  next_service   date,
  verified       boolean not null default false,
  extra          jsonb not null default '{}'::jsonb,
  sort_order     bigint not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- work

create table public.jobs (
  id              text primary key,
  ref             text not null unique,
  customer_id     text not null references public.customers (id) on delete cascade,
  property_id     text references public.properties (id) on delete set null,
  appliance_id    text references public.appliances (id) on delete set null,
  service         text not null,
  status          text not null,
  appointment     jsonb,             -- { date, slot } or null
  engineer        text,
  description     text,
  fault_code      text,
  heating         text,
  hot_water       text,
  preference      text,
  access_notes    text,
  reschedule_pref text,
  files           jsonb,
  quote_id        text,              -- latest quotation (no FK: quotes reference jobs)
  record          jsonb,             -- completion record
  notes           jsonb not null default '[]'::jsonb,
  history         jsonb not null default '[]'::jsonb,
  created_on      date,
  extra           jsonb not null default '{}'::jsonb,
  sort_order      bigint not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.quotes (
  id          text primary key,
  ref         text not null,
  job_id      text references public.jobs (id) on delete cascade,
  customer_id text not null references public.customers (id) on delete cascade,
  version     int not null default 1,
  status      text not null,
  issued_on   date,
  expires_on  date,
  vat_rate    numeric not null default 20,
  lines       jsonb not null default '[]'::jsonb,   -- [{ d, q, u (pence) }]
  exclusions  jsonb not null default '[]'::jsonb,
  decision    jsonb,
  extra       jsonb not null default '{}'::jsonb,
  sort_order  bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (ref, version)
);

create table public.invoices (
  id           text primary key,
  ref          text not null unique,
  customer_id  text not null references public.customers (id) on delete cascade,
  job_id       text references public.jobs (id) on delete set null,
  invoice_date date,
  due_date     date,
  lines        jsonb not null default '[]'::jsonb,
  vat_rate     numeric not null default 20,
  paid_pence   int not null default 0,
  status       text not null,
  payments     jsonb not null default '[]'::jsonb,
  extra        jsonb not null default '{}'::jsonb,
  sort_order   bigint not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.documents (
  id          text primary key,
  customer_id text not null references public.customers (id) on delete cascade,
  property_id text references public.properties (id) on delete set null,
  doc_type    text,
  title       text,
  doc_date    date,
  job_id      text references public.jobs (id) on delete set null,
  quote_id    text references public.quotes (id) on delete set null,
  invoice_id  text references public.invoices (id) on delete set null,
  extra       jsonb not null default '{}'::jsonb,
  sort_order  bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- activity

create table public.notifications (
  id          text primary key,
  customer_id text not null references public.customers (id) on delete cascade,
  at_label    text,
  body        text,
  go          text,
  target      text,
  extra       jsonb not null default '{}'::jsonb,
  sort_order  bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.activity_feed (
  id         text primary key,
  at_label   text,
  body       text,
  job_id     text,
  extra      jsonb not null default '{}'::jsonb,
  sort_order bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reminders (
  id           text primary key,
  appliance_id text references public.appliances (id) on delete cascade,
  due_on       date,
  at_label     text,
  log          text,
  extra        jsonb not null default '{}'::jsonb,
  sort_order   bigint not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------- indexes

create index on public.properties (customer_id);
create index on public.appliances (property_id);
create index on public.jobs (customer_id);
create index on public.jobs (property_id);
create index on public.jobs (appliance_id);
create index on public.jobs (status);
create index on public.quotes (job_id);
create index on public.quotes (customer_id);
create index on public.invoices (customer_id);
create index on public.invoices (job_id);
create index on public.documents (customer_id);
create index on public.documents (property_id);
create index on public.documents (job_id);
create index on public.documents (quote_id);
create index on public.documents (invoice_id);
create index on public.notifications (customer_id);
create index on public.reminders (appliance_id);

-- ---------------------------------------------------------------- triggers

do $$
declare t text;
begin
  foreach t in array array['app_settings','customers','properties','appliances','jobs','quotes',
                           'invoices','documents','notifications','activity_feed','reminders']
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- row level security

alter table public.staff         enable row level security;
alter table public.app_settings  enable row level security;
alter table public.customers     enable row level security;
alter table public.properties    enable row level security;
alter table public.appliances    enable row level security;
alter table public.jobs          enable row level security;
alter table public.quotes        enable row level security;
alter table public.invoices      enable row level security;
alter table public.documents     enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_feed enable row level security;
alter table public.reminders     enable row level security;

-- Staff: full access to everything.
do $$
declare t text;
begin
  foreach t in array array['app_settings','customers','properties','appliances','jobs','quotes',
                           'invoices','documents','notifications','activity_feed','reminders']
  loop
    execute format('create policy "staff full access" on public.%I for all to authenticated
                    using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop;
end $$;

-- Staff can see the staff list; adding staff is done in the SQL editor (see README).
create policy "staff read staff" on public.staff for select to authenticated
  using ((select public.is_staff()) or user_id = (select auth.uid()));

-- Signed-in users can read settings (enabled service categories, etc.).
create policy "read settings" on public.app_settings for select to authenticated using (true);

-- Customers: their own records.
create policy "customer reads self" on public.customers for select to authenticated
  using (user_id = (select auth.uid()));
create policy "customer updates self" on public.customers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "customer reads properties" on public.properties for select to authenticated
  using (customer_id in (select public.my_customer_ids()));
create policy "customer adds properties" on public.properties for insert to authenticated
  with check (customer_id in (select public.my_customer_ids()));
create policy "customer updates properties" on public.properties for update to authenticated
  using (customer_id in (select public.my_customer_ids()))
  with check (customer_id in (select public.my_customer_ids()));

create policy "customer reads appliances" on public.appliances for select to authenticated
  using (property_id in (select id from public.properties
                         where customer_id in (select public.my_customer_ids())));

create policy "customer reads jobs" on public.jobs for select to authenticated
  using (customer_id in (select public.my_customer_ids()));
create policy "customer requests jobs" on public.jobs for insert to authenticated
  with check (customer_id in (select public.my_customer_ids()) and status = 'New request');
create policy "customer updates jobs" on public.jobs for update to authenticated
  using (customer_id in (select public.my_customer_ids()))
  with check (customer_id in (select public.my_customer_ids()));

create policy "customer reads quotes" on public.quotes for select to authenticated
  using (customer_id in (select public.my_customer_ids()));
create policy "customer decides quotes" on public.quotes for update to authenticated
  using (customer_id in (select public.my_customer_ids()))
  with check (customer_id in (select public.my_customer_ids()));

create policy "customer reads invoices" on public.invoices for select to authenticated
  using (customer_id in (select public.my_customer_ids()));

create policy "customer reads documents" on public.documents for select to authenticated
  using (customer_id in (select public.my_customer_ids()));

create policy "customer reads notifications" on public.notifications for select to authenticated
  using (customer_id in (select public.my_customer_ids()));

-- No policies for the anon role: signed-out visitors can read nothing.
