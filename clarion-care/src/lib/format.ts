import { isSameLondonDay, time24 } from "./time";

export function lastVisitText(iso: string | null, now: Date): string {
  if (!iso) return "No visits yet";
  if (isSameLondonDay(iso, now)) return `Today ${time24(iso)}`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" }) + " " + time24(iso);
}

/** "Apixaban 5mg — Blood thinner" per line → [{ name, note }] */
export function parseMeds(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^(.*?)\s+[—–-]\s+(.+)$/);
      return m ? { name: m[1].trim(), note: m[2].trim() } : { name: l };
    });
}

export function parseList(text: string): string[] {
  return text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}
