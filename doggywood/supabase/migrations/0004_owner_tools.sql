-- Owner tools: payments recorded against bookings, and salon-only client notes.
-- payment jsonb: { depositMethod, depositAt, finalTotal (pence), method, paidAt, depositKept }

alter table bookings add column if not exists payment jsonb;
alter table clients add column if not exists notes text;

-- Takings view used by exports: one row per completed booking with its final amount.
create or replace view v_booking_takings with (security_invoker = true) as
  select tenant_id, id as booking_id, appt_date, groomer_id, package_id,
         coalesce((payment->>'finalTotal')::int, (price->>'total')::int) as total_pence,
         payment->>'method' as method
  from bookings
  where status = 'collected';
