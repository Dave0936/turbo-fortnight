-- Extra quick updates per household, set by the care provider: what the carer taps,
-- an optional line for the living-room screen, and whether it's something to buy.

alter table public.households
  add column custom_updates jsonb not null default '[]'::jsonb
  check (jsonb_typeof(custom_updates) = 'array' and jsonb_array_length(custom_updates) <= 8);

-- Only the provider may change them (family can still change the screen settings).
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
     or new.age is distinct from old.age
     or new.custom_updates is distinct from old.custom_updates then
    raise exception 'Only the care provider can change these details' using errcode = '42501';
  end if;
  return new;
end $$;


-- The carer page gets the labels; nothing else about the household.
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
    ), '[]'::jsonb),
    'updates', coalesce((
      select jsonb_agg(jsonb_build_object('label', u->>'label', 'shopping', coalesce((u->>'shopping')::boolean, false)))
      from jsonb_array_elements(h.custom_updates) u
    ), '[]'::jsonb))
  from public.households h
  where h.slug = p_slug and h.qr_active;
$$;

-- The screen adds the provider's line for any of these updates.
create or replace function public.get_tablet_display(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  h public.households%rowtype;
  v public.visit_logs%rowtype;
  parts text[] := '{}';
  summary text;
  a public.help_alerts%rowtype;
  r public.reminders%rowtype;
begin
  select * into h from public.households where tablet_token = p_token;
  if not found then return null; end if;

  select * into a from public.help_alerts
   where household_id = h.id and raised_at > now() - interval '30 minutes'
   order by raised_at desc limit 1;

  select * into r from public.reminders
   where household_id = h.id and seen_at is null and sent_at > now() - interval '2 hours'
   order by sent_at desc limit 1;

  select * into v from public.visit_logs where household_id = h.id order by logged_at desc limit 1;
  if found then
    if 'Ate Lunch' = any (v.status_chips) then parts := array_append(parts, 'lunch'); end if;
    if 'Drank Fluids' = any (v.status_chips) then parts := array_append(parts, 'a good drink'); end if;
    -- Name the tablets after the time of the visit, in UK time.
    if 'Meds Prompted' = any (v.status_chips) then
      parts := array_append(parts, 'your ' || case
        when extract(hour from v.logged_at at time zone 'Europe/London') < 12 then 'morning'
        when extract(hour from v.logged_at at time zone 'Europe/London') < 17 then 'afternoon'
        else 'evening' end || ' tablets');
    end if;
    summary := case cardinality(parts)
      when 0 then 'They popped in to see you.'
      when 1 then 'You had ' || parts[1] || '.'
      else 'You had ' || array_to_string(parts[1:cardinality(parts) - 1], ', ') || ' and ' || parts[cardinality(parts)] || '.'
    end;
    -- The provider's own quick updates add their own line, when they have one.
    select summary || coalesce(string_agg(' ' || case when btrim(u->>'tablet_line') ~ '[.!?]$' then btrim(u->>'tablet_line')
                                                       else btrim(u->>'tablet_line') || '.' end, '' order by ord), '')
      into summary
      from jsonb_array_elements(h.custom_updates) with ordinality as x(u, ord)
     where coalesce(btrim(u->>'tablet_line'), '') <> '' and (u->>'label') = any (v.status_chips);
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
      'raised_at', a.raised_at, 'acknowledged_by', split_part(a.acknowledged_by, ' ', 1)) end,
    'reminder', case when r.id is null then null else jsonb_build_object(
      'id', r.id, 'message', r.message, 'sent_by', split_part(r.sent_by, ' ', 1), 'sent_at', r.sent_at) end
  );
end $$;
