-- Clarion Care: schema, row level security, RPCs and realtime.
-- Target: Supabase Postgres 15+ (project region eu-west-2, London).
--
-- Who can do what
--   org_admin / coordinator  manage households, circles, carer rosters and QR cards in their own org only
--   poa_admin (circle)       read the household, change its display settings, manage the circle and grab-sheet
--   family (circle)          read the household, change its display settings (mode, accessibility)
--   carer at the cupboard    no login: may only call submit_qr_visit / get_qr_context with a live slug
--   living-room tablet       no login: may only call get_tablet_display with its secret tablet_token

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.organisations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 120),
  type        text not null check (type in ('provider', 'council')),
  created_at  timestamptz not null default now()
);

create table public.org_members (
  id       uuid primary key default gen_random_uuid(),
  org_id   uuid not null references public.organisations (id) on delete cascade,
  user_id  uuid references auth.users (id) on delete set null,
  role     text not null check (role in ('org_admin', 'coordinator')),
  name     text not null,
  email    text not null,
  unique (org_id, email)
);
create index on public.org_members (user_id);

create table public.households (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null references public.organisations (id) on delete cascade,
  slug                 text not null unique check (slug ~ '^[a-z0-9-]{4,64}$'),
  -- Secret pairing token for the living-room tablet. Separate from the QR slug, so a
  -- photographed cupboard card cannot be used to read the person's screen.
  tablet_token         uuid not null unique default gen_random_uuid(),
  display_name         text not null check (length(display_name) between 1 and 60),
  age                  smallint check (age between 0 and 130),
  display_mode         text not null default 'good_day' check (display_mode in ('good_day', 'tough_day')),
  qr_active            boolean not null default true,
  accessibility_prefs  jsonb not null default '{"tremor_debounce": false, "one_handed_dock": "none", "voice_on": false}'::jsonb,
  next_visit_label     text,
  next_visit_time      timestamptz,
  next_visit_note      text,
  updated_at           timestamptz not null default now()
);
create index on public.households (org_id);

create table public.circle_members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  user_id       uuid references auth.users (id) on delete set null, -- null for QR-only carers and pending invites
  name          text not null check (length(name) between 1 and 60),
  relationship  text,
  calls_them    text check (length(calls_them) <= 30), -- what this person calls them, e.g. "Mum"
  role          text not null check (role in ('poa_admin', 'family', 'carer_qr')),
  email         text,
  phone         text,
  avatar_url    text, -- storage path in the private "avatars" bucket (see 0002_avatars_storage.sql)
  is_active     boolean not null default true,
  -- A photo must sit in its own household's folder, so no one can point at another family's photos.
  constraint avatar_in_household check (avatar_url is null or split_part(avatar_url, '/', 1) = household_id::text)
);
create index on public.circle_members (household_id);

-- Who is coming next, as a person in the circle, so the tablet can show their face.
alter table public.households
  add column next_visit_member_id uuid references public.circle_members (id) on delete set null;
create index on public.circle_members (user_id);

create table public.visit_logs (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  visitor_name  text not null check (length(visitor_name) between 1 and 60),
  visitor_role  text check (length(visitor_role) <= 40),
  visitor_member_id uuid references public.circle_members (id) on delete set null, -- who, when they were picked from the roster
  status_chips  text[] not null default '{}' check (cardinality(status_chips) <= 12),
  note          text check (length(note) <= 1000),
  logged_at     timestamptz not null default now()
);
create index on public.visit_logs (household_id, logged_at desc);

create table public.emergency_sheets (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null unique references public.households (id) on delete cascade,
  baseline_summary  text,
  acute_alert       text,
  critical_meds     jsonb not null default '[]'::jsonb,
  allergies         text[] not null default '{}',
  lpa_holder        text,
  gp_phone          text,
  agency_phone      text,
  updated_at        timestamptz not null default now()
);

-- "I Need Help" presses from the living-room tablet. Raised and acknowledged only via RPCs.
create table public.help_alerts (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households (id) on delete cascade,
  raised_at        timestamptz not null default now(),
  acknowledged_at  timestamptz,
  acknowledged_by  text check (length(acknowledged_by) <= 60)
);
create index on public.help_alerts (household_id, raised_at desc);

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies can use them without recursion)
-- ---------------------------------------------------------------------------

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members m where m.org_id = p_org and m.user_id = auth.uid());
$$;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members m where m.org_id = p_org and m.user_id = auth.uid() and m.role = 'org_admin');
$$;

