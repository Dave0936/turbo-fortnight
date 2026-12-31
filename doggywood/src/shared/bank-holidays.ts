// Scottish bank holidays, worked out for any year from the standing rules, so
// the list never runs out. One-off ones, such as a coronation, aren't in the
// rules: the salon adds those itself.

export interface BankHoliday {
  date: string;
  name: string;
}

const iso = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const plus = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Easter Sunday, by the usual calendar sum (Meeus). */
function easter(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return iso(year, Math.floor(n / 31), (n % 31) + 1);
}

const firstMonday = (year: number, month: number) => plus(iso(year, month, 1), (8 - weekday(iso(year, month, 1))) % 7);
const lastMondayOfMay = (year: number) => plus(iso(year, 5, 31), -((weekday(iso(year, 5, 31)) + 6) % 7));

const worked = new Map<number, BankHoliday[]>();

/** A year's bank holidays, earliest first. */
export function bankHolidaysIn(year: number): BankHoliday[] {
  const known = worked.get(year);
  if (known) return known;
  const fixed: BankHoliday[] = [
    { date: iso(year, 1, 1), name: "New Year's Day" },
    { date: iso(year, 1, 2), name: "2nd January" },
    { date: iso(year, 11, 30), name: "St Andrew's Day" },
    { date: iso(year, 12, 25), name: "Christmas Day" },
    { date: iso(year, 12, 26), name: "Boxing Day" },
  ];
  const onWeekend = (d: string) => weekday(d) === 0 || weekday(d) === 6;
  const list: BankHoliday[] = [
    ...fixed.filter((x) => !onWeekend(x.date)),
    { date: plus(easter(year), -2), name: "Good Friday" },
    { date: firstMonday(year, 5), name: "Early May bank holiday" },
    { date: lastMondayOfMay(year), name: "Spring bank holiday" },
    { date: firstMonday(year, 8), name: "Summer bank holiday" },
  ];
  // One that lands on a weekend moves to the next weekday that isn't already a holiday.
  for (const x of fixed.filter((f) => onWeekend(f.date))) {
    let date = x.date;
    while (onWeekend(date) || list.some((l) => l.date === date)) date = plus(date, 1);
    list.push({ date, name: `${x.name} (substitute day)` });
  }
  list.sort((a, b) => a.date.localeCompare(b.date));
  worked.set(year, list);
  return list;
}

/** The holiday's name, or null on any other day. */
export const bankHoliday = (date: string): string | null => bankHolidaysIn(Number(date.slice(0, 4))).find((x) => x.date === date)?.name ?? null;
