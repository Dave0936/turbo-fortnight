-- Reminders the Care Circle (or the provider) sends to the living-room screen,
-- such as "Time to get ready for bed". The screen chimes, reads it aloud and shows it
-- until the person taps "Okay"; the family app then shows when it was seen.

create table public.reminders (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  message       text not null check (length(message) between 1 and 140),
  sent_by       text not null check (length(sent_by) <= 60),
  sent_at       timestamptz not null default now(),
  seen_at       timestamptz
);
create index on public.reminders (household_id, sent_at desc);

alter table public.reminders enable row level security;
revoke all on public.reminders from anon, authenticated;
grant select on public.reminders to authenticated;

-- Read by the circle and the provider; written only by the RPCs below.
create policy "org and circle read reminders" on public.reminders
  for select to authenticated using (public.can_manage_household(household_id) or public.is_circle_member(household_id));

create trigger reminders_notify_tablet after insert or update on public.reminders
  for each row execute function public.notify_tablet();

alter publication supabase_realtime add table public.reminders;

-- A family member or the provider sends a reminder. Records their first name for the screen.
create or replace function public.send_reminder(p_household uuid, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_msg text := left(btrim(coalesce(p_message, '')), 140);
  v_id uuid;
begin
  if not (public.can_manage_household(p_household) or public.is_circle_member(p_household)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_msg = '' then
    raise exception 'Please write a reminder' using errcode = '22023';
  end if;
  -- No more than 10 an hour, so a mistake can't flood the screen.
  if (select count(*) from public.reminders where household_id = p_household and sent_at > now() - interval '1 hour') >= 10 then
    raise exception 'That''s a lot of reminders in an hour. Please wait a little.' using errcode = '54000';
  end if;
  select name into v_name from public.circle_members
   where household_id = p_household and user_id = auth.uid() and is_active limit 1;
  if v_name is null then
    select om.name into v_name from public.org_members om
      join public.households hh on hh.org_id = om.org_id
     where hh.id = p_household and om.user_id = auth.uid() limit 1;
  end if;
  insert into public.reminders (household_id, message, sent_by)
  values (p_household, v_msg, left(coalesce(v_name, 'The care team'), 60))
  returning id into v_id;
  return v_id;
end $$;

-- The living-room screen (no login, only its secret token) marks a reminder as seen.
create or replace function public.reminder_seen(p_token uuid, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.reminders r set seen_at = now()
    from public.households h
   where r.id = p_id and r.household_id = h.id and h.tablet_token = p_token and r.seen_at is null;
end $$;

revoke execute on function public.send_reminder(uuid, text) from public, anon;
grant execute on function public.send_reminder(uuid, text) to authenticated;
revoke execute on function public.reminder_seen(uuid, uuid) from public;
grant execute on function public.reminder_seen(uuid, uuid) to anon, authenticated;

-- The screen's payload now includes the latest unseen reminder.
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
