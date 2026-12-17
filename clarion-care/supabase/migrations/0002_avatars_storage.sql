-- Clarion Care: private photo storage, so the person at home can recognise who is visiting.
--
-- Photos live in a PRIVATE bucket at "<household_id>/<member_id>-<random>.jpg".
--   * The Care Circle and the provider read them through short-lived signed URLs.
--   * The living-room tablet has no login: it gets photos through /api/tablet-photo, which checks
--     the tablet's secret token with the service role before sending the image.
--   * The anonymous carer QR page never shows photos.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false;

-- The first folder of the path is the household id.
create or replace function public.avatar_household(p_name text)
returns uuid language sql immutable as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p_name, '/', 1)::uuid end
$$;

create policy "circle and org read avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (public.can_manage_household(public.avatar_household(name))
                                   or public.is_circle_member(public.avatar_household(name))));

create policy "org and poa add avatars" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (public.can_manage_household(public.avatar_household(name))
                                        or public.is_poa_admin(public.avatar_household(name))));

create policy "org and poa change avatars" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (public.can_manage_household(public.avatar_household(name))
                                   or public.is_poa_admin(public.avatar_household(name))));

create policy "org and poa remove avatars" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (public.can_manage_household(public.avatar_household(name))
                                   or public.is_poa_admin(public.avatar_household(name))));
