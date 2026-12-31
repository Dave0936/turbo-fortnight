// Small display helpers shared by the web app and the Worker.

/** UK numbers in the usual spaced form: +447700900100 -> 07700 900100, +441506238370 -> 01506 238370. */
export function formatPhone(e164?: string | null): string {
  if (!e164) return "";
  const d = e164.replace(/[^0-9+]/g, "");
  if (!d.startsWith("+44")) return e164;
  const n = "0" + d.slice(3);
  if (n.length !== 11) return n;
  if (n.startsWith("07")) return `${n.slice(0, 5)} ${n.slice(5)}`;
  if (n.startsWith("02")) return `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7)}`;
  return `${n.slice(0, 5)} ${n.slice(5)}`;
}

/** A phone number however it's typed, as +44…. */
export function phoneE164(typed: string): string {
  const d = typed.replace(/[^0-9+]/g, "").replace(/^00/, "+");
  if (d.startsWith("+")) return d.replace(/^\+440/, "+44");
  if (d.startsWith("44")) return `+${d}`;
  if (d.startsWith("0")) return `+44${d.slice(1)}`;
  return `+44${d}`;
}

/** "45", "£45" or "45.50" -> pence. null if it isn't an amount. */
export function parsePounds(s: string): number | null {
  const m = s.replace(/[£,\s]/g, "").match(/^(\d+)(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

export const paymentMethods = [
  { id: "card", label: "Card" },
  { id: "cash", label: "Cash" },
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "online", label: "Online" },
] as const;

/** A light sanity check on an email address (something@something.tld). */
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
