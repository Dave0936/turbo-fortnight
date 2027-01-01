-- Analytics aggregations for the owner dashboard and ad-hoc SQL/BI use.
-- The app computes the same numbers in src/shared/analytics.ts; these views let
-- Debbie (or an accountant) query them directly. Owner-only via security_invoker + RLS.

create or replace view v_bookings_live with (security_invoker = true) as
  select b.*, (b.end_min - b.start_min) as minutes, (b.price->>'total')::int as total_pence
  from bookings b where b.status not in ('cancelled');

-- Hours and appointments per groomer per week.
create or replace view v_groomer_week with (security_invoker = true) as
  select tenant_id, groomer_id, date_trunc('week', appt_date)::date as week,
         count(*) filter (where status <> 'no_show') as appointments,
         round(sum(minutes) filter (where status <> 'no_show') / 60.0, 1) as hours,
         round(100.0 * sum(minutes) filter (where series_id is not null) / nullif(sum(minutes), 0), 1) as series_share_pct
  from v_bookings_live group by 1, 2, 3;

-- Realised revenue per month, with matting and add-on totals (pence).
create or replace view v_revenue_month with (security_invoker = true) as
  select tenant_id, date_trunc('month', appt_date)::date as month,
         count(*) as grooms,
         sum((price->>'total')::int) as revenue_pence,
         round(avg((price->>'total')::int)) as average_ticket_pence,
         sum((price->>'matting')::int) as matting_pence,
         sum((price->>'addOns')::int) as add_ons_pence
  from bookings where status = 'collected' group by 1, 2;

-- 12-month projected revenue from active series.
create or replace view v_series_projection with (security_invoker = true) as
  select b.tenant_id, count(*) as visits, sum((b.price->>'total')::int) as projected_pence
  from bookings b join series s on s.id = b.series_id
  where s.status = 'active' and b.status = 'booked' and b.appt_date > current_date and b.appt_date <= current_date + 365
  group by 1;

-- Average ticket by package and size tier.
create or replace view v_ticket_mix with (security_invoker = true) as
  select tenant_id, package_id, size_at_booking, count(*) as grooms, round(avg((price->>'total')::int)) as average_ticket_pence
  from bookings where status = 'collected' group by 1, 2, 3;

-- Peak day/hour heatmap.
create or replace view v_peak_heatmap with (security_invoker = true) as
  select tenant_id, extract(isodow from appt_date)::int as weekday, (start_min / 60) as hour, count(*) as bookings
  from bookings where status not in ('cancelled','no_show') group by 1, 2, 3;

-- Reliability: no-shows, cancellations and reschedules per month.
create or replace view v_reliability_month with (security_invoker = true) as
  select tenant_id, date_trunc('month', appt_date)::date as month,
         count(*) filter (where status = 'no_show') as no_shows,
         count(*) filter (where status = 'cancelled' and series_id is null) as one_off_cancellations,
         count(*) filter (where status = 'cancelled' and series_id is not null) as series_cancellations,
         count(*) filter (where rescheduled_from is not null) as reschedules,
         round(100.0 * count(*) filter (where status = 'no_show') / nullif(count(*) filter (where status <> 'cancelled'), 0), 1) as no_show_rate_pct
  from bookings where appt_date < current_date group by 1, 2;

-- Rebooking within 4–8 weeks of a completed groom.
create or replace view v_rebooking with (security_invoker = true) as
  select b.tenant_id, date_trunc('month', b.appt_date)::date as month, count(*) as completed,
         count(*) filter (where exists (
           select 1 from bookings n where n.dog_id = b.dog_id and n.id <> b.id and n.status <> 'cancelled'
             and n.appt_date between b.appt_date + 28 and b.appt_date + 56)) as rebooked
  from bookings b where b.status = 'collected' group by 1, 2;

-- Temperament / extra-buffer mix for staffing.
create or replace view v_temperament_mix with (security_invoker = true) as
  select tenant_id, t as temperament, count(*) as bookings
  from bookings, jsonb_array_elements_text(intake->'temperament') t
  where status not in ('cancelled','no_show') group by 1, 2;
