import { londonHour } from "./time";
import { SHOPPING_CHIPS, type CustomUpdate, type VisitLog } from "./types";

/**
 * Turns a carer's chips into one gentle line for the living-room screen.
 * Never mentions confusion or anything that could make the person feel watched.
 */
export function tabletSummary(chips: string[], loggedAt: string | Date, custom: CustomUpdate[] = []): string {
  const extra = custom.filter((u) => u.tablet_line && chips.includes(u.label)).map((u) => sentence(u.tablet_line!));
  return [builtInSummary(chips, loggedAt), ...extra].join(" ");
}

function sentence(t: string): string {
  const s = t.trim();
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

function builtInSummary(chips: string[], loggedAt: string | Date): string {
  const has = (c: string) => chips.includes(c);
  const parts: string[] = [];
  if (has("Ate Lunch")) parts.push("lunch");
  if (has("Drank Fluids")) parts.push("a good drink");
  if (has("Meds Prompted")) {
    const h = londonHour(new Date(loggedAt));
    parts.push(`your ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"} tablets`);
  }
  if (parts.length === 0) return "They popped in to see you.";
  const list = parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0];
  return `You had ${list}.`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function initials(name: string): string {
  return firstName(name).slice(0, 1).toUpperCase();
}

/** Built-in shopping chips plus any custom updates marked as something to buy. */
function isShopping(c: string, custom: CustomUpdate[]): boolean {
  return SHOPPING_CHIPS.has(c) || custom.some((u) => u.shopping && u.label === c);
}

export function shoppingFlags(v: VisitLog, custom: CustomUpdate[] = []): string[] {
  return v.status_chips.filter((c) => isShopping(c, custom));
}

export function statusChips(v: VisitLog, custom: CustomUpdate[] = []): string[] {
  return v.status_chips.filter((c) => !isShopping(c, custom));
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "home";
}

export function randomSuffix(n = 6): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