create or replace function public.can_manage_household(p_household uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.households h
    join public.org_members m on m.org_id = h.org_id
    where h.id = p_household and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_circle_member(p_household uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.circle_members c
    where c.household_id = p_household and c.user_id = auth.uid() and c.is_active
      and c.role in ('poa_admin', 'family')
  );
$$;

create or replace function public.is_poa_admin(p_household uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.circle_members c
    where c.household_id = p_household and c.user_id = auth.uid() and c.is_active and c.role = 'poa_admin'
  );
$$;

create or replace function public.slug_base(p text)
returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g')), 24), ''), 'home');
$$;

create or replace function public.random_suffix(n int default 6)
returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, n);
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger households_touch before update on public.households
  for each row execute function public.touch_updated_at();
create trigger emergency_sheets_touch before update on public.emergency_sheets
  for each row execute function public.touch_updated_at();

-- Circle members may change how the screen behaves, never who owns it or how it is reached.
-- The Power of Attorney admin may also switch the carer QR card on or off.
create or replace function public.households_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.next_visit_member_id is not null and not exists (
       select 1 from public.circle_members c where c.id = new.next_visit_member_id and c.household_id = new.id) then
    raise exception 'That person is not in this Care Circle' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then return new; end if;
  -- Service role / SQL editor, org staff, or one of the checked RPCs below (they set this flag).
  if auth.uid() is null or public.is_org_member(old.org_id)
     or current_setting('clarion.trusted_rpc', true) = 'on' then
    return new;
  end if;
  if new.org_id is distinct from old.org_id
     or new.slug is distinct from old.slug
     or new.tablet_token is distinct from old.tablet_token
     or (new.qr_active is distinct from old.qr_active and not public.is_poa_admin(old.id))
     or new.display_name is distinct from old.display_name
     or new.age is distinct from old.age then
    raise exception 'Only the care provider can change these details' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger households_guard before insert or update on public.households
  for each row execute function public.households_guard();

-- Tell the living-room tablet to re-read its display payload. The tablet listens on a public
-- broadcast topic named after its secret token; the message carries no data.
create or replace function public.notify_tablet()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_token uuid;
begin
  if tg_table_name = 'households' then
    v_token := new.tablet_token;
  else
    select h.tablet_token into v_token from public.households h where h.id = new.household_id;
  end if;
  if v_token is not null then
    begin
      perform realtime.send(jsonb_build_object('at', now()), 'refresh', 'tablet:' || v_token::text, false);
    exception when others then
      null; -- realtime.send unavailable (e.g. plain Postgres in CI): the tablet's poll covers it
    end;
  end if;
  return new;
end $$;

create trigger households_notify_tablet after update on public.households
  for each row execute function public.notify_tablet();
create trigger visit_logs_notify_tablet after insert on public.visit_logs
  for each row execute function public.notify_tablet();
create trigger help_alerts_notify_tablet after insert or update on public.help_alerts
  for each row execute function public.notify_tablet();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.organisations    enable row level security;
alter table public.org_members      enable row level security;
alter table public.households       enable row level security;
alter table public.circle_members   enable row level security;
alter table public.visit_logs       enable row level security;
alter table public.emergency_sheets enable row level security;
alter table public.help_alerts      enable row level security;

-- Anonymous visitors (carers, tablets) never touch tables directly: only the RPCs below.
revoke all on public.organisations, public.org_members, public.households,
              public.circle_members, public.visit_logs, public.emergency_sheets, public.help_alerts from anon;
grant select, insert, update, delete on public.organisations, public.org_members, public.households,
              public.circle_members, public.visit_logs, public.emergency_sheets to authenticated;
revoke all on public.help_alerts from authenticated;
grant select on public.help_alerts to authenticated;

-- organisations
create policy "org members read their org" on public.organisations
  for select to authenticated using (public.is_org_member(id));

-- org_members
create policy "org members read colleagues" on public.org_members
  for select to authenticated using (public.is_org_member(org_id) or user_id = auth.uid());
create policy "org admins manage colleagues" on public.org_members
  for all to authenticated using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- households
create policy "org and circle read households" on public.households
  for select to authenticated using (public.is_org_member(org_id) or public.is_circle_member(id));
create policy "org creates households" on public.households
  for insert to authenticated with check (public.is_org_member(org_id));
create policy "org and circle update households" on public.households
  for update to authenticated
  using (public.is_org_member(org_id) or public.is_circle_member(id))
  with check (public.is_org_member(org_id) or public.is_circle_member(id));
create policy "org admins delete households" on public.households
  for delete to authenticated using (public.is_org_admin(org_id));

