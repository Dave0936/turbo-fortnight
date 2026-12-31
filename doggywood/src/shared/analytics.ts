// Owner analytics. Pure aggregation over bookings so the same code runs
// against the mock store, against Supabase rows, and in tests.

import { addDays, diffDays, groomerWindow, isoWeekday, rangeDates, salonClosedReason, startOfWeek } from "./calendar";
import { termsOf, type OpeningHours, type SalonSettings } from "./settings";
import { temperamentTags, tenant } from "./tenant";
import type { Booking, ClosedDate, Groomer, Leave, Series } from "./types";

export type RangeKey = "week" | "month" | "quarter" | "year";

export function rangeFor(key: RangeKey, today: string): { from: string; to: string; label: string } {
  const [y, m] = today.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  switch (key) {
    case "week": {
      const from = startOfWeek(today);
      return { from, to: addDays(from, 6), label: "This week" };
    }
    case "month":
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay(y, m))}`, label: "This month" };
    case "quarter": {
      const q = Math.floor((m - 1) / 3);
      const sm = q * 3 + 1;
      return { from: `${y}-${pad(sm)}-01`, to: `${y}-${pad(sm + 2)}-${pad(lastDay(y, sm + 2))}`, label: `Q${q + 1} ${y}` };
    }
    case "year":
      return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
  }
}

const live = (b: Booking) => b.status !== "cancelled";
const done = (b: Booking) => b.status === "collected";
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

export interface AnalyticsInput {
  salon: SalonSettings;
  bookings: Booking[];
  groomers: Groomer[];
  leave: Leave[];
  closed: ClosedDate[];
  series: Series[];
  from: string;
  to: string;
  today: string;
}

export function availableMinutes(g: Groomer, from: string, to: string, leave: Leave[], closed: ClosedDate[], hours: OpeningHours): number {
  let total = 0;
  for (const d of rangeDates(from, to)) {
    if (salonClosedReason(d, closed, hours)) continue;
    const w = groomerWindow(g, d, leave, hours);
    if (!w.ok) continue;
    let mins = w.endMin - w.startMin;
    if (w.partial?.startMin != null && w.partial.endMin != null) mins -= w.partial.endMin - w.partial.startMin;
    total += Math.max(0, mins);
  }
  return total;
}

export function computeAnalytics(i: AnalyticsInput) {
  const inRange = i.bookings.filter((b) => b.date >= i.from && b.date <= i.to);
  const booked = inRange.filter((b) => live(b) && b.status !== "no_show");
  const past = inRange.filter((b) => b.date <= i.today);

  // Capacity & recurring split
  const perGroomer = i.groomers.map((g) => {
    const avail = availableMinutes(g, i.from, i.to, i.leave, i.closed, i.salon.hours);
    const mine = booked.filter((b) => b.groomerId === g.id);
    const mins = mine.reduce((s, b) => s + (b.endMin - b.startMin), 0);
    return {
      groomerId: g.id,
      name: g.name,
      active: g.active,
      appointments: mine.length,
      hours: Math.round((mins / 60) * 10) / 10,
      availableHours: Math.round((avail / 60) * 10) / 10,
      utilisation: pct(mins, avail),
    };
  });
  const totalAvail = perGroomer.reduce((s, g) => s + g.availableHours * 60, 0);
  const bookedMin = booked.reduce((s, b) => s + (b.endMin - b.startMin), 0);
  const seriesMin = booked.filter((b) => b.seriesId).reduce((s, b) => s + (b.endMin - b.startMin), 0);
  const capacity = {
    utilisation: pct(bookedMin, totalAvail),
    seriesShare: pct(seriesMin, totalAvail),
    oneOffShare: pct(bookedMin - seriesMin, totalAvail),
    freeShare: Math.max(0, Math.round((100 - pct(bookedMin, totalAvail)) * 10) / 10),
    seriesShareOfBooked: pct(seriesMin, bookedMin),
    bookedHours: Math.round(bookedMin / 6) / 10,
    availableHours: Math.round(totalAvail / 6) / 10,
  };

  // Revenue & forecasting
  const realised = inRange.filter(done);
  // The final bill when the owner recorded one, otherwise the price quoted at booking.
  const takings = (b: Booking) => b.payment?.finalTotal ?? b.price.total;
  const realisedRevenue = realised.reduce((s, b) => s + takings(b), 0);
  const kept = (b: Booking) => b.payment?.depositKept ?? (b.status === "no_show" && b.depositPaid && termsOf(b).keepDeposit);
  const depositsKept = inRange.filter((b) => (b.status === "no_show" || b.status === "cancelled") && b.depositPaid && kept(b)).reduce((s, b) => s + b.price.deposit, 0);
  const horizon = addDays(i.today, 365);
  const activeSeries = new Set(i.series.filter((s) => s.status === "active").map((s) => s.id));
  const projected = i.bookings.filter((b) => b.seriesId && activeSeries.has(b.seriesId) && b.status === "booked" && b.date > i.today && b.date <= horizon);
  const avgBy = <K extends string>(rows: Booking[], key: (b: Booking) => K) => {
    const m = new Map<K, { n: number; sum: number }>();
    for (const b of rows) {
      const k = key(b);
      const e = m.get(k) ?? { n: 0, sum: 0 };
      e.n++;
      e.sum += takings(b);
      m.set(k, e);
    }
    return m;
  };
  const byPkg = avgBy(realised, (b) => b.packageId);
  const bySize = avgBy(realised, (b) => b.sizeAtBooking);
  const revenue = {
    realised: realisedRevenue,
    projected12m: projected.reduce((s, b) => s + b.price.total, 0),
    projectedVisits: projected.length,
    activeSeries: activeSeries.size,
    averageTicket: realised.length ? Math.round(realisedRevenue / realised.length) : 0,
    byPackage: i.salon.packages.map((p) => ({ id: p.id, name: p.name, count: byPkg.get(p.id)?.n ?? 0, average: byPkg.get(p.id) ? Math.round(byPkg.get(p.id)!.sum / byPkg.get(p.id)!.n) : 0 })),
    bySize: i.salon.sizes.map((s) => ({ id: s.id, name: s.label, count: bySize.get(s.id)?.n ?? 0, average: bySize.get(s.id) ? Math.round(bySize.get(s.id)!.sum / bySize.get(s.id)!.n) : 0 })),
    mattingSurcharges: realised.reduce((s, b) => s + b.price.matting, 0),
    addOnTotals: realised.reduce((s, b) => s + b.price.addOns, 0),
    depositsKept,
  };

  // Retention & reliability
  const completedInRange = realised;
  let rebooked = 0;
  for (const b of completedInRange) {
    const next = i.bookings.find((x) => x.dogId === b.dogId && x.id !== b.id && live(x) && x.date > b.date && diffDays(x.date, b.date) >= 28 && diffDays(x.date, b.date) <= 56);
    if (next) rebooked++;
  }
  const pastSeries = past.filter((b) => b.seriesId && b.date < i.today);
  const pastSingles = past.filter((b) => !b.seriesId && b.date < i.today);
  const settledPast = past.filter((b) => b.date < i.today && b.status !== "cancelled");
  const heat: number[][] = [1, 2, 3, 4, 5].map(() => Array.from({ length: 8 }, () => 0));
  for (const b of booked) {
    const wd = isoWeekday(b.date);
    const h = Math.floor(b.startMin / 60) - 9;
    if (wd <= 5 && h >= 0 && h < 8) heat[wd - 1][h]++;
  }
  const max = Math.max(1, ...heat.flat());
  const reliability = {
    rebookingRate: pct(rebooked, completedInRange.length),
    rebooked,
    completedGrooms: completedInRange.length,
    seriesCompletion: pct(pastSeries.filter(done).length, pastSeries.length),
    seriesCancelled: pastSeries.filter((b) => b.status === "cancelled").length,
    singleCancellations: pastSingles.filter((b) => b.status === "cancelled").length,
    reschedules: inRange.filter((b) => b.rescheduledFrom).length,
    noShows: settledPast.filter((b) => b.status === "no_show").length,
    noShowRate: pct(settledPast.filter((b) => b.status === "no_show").length, settledPast.length),
    heatmap: heat,
    heatmapMax: max,
    peak: (() => {
      let best = { day: 0, hour: 0, n: -1 };
      heat.forEach((row, d) => row.forEach((n, h) => n > best.n && (best = { day: d, hour: h, n })));
      return { day: ["Mon", "Tue", "Wed", "Thu", "Fri"][best.day], hour: `${String(9 + best.hour).padStart(2, "0")}:00`, count: Math.max(0, best.n) };
    })(),
  };

  // Groomer & coat mix
  const extraBufferDogs = booked.filter((b) => b.intake.temperament.some((t) => tenant.booking.extraBufferFor.includes(t)));
  const mix = {
    perGroomer,
    bySize: i.salon.sizes.map((s) => ({ id: s.id, name: s.label, count: booked.filter((b) => b.sizeAtBooking === s.id).length })),
    byTemperament: temperamentTags.map((t) => ({ id: t.id, name: t.label, count: booked.filter((b) => b.intake.temperament.includes(t.id)).length })),
    byCoat: (["good", "tangles", "matted"] as const).map((c) => ({ id: c, count: booked.filter((b) => b.intake.coat === c).length })),
    extraBufferDogs: extraBufferDogs.length,
    extraBufferHours: Math.round((extraBufferDogs.length * tenant.booking.extraBufferMin) / 6) / 10,
    total: booked.length,
  };

  return { range: { from: i.from, to: i.to }, capacity, revenue, reliability, mix };
}

export type Analytics = ReturnType<typeof computeAnalytics>;

export function toCSV(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => (typeof c === "number" ? String(c) : /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
}

export type CsvTable = "summary" | "groomers" | "packages" | "sizes" | "temperament" | "heatmap";

export function analyticsCSV(a: Analytics, table: CsvTable): string {
  const money = (p: number) => (p / 100).toFixed(2);
  switch (table) {
    case "groomers":
      return toCSV([["groomer", "appointments", "hours", "available_hours", "utilisation_pct"], ...a.mix.perGroomer.map((g) => [g.name, g.appointments, g.hours, g.availableHours, g.utilisation])]);
    case "packages":
      return toCSV([["package", "completed", "average_ticket_gbp"], ...a.revenue.byPackage.map((p) => [p.name, p.count, money(p.average)])]);
    case "sizes":
      return toCSV([["size", "booked", "completed", "average_ticket_gbp"], ...a.revenue.bySize.map((s) => [s.name, a.mix.bySize.find((x) => x.id === s.id)?.count ?? 0, s.count, money(s.average)])]);
    case "temperament":
      return toCSV([["temperament", "bookings"], ...a.mix.byTemperament.map((t) => [t.name, t.count])]);
    case "heatmap":
      return toCSV([["day", "09", "10", "11", "12", "13", "14", "15", "16"], ...a.reliability.heatmap.map((row, d) => [["Mon", "Tue", "Wed", "Thu", "Fri"][d], ...row])]);
    default:
      return toCSV([
        ["metric", "value"],
        ["range_from", a.range.from],
        ["range_to", a.range.to],
        ["utilisation_pct", a.capacity.utilisation],
        ["series_share_pct", a.capacity.seriesShare],
        ["one_off_share_pct", a.capacity.oneOffShare],
        ["realised_revenue_gbp", money(a.revenue.realised)],
        ["projected_12m_series_revenue_gbp", money(a.revenue.projected12m)],
        ["average_ticket_gbp", money(a.revenue.averageTicket)],
        ["matting_surcharges_gbp", money(a.revenue.mattingSurcharges)],
        ["add_on_totals_gbp", money(a.revenue.addOnTotals)],
        ["deposits_kept_gbp", money(a.revenue.depositsKept)],
        ["rebooking_4_8_weeks_pct", a.reliability.rebookingRate],
        ["series_completion_pct", a.reliability.seriesCompletion],
        ["single_cancellations", a.reliability.singleCancellations],
        ["reschedules", a.reliability.reschedules],
        ["no_show_rate_pct", a.reliability.noShowRate],
        ["peak", `${a.reliability.peak.day} ${a.reliability.peak.hour}`],
        ["extra_buffer_dogs", a.mix.extraBufferDogs],
      ]);
  }
}
