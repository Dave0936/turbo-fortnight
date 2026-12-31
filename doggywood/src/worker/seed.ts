// Deterministic demo data, relative to "today" so previews always have a
// realistic history, today's run-sheet and a forward calendar.
// The same builder generates supabase/seed.sql (scripts/generate-seed-sql.ts).

import { addDays, isWeekend, salonClosedReason, salonNow } from "../shared/calendar";
import { planDuration, priceFor, groomerFree, type Ctx } from "../shared/scheduling";
import { previewSeries } from "../shared/series";
import { offered, startingSettings, type OpeningHours } from "../shared/settings";
import type { Booking, CallbackRequest, Client, ClosedDate, Dog, GroomStatus, Groomer, Leave, OutboxMessage, Series, SocialPost, Temperament } from "../shared/types";

export interface SeedData {
  clients: Client[];
  dogs: Dog[];
  groomers: Groomer[];
  leave: Leave[];
  closedDates: ClosedDate[];
  bookings: Booking[];
  series: Series[];
  posts: SocialPost[];
  outbox: OutboxMessage[];
  callbacks: CallbackRequest[];
}

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function nextWeekday(date: string, hours: OpeningHours, n = 1): string {
  let d = date;
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    if (!isWeekend(d) && !salonClosedReason(d, [], hours)) left--;
  }
  return d;
}