-- circle_members
create policy "org and circle read members" on public.circle_members
  for select to authenticated
  using (public.can_manage_household(household_id) or public.is_circle_member(household_id) or user_id = auth.uid());
create policy "org and poa manage members" on public.circle_members
  for all to authenticated
  using (public.can_manage_household(household_id) or public.is_poa_admin(household_id))
  with check (public.can_manage_household(household_id) or public.is_poa_admin(household_id));

-- visit_logs
create policy "org and circle read visits" on public.visit_logs
  for select to authenticated using (public.can_manage_household(household_id) or public.is_circle_member(household_id));
create policy "org and circle add visits" on public.visit_logs
  for insert to authenticated with check (public.can_manage_household(household_id) or public.is_circle_member(household_id));
create policy "org corrects visits" on public.visit_logs
  for update to authenticated using (public.can_manage_household(household_id)) with check (public.can_manage_household(household_id));
create policy "org removes visits" on public.visit_logs
  for delete to authenticated using (public.can_manage_household(household_id));

-- emergency_sheets
create policy "org and circle read grab-sheet" on public.emergency_sheets
  for select to authenticated using (public.can_manage_household(household_id) or public.is_circle_member(household_id));
create policy "org and poa write grab-sheet" on public.emergency_sheets
  for all to authenticated
  using (public.can_manage_household(household_id) or public.is_poa_admin(household_id))
  with check (public.can_manage_household(household_id) or public.is_poa_admin(household_id));

-- help_alerts: read by the circle and the provider; written only by the RPCs below
create policy "org and circle read help alerts" on public.help_alerts
  for select to authenticated using (public.can_manage_household(household_id) or public.is_circle_member(household_id));

-- ---------------------------------------------------------------------------
-- RPCs for visitors without a login
-- ---------------------------------------------------------------------------

-- Write-only carer handover. Verifies the slug is live, inserts one visit, returns only a first name.
-- Returns nothing about past visits, surnames, medication or the grab-sheet.
create or replace function public.submit_qr_visit(
  p_slug text, p_visitor_name text, p_visitor_role text, p_status_chips text[], p_note text,
  p_member_id uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_household public.households%rowtype;
  v_recent int;
  v_name text := left(trim(coalesce(p_visitor_name, '')), 60);
  v_member uuid;
begin
  select * into v_household from public.households where slug = p_slug and qr_active;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'This check-in card is no longer active. Please ask the care team for a new one.');
  end if;
  if v_name = '' then
    return jsonb_build_object('ok', false, 'error', 'Please choose who is visiting.');
  end if;

  -- Gentle flood guard: a cupboard card should not log dozens of visits in ten minutes.
  select count(*) into v_recent from public.visit_logs
   where household_id = v_household.id and logged_at > now() - interval '10 minutes';
  if v_recent >= 10 then
    return jsonb_build_object('ok', false, 'error', 'Lots of updates have just been sent. Please try again in a few minutes.');
  end if;

  -- Only link the visit to a person who really is active in this household's circle.
  select c.id into v_member from public.circle_members c
   where c.id = p_member_id and c.household_id = v_household.id and c.is_active;

  insert into public.visit_logs (household_id, visitor_name, visitor_role, status_chips, note, visitor_member_id)
  values (
    v_household.id,
    v_name,
    left(nullif(trim(coalesce(p_visitor_role, '')), ''), 40),
    coalesce((select array_agg(left(c, 40)) from unnest(p_status_chips[1:12]) c), '{}'),
    left(nullif(trim(coalesce(p_note, '')), ''), 1000),
    v_member
  );

  return jsonb_build_object('ok', true, 'display_name', v_household.display_name);
end $$;

-- What the handover page shows before submitting: the person's first name and roster first names.
create or replace function public.get_qr_context(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'display_name', h.display_name,
    'roster', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id,
               'name', split_part(c.name, ' ', 1),
               'role_label', case c.role when 'carer_qr' then coalesce(c.relationship, 'Care Team') else 'Family' end)
             order by c.role desc, c.name)
      from public.circle_members c
      where c.household_id = h.id and c.is_active and c.role in ('carer_qr', 'family')
    ), '[]'::jsonb))
  from public.households h
  where h.slug = p_slug and h.qr_active;
$$;

