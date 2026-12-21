-- The living-room summary said "your afternoon tablets" whatever the time of the visit.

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
      'raised_at', a.raised_at, 'acknowledged_by', split_part(a.acknowledged_by, ' ', 1)) end
  );
end $$;