export function buildSeed(todayArg?: string): SeedData {
  const today = todayArg ?? salonNow().date;
  const salon = startingSettings;
  const rand = rng(494226);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const created = `${addDays(today, -200)}T09:00:00.000Z`;
  let n = 0;
  const id = (p: string) => `${p}_${String(++n).padStart(4, "0")}`;
  const ref = () => "DW-" + Array.from({ length: 4 }, () => REF[Math.floor(rand() * REF.length)]).join("");
  const token = () => Array.from({ length: 24 }, () => REF[Math.floor(rand() * REF.length)]).join("").toLowerCase();

  const groomers: Groomer[] = [
    { id: "gr_debbie", name: "Debbie", initials: "D", role: "Owner & groomer", bio: "Owner of Doggywood. Grooms every breed and size, and takes the trickiest coats herself.", working: { days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 }, skills: ["nervous_dogs", "hand_scissoring", "large_breeds", "puppies", "reactive_dogs"], active: true, isOwner: true },
    { id: "gr_kerry", name: "Kerry", initials: "KM", role: "Senior groomer", bio: "Hand-scissoring fan and calm with nervous pups. 9 years grooming.", working: { days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 }, skills: ["nervous_dogs", "hand_scissoring", "large_breeds"], active: true },
    { id: "gr_jade", name: "Jade", initials: "JR", role: "Groomer", bio: "Puppy intros and first grooms. Endless patience and treats.", working: { days: [1, 2, 3, 4], startMin: 540, endMin: 1020 }, skills: ["puppies", "nervous_dogs"], active: true },
    { id: "gr_amy", name: "Amy", initials: "AL", role: "Groomer", bio: "Big dogs, double coats and de-sheds.", working: { days: [2, 3, 4, 5], startMin: 540, endMin: 900 }, skills: ["large_breeds", "reactive_dogs"], active: true },
  ];

  const people: [string, string, string, number, Temperament[], boolean, string][] = [
    ["Sarah", "Brown", "Biscuit|Cockapoo|male|14", 4, ["nervous"], true, "Tangles behind ears; likes a teddy-bear face."],
    ["James", "Wilson", "Luna|Shih Tzu|female|6", 6, [], true, "Top-knot, short body trim."],
    ["Emma", "Thomson", "Max|Golden Retriever|male|32", 5, ["senior"], true, "Heavy undercoat; go easy on the hips."],
    ["Ross", "Campbell", "Bella|Westie|female|8", 7, [], false, "Hand-strip neck, scissor legs."],
    ["Aileen", "Murray", "Teddy|Cavapoo|male|9", 2, ["first_groom"], true, "Puppy coat coming through."],
    ["Craig", "Stewart", "Bruno|Labradoodle|male|27", 3, ["reactive"], true, "Muzzle trained; quiet table."],
    ["Fiona", "Reid", "Daisy|Bichon Frise|female|7", 9, ["senior", "hates_ears"], true, "Round head, ears done last."],
    ["Gary", "Scott", "Milo|Miniature Schnauzer|male|8", 4, [], true, "Schnauzer pattern, beard kept long."],
    ["Lorna", "Paterson", "Rosie|Cocker Spaniel|female|13", 6, ["nervous"], false, "Feathering tidy, feet neat."],
    ["Kirsty", "Fraser", "Bear|Bernese Mountain Dog|male|45", 4, ["rescue"], true, "De-shed every visit."],
    ["Derek", "Ross", "Poppy|Yorkshire Terrier|female|3", 11, ["senior"], true, "Short all over."],
    ["Nicola", "Grant", "Archie|Border Collie|male|19", 5, ["rescue", "nervous"], true, "Tidy only, keep coat length."],
    ["Stuart", "Kerr", "Coco|Toy Poodle|female|4", 3, [], true, "Lamb clip."],
    ["Morag", "Hamilton", "Oscar|Springer Spaniel|male|21", 8, [], true, "Ears thinned."],
    ["Iain", "Watt", "Lola|Pomeranian|female|3", 5, ["hates_ears"], false, "Fox face trim."],
    ["Heather", "Black", "Rocky|Husky|male|24", 6, ["reactive"], true, "Blow-out only, never shave."],
  ];
  const clients: Client[] = [];
  const dogs: Dog[] = [];
  people.forEach(([first, last, dogStr, age, temp, consent, coat], i) => {
    const [name, breed, sex, kg] = dogStr.split("|");
    const c: Client = { id: `cl_${String(i + 1).padStart(3, "0")}`, firstName: first, lastName: last, mobile: `+4477009001${String(i).padStart(2, "0")}`, email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`, createdAt: created };
    const w = Number(kg);
    const size = w < 10 ? "small" : w < 20 ? "medium" : w < 35 ? "large" : "giant";
    dogs.push({
      id: `dog_${String(i + 1).padStart(3, "0")}`,
      clientId: c.id,
      name,
      breed,
      sex: sex as "male" | "female",
      birthDate: addDays(today, -Math.round(age * 365.25) - 60),
      weightKg: w,
      size,
      coatNotes: coat,
      temperament: temp,
      vaccinationNotes: i % 3 ? "Booster up to date" : "Booster due soon; kennel cough done",
      vetNotes: i === 6 ? "Sensitive skin: hypoallergenic shampoo only" : undefined,
      photoUrl: name === "Biscuit" ? "/assets/photos/biscuit-portrait.jpg" : name === "Bella" ? "/assets/photos/westie.jpg" : undefined,
      socialPhotoConsent: consent,
      createdAt: created,
    });
    clients.push(c);
  });

  // Leave: Jade off sick next working day (drives the reassignment demo); Kerry on holiday in spring.
  const nextOpen = nextWeekday(today, salon.hours);
  const leave: Leave[] = [
    { id: "lv_0001", groomerId: "gr_jade", from: nextOpen, to: nextOpen, kind: "sick", note: "Called in sick" },
    { id: "lv_0002", groomerId: "gr_kerry", from: "2027-03-29", to: "2027-04-02", kind: "holiday", note: "Easter break" },
    { id: "lv_0003", groomerId: "gr_amy", from: addDays(today, 30), to: addDays(today, 34), kind: "holiday" },
  ];
  const closedDates: ClosedDate[] = [{ id: "cd_0001", date: "2026-12-24", reason: "Christmas Eve: salon closed", kind: "salon_closed" }];

  // Jade's bookings were made before she called in sick, so book around the other leave only.
  const ctx: Ctx = { salon, groomers, leave: leave.filter((l) => l.kind !== "sick"), closed: closedDates, bookings: [] };
  const bookings: Booking[] = [];

  const make = (o: { dog: Dog; groomerId: string; packageId: string; date: string; startMin: number; status: GroomStatus; source: Booking["source"]; seriesId?: string; occurrence?: number; addOnIds?: string[]; movedReason?: string }): Booking => {
    const coat = o.dog.name === "Biscuit" ? "tangles" : rand() < 0.08 ? "matted" : rand() < 0.25 ? "tangles" : "good";
    const f = { size: o.dog.size, temperament: o.dog.temperament, coat } as const;
    const plan = planDuration(salon, o.packageId, f, o.addOnIds ?? []);
    const at = `${o.date}T08:00:00.000Z`;
    const b: Booking = {
      id: id("bk"),
      reference: ref(),
      accessToken: token(),
      clientId: o.dog.clientId,
      dogId: o.dog.id,
      groomerId: o.groomerId,
      packageId: o.packageId,
      addOnIds: o.addOnIds ?? [],
      date: o.date,
      startMin: o.startMin,
      readyMin: o.startMin + plan.groomMin,
      endMin: o.startMin + plan.totalMin,
      status: o.status,
      source: o.source,
      seriesId: o.seriesId,
      occurrence: o.occurrence,
      intake: { coat, temperament: o.dog.temperament, vaccinationNotes: o.dog.vaccinationNotes, socialPhotoConsent: o.dog.socialPhotoConsent, policyAccepted: true },
      sizeAtBooking: o.dog.size,
      price: priceFor(salon, o.packageId, f, o.addOnIds ?? []),
      depositPaid: o.source === "client",
      consultationRequired: coat === "matted",
      movedReason: o.movedReason,
      statusHistory: [{ status: "booked", at }],
      createdAt: `${addDays(o.date, -21)}T08:00:00.000Z`,
      updatedAt: at,
    };
    if (o.status !== "booked") b.statusHistory.push({ status: o.status, at });
    // Payments as Debbie would record them, so takings and the accounts export have something to show.
    if (b.depositPaid) b.payment = { depositMethod: "online", depositAt: at };
    if (o.status === "collected") b.payment = { ...b.payment, finalTotal: b.price.total, method: b.reference.charCodeAt(4) % 3 === 0 ? "cash" : "card", paidAt: `${o.date}T15:00:00.000Z` };
    return b;
  };

  // Standing yearly series (some started months ago for completion stats).
  const seriesDefs: { dog: string; interval: 4 | 6 | 8 | 12; weekday: number; start: number; groomer: string; pkg: string; startOffset: number }[] = [
    { dog: "Biscuit", interval: 6, weekday: 1, start: 600, groomer: "gr_kerry", pkg: "full_groom", startOffset: -84 },
    { dog: "Luna", interval: 4, weekday: 3, start: 570, groomer: "gr_jade", pkg: "full_groom", startOffset: -120 },
    { dog: "Max", interval: 8, weekday: 4, start: 660, groomer: "gr_amy", pkg: "deshed", startOffset: -150 },
    { dog: "Daisy", interval: 6, weekday: 2, start: 840, groomer: "gr_kerry", pkg: "full_groom", startOffset: -40 },
    { dog: "Milo", interval: 8, weekday: 5, start: 540, groomer: "gr_kerry", pkg: "full_groom", startOffset: -20 },
  ];
  const series: Series[] = [];
  for (const sd of seriesDefs) {
    const dog = dogs.find((d) => d.name === sd.dog)!;
    const s: Series = {
      id: `sr_${sd.dog.toLowerCase()}`,
      clientId: dog.clientId,
      dogId: dog.id,
      groomerId: sd.groomer,
      packageId: sd.pkg,
      intervalWeeks: sd.interval,
      weekday: sd.weekday,
      startMin: sd.start,
      startDate: addDays(today, sd.startOffset),
      endDate: addDays(addDays(today, sd.startOffset), 364),
      status: "active",
      sendYearSummary: true,
      reminders48h: true,
      createdBy: "user-owner",
      createdAt: created,
    };
    series.push(s);
    const plan = planDuration(salon, sd.pkg, { size: dog.size, temperament: dog.temperament, coat: "good" });
    const rows = previewSeries(ctx, { intervalWeeks: sd.interval, weekday: sd.weekday, startMin: sd.start, groomerId: sd.groomer, startDate: s.startDate, endDate: s.endDate, totalMin: plan.totalMin });
    for (const r of rows) {
      if (r.status === "unresolved") continue;
      const past = r.date < today;
      const status: GroomStatus = past ? (rand() < 0.06 ? "cancelled" : rand() < 0.03 ? "no_show" : "collected") : "booked";
      const b = make({ dog, groomerId: r.groomerId, packageId: sd.pkg, date: r.date, startMin: r.startMin, status, source: "series", seriesId: s.id, occurrence: r.occurrence, movedReason: r.status === "moved" ? r.reason : undefined });
      bookings.push(b);
      ctx.bookings.push(b);
    }
  }

  // One-off bookings: 180 days of history, the next 8 weeks ahead.
  const oneOffDogs = dogs.filter((d) => !["Biscuit", "Luna", "Max"].includes(d.name));
  for (let i = -180; i <= 56; i++) {
    const date = addDays(today, i);
    if (salonClosedReason(date, closedDates, salon.hours)) continue;
    const isToday = i === 0;
    const isNextOpen = date === nextOpen;
    const target = isNextOpen ? 6 : i > 0 ? Math.floor(1 + rand() * (i < 14 ? 5 : 3)) : Math.floor(3 + rand() * 4);
    let made = 0;
    for (let tries = 0; tries < 40 && made < target; tries++) {
      const dog = pick(oneOffDogs);
      if (bookings.some((b) => b.dogId === dog.id && Math.abs((Date.parse(b.date) - Date.parse(date)) / 86400000) < (i > 0 ? 7 : 21))) continue;
      const pkg = dog.name === "Teddy" ? "puppy_intro" : dog.size === "giant" || dog.name === "Rocky" ? "deshed" : pick(offered(salon.packages).filter((p) => p.id !== "puppy_intro")).id;
      const addOnIds = rand() < 0.3 ? [pick(["nail_clip", "teeth", "paw_balm", "bandana"])] : [];
      const plan = planDuration(salon, pkg, { size: dog.size, temperament: dog.temperament, coat: "good" }, addOnIds);
      const start = 540 + Math.floor(rand() * 14) * 30;
      const g = pick(groomers);
      const req = dog.size === "large" || dog.size === "giant" ? ["large_breeds"] : [];
      if (!req.every((s) => g.skills.includes(s as never))) continue;
      if (pkg === "puppy_intro" && !g.skills.includes("puppies")) continue;
      if (!groomerFree(ctx, g, date, start, plan.totalMin + 15).ok) continue;
      let status: GroomStatus = "booked";
      if (i < 0) status = rand() < 0.07 ? "cancelled" : rand() < 0.04 ? "no_show" : "collected";
      if (isToday) status = (["collected", "ready_for_collection", "drying_styling", "bathing", "checked_in", "booked"] as GroomStatus[])[Math.min(made, 5)];
      const b = make({ dog, groomerId: g.id, packageId: pkg, date, startMin: start, status, source: rand() < 0.75 ? "client" : "owner", addOnIds });
      if (i < 0 && rand() < 0.05) b.rescheduledFrom = { date: addDays(date, -2), startMin: start };
      bookings.push(b);
      ctx.bookings.push(b);
      made++;
    }
  }
  bookings.sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);

  const now = new Date().toISOString();
  const posts: SocialPost[] = [
    { id: "po_0001", template: "makeover", caption: "✨ Makeover Monday! Biscuit came in for a full groom with Kerry and left fresh, fluffy & home by teatime.", dogId: "dog_001", photoUrl: "/assets/photos/after.jpg", status: "scheduled", scheduledFor: `${nextOpen}T08:30:00.000Z`, attempts: 0, practice: true, createdAt: now, updatedAt: now },
    { id: "po_0002", template: "holiday_closure", caption: "📅 Heads up: we're closed Christmas Eve, Christmas Day and the Boxing Day substitute (Mon 28 Dec).", status: "published", publishedAt: `${addDays(today, -3)}T10:00:00.000Z`, fbPostId: "practice_1", attempts: 1, practice: true, createdAt: now, updatedAt: now },
    { id: "po_0003", template: "seasonal_reminder", caption: "🌼 Winter coats need love too! Book a bath & blow-dry before the festive visitors arrive.", status: "failed", error: "Practice mode: no Facebook token set", attempts: 1, practice: true, createdAt: now, updatedAt: now },
    { id: "po_0004", template: "last_minute_slot", caption: "🐾 Slot just opened! Tomorrow at 14:00 with Amy for a bath & blow-dry.", status: "draft", attempts: 0, practice: true, createdAt: now, updatedAt: now },
  ];

  return { clients, dogs, groomers, leave, closedDates, bookings, series, posts, outbox: [], callbacks: [] };
}
