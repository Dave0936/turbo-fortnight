-- Row-level security drafts. The Worker talks to Postgres with the service-role
-- key (which bypasses RLS) only after checking the caller's role itself; these
-- policies protect any direct access with the anon key + a user JWT.
--
--   owner/admin : everything
--   staff       : read the salon; update bookings (status), dogs (coat notes)
--   client      : only their own client row, dogs, bookings and series (read-only);
--                 never create series (no self-locking 12 months of slots)

create or replace function app_role() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()::text), 'client')
$$;
create or replace function app_client_id() returns text language sql stable security definer set search_path = public as $$
  select client_id from profiles where id = auth.uid()::text
$$;
create or replace function is_owner() returns boolean language sql stable as $$ select app_role() in ('owner','admin') $$;
create or replace function is_staff() returns boolean language sql stable as $$ select app_role() in ('staff','owner','admin') $$;

alter table profiles          enable row level security;
alter table clients           enable row level security;
alter table dogs              enable row level security;
alter table groomers          enable row level security;
alter table leave             enable row level security;
alter table closed_dates      enable row level security;
alter table series            enable row level security;
alter table bookings          enable row level security;
alter table social_posts      enable row level security;
alter table outbox            enable row level security;
alter table callback_requests enable row level security;

-- profiles: see yourself; owners manage everyone. Nobody can promote themselves.
create policy profiles_self_read on profiles for select using (id = auth.uid()::text or is_owner());
create policy profiles_owner_all on profiles for all using (is_owner()) with check (is_owner());

-- clients
create policy clients_owner_all on clients for all using (is_owner()) with check (is_owner());
create policy clients_staff_read on clients for select using (is_staff());
create policy clients_self_read on clients for select using (id = app_client_id());
create policy clients_self_update on clients for update using (id = app_client_id()) with check (id = app_client_id());

-- dogs
create policy dogs_owner_all on dogs for all using (is_owner()) with check (is_owner());
create policy dogs_staff_read on dogs for select using (is_staff());
create policy dogs_staff_update on dogs for update using (is_staff()) with check (is_staff());
create policy dogs_client_read on dogs for select using (client_id = app_client_id());
create policy dogs_client_update on dogs for update using (client_id = app_client_id()) with check (client_id = app_client_id());

-- groomers, leave, closed dates: public profile info is readable; only owners edit.
create policy groomers_read on groomers for select using (true);
create policy groomers_owner_all on groomers for all using (is_owner()) with check (is_owner());
create policy leave_staff_read on leave for select using (is_staff());
create policy leave_owner_all on leave for all using (is_owner()) with check (is_owner());
create policy closed_read on closed_dates for select using (true);
create policy closed_owner_all on closed_dates for all using (is_owner()) with check (is_owner());

-- series: owner/admin only for writes; clients may read their own.
create policy series_owner_all on series for all using (is_owner()) with check (is_owner());
create policy series_staff_read on series for select using (is_staff());
create policy series_client_read on series for select using (client_id = app_client_id());

-- bookings
create policy bookings_owner_all on bookings for all using (is_owner()) with check (is_owner());
create policy bookings_staff_read on bookings for select using (is_staff());
create policy bookings_staff_update on bookings for update using (is_staff()) with check (is_staff());
create policy bookings_client_read on bookings for select using (client_id = app_client_id());
-- Clients create one-off bookings only (never source = 'series').
create policy bookings_client_insert on bookings for insert
  with check (client_id = app_client_id() and source = 'client' and series_id is null);

-- Facebook queue, outbox, callbacks: owner only (staff can read the outbox).
create policy posts_owner_all on social_posts for all using (is_owner()) with check (is_owner());
create policy outbox_owner_all on outbox for all using (is_owner()) with check (is_owner());
create policy outbox_staff_read on outbox for select using (is_staff());
create policy callbacks_owner_all on callback_requests for all using (is_owner()) with check (is_owner());
create policy callbacks_staff_read on callback_requests for select using (is_staff());

-- New auth users get a client profile automatically.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, name) values (new.id::text, 'client', coalesce(new.raw_user_meta_data->>'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
