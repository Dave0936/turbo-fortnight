-- Reminders show on the living-room screen like a message from family: with the sender's photo.
-- They show for 30 minutes and then go by themselves: the person may not be able to reach the screen.
-- Remember which circle member sent it (null for the provider's staff).

alter table public.reminders
  add column sender_member_id uuid references public.circle_members (id) on delete set null;

create or replace function public.send_reminder(p_household uuid, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_member uuid;
  v_msg text := left(btrim(coalesce(p_message, '')), 140);
  v_id uuid;
begin
  if not (public.can_manage_household(p_household) or public.is_circle_member(p_household)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_msg = '' then
    raise exception 'Please write a reminder' using errcode = '22023';
  end if;
  if (select count(*) from public.reminders where household_id = p_household and sent_at > now() - interval '1 hour') >= 10 then
    raise exception 'That''s a lot of reminders in an hour. Please wait a little.' using errcode = '54000';
  end if;
  select id, name into v_member, v_name from public.circle_members
   where household_id = p_household and user_id = auth.uid() and is_active limit 1;
  if v_name is null then
    select om.name into v_name from public.org_members om
      join public.households hh on hh.org_id = om.org_id
     where hh.id = p_household and om.user_id = auth.uid() limit 1;
  end if;
  insert into public.reminders (household_id, message, sent_by, sender_member_id)
  values (p_household, v_msg, left(coalesce(v_name, 'The care team'), 60), v_member)
  returning id into v_id;
  return v_id;
end $$;

-- The screen gets a photo key for the sender, like the visit cards.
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
   where household_id = h.id and seen_at is null and sent_at > now() - interval '30 minutes'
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
      'id', r.id, 'message', r.message, 'sent_by', split_part(r.sent_by, ' ', 1), 'sent_at', r.sent_at,
      'photo_member', (select c.id::text || '.' || left(md5(c.avatar_url), 8) from public.circle_members c
                        where c.id = r.sender_member_id and c.is_active and c.avatar_url is not null)) end
  );
end $$;
