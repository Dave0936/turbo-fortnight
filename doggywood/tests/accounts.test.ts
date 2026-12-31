// Takings for the accounts: which money lands on which day, and the CSV layouts.
import { describe, expect, it } from "vitest";
import { accountLines, accountsCSV } from "../src/shared/accounts";
import { startingSettings } from "../src/shared/settings";
import type { Booking, Client, Dog } from "../src/shared/types";

const clients = [{ id: "c1", firstName: "Sarah", lastName: "Brown", mobile: "+447700900100", createdAt: "2026-01-01T00:00:00Z" }] as Client[];
const dogs = [{ id: "d1", clientId: "c1", name: "Biscuit" }] as Dog[];
const bk = (over: Partial<Booking>): Booking =>
  ({ id: crypto.randomUUID(), reference: "DW-" + Math.random().toString(36).slice(2, 6).toUpperCase(), groomerId: "g", date: "2027-01-11", startMin: 600, readyMin: 720, endMin: 735, status: "booked", sizeAtBooking: "medium", intake: { coat: "good", temperament: [], socialPhotoConsent: false, policyAccepted: true }, price: { base: 4500, sizeUplift: 500, addOns: 0, matting: 0, total: 5000, deposit: 1000 }, packageId: "full_groom", dogId: "d1", clientId: "c1", addOnIds: [], depositPaid: false, consultationRequired: false, statusHistory: [], createdAt: "2026-12-20T10:00:00Z", updatedAt: "2026-12-20T10:00:00Z", ...over }) as Booking;

describe("accountLines", () => {
  it("dates a deposit and the final payment on the days they were taken, net of the deposit", () => {
    const b = bk({ status: "collected", depositPaid: true, payment: { depositMethod: "card", depositAt: "2026-12-20T10:00:00Z", finalTotal: 5500, method: "cash", paidAt: "2027-01-11T14:00:00Z" } });
    expect(accountLines(startingSettings, [b], clients, dogs, "2026-12-01", "2026-12-31")).toMatchObject([{ type: "deposit", amount: 1000, method: "card", date: "2026-12-20" }]);
    expect(accountLines(startingSettings, [b], clients, dogs, "2027-01-01", "2027-01-31")).toMatchObject([{ type: "payment", amount: 4500, method: "cash", date: "2027-01-11", client: "Sarah Brown", dog: "Biscuit" }]);
    expect(accountLines(startingSettings, [b], clients, dogs, "2026-12-01", "2027-01-31", "cash")).toHaveLength(1);
  });

  it("refunds a deposit cancelled in time, keeps one after a no-show, ignores unpaid bookings", () => {
    const refund = bk({ status: "cancelled", depositPaid: true, payment: { depositMethod: "card", depositAt: "2026-12-20T10:00:00Z" }, statusHistory: [{ status: "cancelled", at: "2026-12-22T09:00:00Z" }] });
    const kept = bk({ status: "no_show", depositPaid: true, payment: { depositMethod: "cash", depositAt: "2026-12-21T10:00:00Z", depositKept: true } });
    const unpaid = bk({});
    const lines = accountLines(startingSettings, [refund, kept, unpaid], clients, dogs, "2026-12-01", "2026-12-31");
    expect(lines.map((l) => [l.type, l.amount, l.date])).toEqual([["deposit", 1000, "2026-12-20"], ["deposit", 1000, "2026-12-21"], ["deposit_refund", -1000, "2026-12-22"]]);
    expect(lines[1].note).toBe("No-show: deposit kept");
  });

  it("writes Xero, QuickBooks and full-sheet CSVs with UK dates", () => {
    const b = bk({ status: "collected", payment: { finalTotal: 5000, method: "card", paidAt: "2027-01-11T14:00:00Z" } });
    const lines = accountLines(startingSettings, [b], clients, dogs, "2027-01-01", "2027-01-31");
    const xero = accountsCSV(lines, "xero").split("\r\n");
    expect(xero[0]).toBe("*Date,*Amount,Payee,Description,Reference");
    expect(xero[1]).toBe(`11/01/2027,50.00,Sarah Brown,Payment: Full groom for Biscuit (Card),${b.reference}`);
    expect(accountsCSV(lines, "quickbooks").split("\r\n")[0]).toBe("Date,Description,Amount");
    const full = accountsCSV(lines, "full");
    expect(full).toContain("Total,,50.00");
    expect(full).toContain("  Card,,50.00");
  });
});
