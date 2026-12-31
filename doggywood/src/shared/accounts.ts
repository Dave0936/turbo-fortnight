// Takings for the accounts: one line per movement of money, dated the day it
// was taken, in three CSV layouts (Xero and QuickBooks bank-statement imports,
// and a full sheet for the accountant). Amounts are in pence.
import { salonNow } from "./calendar";
import { paymentMethods } from "./format";
import { packageOf, type SalonSettings } from "./settings";
import type { Booking, Client, Dog, PaymentMethod } from "./types";

export type AccountsFormat = "xero" | "quickbooks" | "full";
export type AccountLineType = "deposit" | "payment" | "deposit_refund";

export interface AccountLine {
  date: string; // salon date, YYYY-MM-DD
  type: AccountLineType;
  amount: number; // pence; refunds are negative
  method: PaymentMethod | "unknown";
  reference: string;
  client: string;
  dog: string;
  service: string;
  groomDate: string;
  note?: string;
}

const typeLabel: Record<AccountLineType, string> = { deposit: "Deposit", payment: "Payment", deposit_refund: "Deposit refund" };
const methodLabel = (m: AccountLine["method"]) => paymentMethods.find((p) => p.id === m)?.label ?? "Not recorded";
const dayOf = (iso: string) => salonNow(new Date(iso)).date;

/**
 * Money taken between `from` and `to` (inclusive, salon dates).
 * - A deposit counts on the day it was marked paid.
 * - The final payment counts on the day it was taken, less any deposit already in.
 * - A cancelled booking whose paid deposit wasn't kept is a refund, dated the day it was cancelled.
 */
export function accountLines(salon: SalonSettings, bookings: Booking[], clients: Client[], dogs: Dog[], from: string, to: string, method?: string): AccountLine[] {
  const out: AccountLine[] = [];
  const inRange = (d: string) => d >= from && d <= to;
  for (const b of bookings) {
    const cl = clients.find((c) => c.id === b.clientId);
    const base = {
      reference: b.reference,
      client: cl ? `${cl.firstName} ${cl.lastName}`.trim() : "",
      dog: dogs.find((d) => d.id === b.dogId)?.name ?? "",
      service: packageOf(salon, b.packageId).name,
      groomDate: b.date,
    };
    const p = b.payment ?? {};
    const deposit = b.depositPaid ? b.price.deposit : 0;
    if (deposit > 0) {
      const at = p.depositAt ? dayOf(p.depositAt) : b.createdAt ? dayOf(b.createdAt) : b.date;
      if (inRange(at)) out.push({ ...base, date: at, type: "deposit", amount: deposit, method: p.depositMethod ?? "unknown" });
    }
    if (b.status === "collected" && p.finalTotal !== undefined) {
      const at = p.paidAt ? dayOf(p.paidAt) : b.date;
      const rest = p.finalTotal - deposit;
      if (inRange(at) && rest !== 0) out.push({ ...base, date: at, type: "payment", amount: rest, method: p.method ?? "unknown", note: rest < 0 ? "Final price below the deposit: refund the difference" : undefined });
    }
    if (b.status === "cancelled" && deposit > 0 && !p.depositKept) {
      const cancelledAt = [...b.statusHistory].reverse().find((h) => h.status === "cancelled")?.at;
      const at = cancelledAt ? dayOf(cancelledAt) : b.date;
      if (inRange(at)) out.push({ ...base, date: at, type: "deposit_refund", amount: -deposit, method: p.depositMethod ?? "unknown", note: "Cancelled in time: deposit due back" });
    }
    if ((b.status === "no_show" || b.status === "cancelled") && deposit > 0 && p.depositKept) {
      // The deposit line above already counts it; just say why it stays.
      const line = out.find((l) => l.reference === b.reference && l.type === "deposit");
      if (line) line.note = b.status === "no_show" ? "No-show: deposit kept" : "Late cancellation: deposit kept";
    }
  }
  const lines = method && method !== "all" ? out.filter((l) => l.method === method) : out;
  return lines.sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference) || a.type.localeCompare(b.type));
}

const ukDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const money = (p: number) => (p / 100).toFixed(2);
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const toCsv = (rows: string[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
const describe = (l: AccountLine) => `${typeLabel[l.type]}: ${l.service} for ${l.dog || "dog"} (${methodLabel(l.method)})`;

export function accountsCSV(lines: AccountLine[], format: AccountsFormat): string {
  if (format === "xero")
    // Xero bank statement import (Accounting > Bank accounts > Import a statement).
    return toCsv([["*Date", "*Amount", "Payee", "Description", "Reference"], ...lines.map((l) => [ukDate(l.date), money(l.amount), l.client, describe(l), l.reference])]);
  if (format === "quickbooks")
    // QuickBooks Online bank upload, 3-column layout (Date, Description, Amount).
    return toCsv([["Date", "Description", "Amount"], ...lines.map((l) => [ukDate(l.date), `${l.client} · ${describe(l)} · ${l.reference}`, money(l.amount)])]);
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return toCsv([
    ["Date", "Type", "Amount (GBP)", "Paid by", "Client", "Dog", "Service", "Groom date", "Reference", "Note"],
    ...lines.map((l) => [ukDate(l.date), typeLabel[l.type], money(l.amount), methodLabel(l.method), l.client, l.dog, l.service, ukDate(l.groomDate), l.reference, l.note ?? ""]),
    [],
    ["Total", "", money(total)],
    ...paymentMethods.concat([{ id: "unknown" as never, label: "Not recorded" as never }]).map((m) => {
      const t = lines.filter((l) => l.method === m.id).reduce((s, l) => s + l.amount, 0);
      return t ? [`  ${m.label}`, "", money(t)] : null;
    }).filter((r): r is string[] => !!r),
  ]);
}
