-- Shared rooms for the public demo site, so a phone and an iPad can see each other's changes.
-- Each room holds one copy of the demo's made-up data (the same JSON the demo keeps in the
-- browser). Nothing here touches real households: it is a separate table with no links out,
-- reached only through the functions below. Rooms not used for 7 days are deleted.

create table if not exists public.demo_rooms (
  code text primary key check (code ~ '^[0-9]{4}$'),
  data jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.demo_rooms enable row level security;
revoke all on public.demo_rooms from anon, authenticated;

-- Opens a new room holding p_data and returns its 4-digit code.
create or replace function public.demo_room_create(p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  c text;
  tries int := 0;
begin
  if octet_length(p_data::text) > 1500000 then raise exception 'demo room data too large'; end if;
  delete from public.demo_rooms where updated_at < now() - interval '7 days';
  loop
    c := (1000 + floor(random() * 9000))::int::text;
    begin
      insert into public.demo_rooms (code, data) values (c, p_data);
      return c;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 30 then raise exception 'no free demo room'; end if;
    end;
  end loop;
end $$;

-- The room's revision only: cheap enough to ask every couple of seconds.
create or replace function public.demo_room_rev(p_code text)
returns bigint language sql stable security definer set search_path = '' as $$
  select rev from public.demo_rooms where code = p_code;
$$;

create or replace function public.demo_room_get(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rev', rev, 'data', data) from public.demo_rooms where code = p_code;
$$;

-- Saves only if nobody else saved since p_base_rev; otherwise says so, and the device merges and retries.
create or replace function public.demo_room_put(p_code text, p_data jsonb, p_base_rev bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r bigint;
begin
  if octet_length(p_data::text) > 1500000 then return jsonb_build_object('ok', false, 'error', 'too_large'); end if;
  update public.demo_rooms set data = p_data, rev = rev + 1, updated_at = now()
   where code = p_code and rev = p_base_rev
   returning rev into r;
  if r is not null then return jsonb_build_object('ok', true, 'rev', r); end if;
  return coalesce(
    (select jsonb_build_object('ok', false, 'rev', rev) from public.demo_rooms where code = p_code),
    jsonb_build_object('ok', false, 'missing', true));
end $$;

revoke execute on function public.demo_room_create(jsonb) from public;
revoke execute on function public.demo_room_rev(text) from public;
revoke execute on function public.demo_room_get(text) from public;
revoke execute on function public.demo_room_put(text, jsonb, bigint) from public;
grant execute on function public.demo_room_create(jsonb) to anon, authenticated;
grant execute on function public.demo_room_rev(text) to anon, authenticated;
grant execute on function public.demo_room_get(text) to anon, authenticated;
grant execute on function public.demo_room_put(text, jsonb, bigint) to anon, authenticated;
