-- Owner-editable settings, one photo per Facebook post, and no double-booking.
-- Apply this BEFORE publishing the code that goes with it:
--   npx wrangler d1 migrations apply doggywood --remote

-- Packages, add-ons, prices, dog sizes, groomer skills, hours and the deposit
-- policy, as the owner last saved them. No row means the starting settings in src/shared/settings.ts.
create table if not exists salon_settings (
  tenant_id   text not null default 'doggywood',
  id          text not null,
  data        text not null check (json_valid(data)),
  primary key (tenant_id, id)
);

-- One groomer can't have two live bookings that overlap on the same day. The
-- app checks first and offers other times; this catches two people saving at
-- the same moment. Bookings already in the table are left as they are.
create trigger if not exists bookings_no_overlap_insert before insert on bookings
when json_extract(new.data, '$.status') not in ('cancelled', 'no_show')
begin
  select raise(abort, 'bookings_no_overlap') where exists (
    select 1 from bookings b
    where b.tenant_id = new.tenant_id
      and b.appt_date = json_extract(new.data, '$.date')
      and b.groomer_id = json_extract(new.data, '$.groomerId')
      and b.id <> new.id
      and b.status not in ('cancelled', 'no_show')
      and b.start_min < json_extract(new.data, '$.endMin')
      and json_extract(b.data, '$.endMin') > json_extract(new.data, '$.startMin')
  );
end;

-- Only when the time, day or groomer changes, or a cancelled visit comes back,
-- so moving a groom along or recording a payment is never held up.
create trigger if not exists bookings_no_overlap_update before update on bookings
when json_extract(new.data, '$.status') not in ('cancelled', 'no_show')
  and (json_extract(old.data, '$.status') in ('cancelled', 'no_show')
    or json_extract(new.data, '$.date') <> json_extract(old.data, '$.date')
    or json_extract(new.data, '$.groomerId') <> json_extract(old.data, '$.groomerId')
    or json_extract(new.data, '$.startMin') <> json_extract(old.data, '$.startMin')
    or json_extract(new.data, '$.endMin') <> json_extract(old.data, '$.endMin'))
begin
  select raise(abort, 'bookings_no_overlap') where exists (
    select 1 from bookings b
    where b.tenant_id = new.tenant_id
      and b.appt_date = json_extract(new.data, '$.date')
      and b.groomer_id = json_extract(new.data, '$.groomerId')
      and b.id <> new.id
      and b.status not in ('cancelled', 'no_show')
      and b.start_min < json_extract(new.data, '$.endMin')
      and json_extract(b.data, '$.endMin') > json_extract(new.data, '$.startMin')
  );
end;

-- Facebook posts have one photo now. Where there was a pair, keep the "after".
update social_posts
set data = json_remove(
  json_set(data, '$.photoUrl', coalesce(json_extract(data, '$.afterUrl'), json_extract(data, '$.beforeUrl'))),
  '$.beforeUrl', '$.afterUrl')
where json_extract(data, '$.afterUrl') is not null or json_extract(data, '$.beforeUrl') is not null;