-- The living-room tablet's display payload. Only what is on the screen, nothing more.
create or replace function public.get_tablet_display(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  h public.households%rowtype;
  v public.visit_logs%rowtype;
  parts text[] := '{}';
  summary text;
  a public.help_alerts%rowtype;
begin
  select * into h from public.households where tablet_token = p_token;
  if not found then return null; end if;

  select * into a from public.help_alerts
   where household_id = h.id and raised_at > now() - interval '30 minutes'
   order by raised_at desc limit 1;

  select * into v from public.visit_logs where household_id = h.id order by logged_at desc limit 1;
  if found then
    if 'Ate Lunch' = any (v.status_chips) then parts := array_append(parts, 'lunch'); end if;
    if 'Drank Fluids' = any (v.status_chips) then parts := array_append(parts, 'a good drink'); end if;
    if 'Meds Prompted' = any (v.status_chips) then parts := array_append(parts, 'your afternoon tablets'); end if;
    summary := case cardinality(parts)
      when 0 then 'They popped in to see you.'
      when 1 then 'You had ' || parts[1] || '.'
      else 'You had ' || array_to_string(parts[1:cardinality(parts) - 1], ', ') || ' and ' || parts[cardinality(parts)] || '.'
    end;
  end if;

  return jsonb_build_object(
    'display_name', h.display_name,
    'display_mode', h.display_mode,
    'accessibility_prefs', h.accessibility_prefs,
    'latest_visit', case when v.id is null then null else jsonb_build_object(
      'visitor_name', split_part(v.visitor_name, ' ', 1), 'logged_at', v.logged_at, 'summary', summary,
      'photo_member', (select c.id::text || '.' || left(md5(c.avatar_url), 8) from public.circle_members c
                        where c.id = v.visitor_member_id and c.is_active and c.avatar_url is not null)) end,
    'next_visit', case when h.next_visit_label is null then null else jsonb_build_object(
      'label', h.next_visit_label, 'time', h.next_visit_time, 'note', h.next_visit_note,
      'photo_member', (select c.id::text || '.' || left(md5(c.avatar_url), 8) from public.circle_members c
                        where c.id = h.next_visit_member_id and c.is_active and c.avatar_url is not null)) end,
    'help', case when a.id is null then null else jsonb_build_object(
      'raised_at', a.raised_at, 'acknowledged_by', split_part(a.acknowledged_by, ' ', 1)) end
  );
end $$;

-- "I Need Help" from the tablet. Needs the tablet's secret token; repeat presses within two
-- minutes join the open alert instead of raising another.
create or replace function public.raise_help_alert(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
begin
  select id into v_household from public.households where tablet_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  if not exists (select 1 from public.help_alerts where household_id = v_household
                  and acknowledged_at is null and raised_at > now() - interval '2 minutes') then
    insert into public.help_alerts (household_id) values (v_household);
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.submit_qr_visit(text, text, text, text[], text, uuid) from public;
revoke execute on function public.raise_help_alert(uuid) from public;
grant execute on function public.raise_help_alert(uuid) to anon, authenticated;
revoke execute on function public.get_qr_context(text) from public;
revoke execute on function public.get_tablet_display(uuid) from public;
grant execute on function public.submit_qr_visit(text, text, text, text[], text, uuid) to anon, authenticated;
grant execute on function public.get_qr_context(text) to anon, authenticated;
grant execute on function public.get_tablet_display(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPCs for signed-in users
-- ---------------------------------------------------------------------------

-- Links invites (rows with a matching email and no user yet) to the signed-in account.
create or replace function public.claim_my_memberships()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n1 int; n2 int;
begin
  if auth.uid() is null or v_email = '' then return 0; end if;
  update public.circle_members set user_id = auth.uid() where user_id is null and lower(email) = v_email;
  get diagnostics n1 = row_count;
  update public.org_members set user_id = auth.uid() where user_id is null and lower(email) = v_email;
  get diagnostics n2 = row_count;
  return n1 + n2;
end $$;

-- Revokes a lost card at once by issuing a new slug. Family logins are untouched.
create or replace function public.rotate_qr_slug(p_household_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_slug text;
begin
  if not (public.can_manage_household(p_household_id) or public.is_poa_admin(p_household_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform set_config('clarion.trusted_rpc', 'on', true);
  select display_name into v_name from public.households where id = p_household_id;
  loop
    v_slug := public.slug_base(v_name) || '-' || public.random_suffix(6);
    exit when not exists (select 1 from public.households where slug = v_slug);
  end loop;
  update public.households set slug = v_slug where id = p_household_id;
  return v_slug;
end $$;

-- Creates a client household and its grab-sheet in one go, with a fresh write-only QR slug.
create or replace function public.create_household(p_org_id uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_slug text;
begin
  if not public.is_org_member(p_org_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  loop
    v_slug := public.slug_base(p ->> 'display_name') || '-' || public.random_suffix(6);
    exit when not exists (select 1 from public.households where slug = v_slug);
  end loop;

  insert into public.households (org_id, slug, display_name, age, display_mode, next_visit_label, next_visit_time, next_visit_note)
  values (
    p_org_id, v_slug, trim(p ->> 'display_name'), nullif(p ->> 'age', '')::smallint,
    coalesce(p ->> 'display_mode', 'good_day'),
    nullif(trim(p ->> 'next_visit_label'), ''), nullif(p ->> 'next_visit_time', '')::timestamptz,
    nullif(trim(p ->> 'next_visit_note'), '')
  ) returning id into v_id;

  insert into public.emergency_sheets (household_id, baseline_summary, acute_alert, critical_meds, allergies)
  values (
    v_id, nullif(trim(p ->> 'baseline_summary'), ''), nullif(trim(p ->> 'acute_alert'), ''),
    coalesce(p -> 'critical_meds', '[]'::jsonb),
    coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'allergies') x), '{}')
  );
  return v_id;
end $$;

-- Puts Margaret's demo household back to the 1:35 PM story. Org members of its org only.
create or replace function public.reset_demo_household()
returns void language plpgsql security definer set search_path = '' as $$
declare
  h uuid := '0f0a0000-0000-4000-8000-0000000000a1';
  today date := (now() at time zone 'Europe/London')::date;
begin
  if not (public.can_manage_household(h) or public.is_poa_admin(h)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform set_config('clarion.trusted_rpc', 'on', true);
  update public.households set
    slug = 'margaret-demo', display_mode = 'good_day', qr_active = true,
    accessibility_prefs = '{"tremor_debounce": true, "one_handed_dock": "none", "voice_on": false}',
    next_visit_label = 'David', next_visit_note = 'Bringing fish and chips for tea',
    next_visit_member_id = '0f0a0000-0000-4000-8000-0000000000c1',
    next_visit_time = (today + time '18:00') at time zone 'Europe/London'
  where id = h;
  update public.circle_members set is_active = true where household_id = h;
  delete from public.visit_logs where household_id = h;
  delete from public.help_alerts where household_id = h;
  insert into public.visit_logs (household_id, visitor_name, visitor_role, status_chips, note, logged_at, visitor_member_id) values
    (h, 'Sarah', 'Care Team', array['Meds Prompted', 'Drank Fluids'], 'Morning tablets with toast. Listening to the radio.',
       (today + time '08:40') at time zone 'Europe/London', '0f0a0000-0000-4000-8000-0000000000c3'),
    (h, 'Sarah', 'Care Team', array['Meds Prompted', 'Ate Lunch', 'Drank Fluids', 'Low on Milk'],
       'Ate half her sandwich and drank a full mug of tea. Very settled today.',
       (today + time '13:15') at time zone 'Europe/London', '0f0a0000-0000-4000-8000-0000000000c3');
end $$;

-- A circle member or the provider says "I've got it". Records who, so the tablet can say so.
create or replace function public.acknowledge_help_alert(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
  v_name text;
begin
  select household_id into v_household from public.help_alerts where id = p_id;
  if not found or not (public.can_manage_household(v_household) or public.is_circle_member(v_household)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select name into v_name from public.circle_members
   where household_id = v_household and user_id = auth.uid() and is_active limit 1;
  if v_name is null then
    select name into v_name from public.org_members om
      join public.households hh on hh.org_id = om.org_id
     where hh.id = v_household and om.user_id = auth.uid() limit 1;
  end if;
  update public.help_alerts set acknowledged_at = now(), acknowledged_by = left(coalesce(v_name, 'The care team'), 60)
   where id = p_id and acknowledged_at is null;
end $$;

revoke execute on function public.acknowledge_help_alert(uuid) from public, anon;
grant execute on function public.acknowledge_help_alert(uuid) to authenticated;
revoke execute on function public.claim_my_memberships() from public, anon;
revoke execute on function public.rotate_qr_slug(uuid) from public, anon;
revoke execute on function public.create_household(uuid, jsonb) from public, anon;
revoke execute on function public.reset_demo_household() from public, anon;
grant execute on function public.claim_my_memberships() to authenticated;
grant execute on function public.rotate_qr_slug(uuid) to authenticated;
grant execute on function public.create_household(uuid, jsonb) to authenticated;
grant execute on function public.reset_demo_household() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: signed-in family and admins get row changes (RLS applies to what they receive)
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.households, public.visit_logs,
  public.circle_members, public.emergency_sheets, public.help_alerts;
