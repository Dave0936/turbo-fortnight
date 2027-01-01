// Test environment for the API suites. They run against the in-memory mock by
// default, and against D1 (real schema, Node's SQLite) with TEST_DATA_MODE=d1:
//   npm run test:d1
import { expect } from "vitest";
import { resetMemory } from "../../src/worker/repo/memory";
import { fakeD1, type FakeD1 } from "./fake-d1";

export const testMode = process.env.TEST_DATA_MODE === "d1" ? "d1" : "mock";

/** D1's Workers Free plan allows 50 queries per request (a batch is one). */
export const D1_QUERY_CAP = 50;

export function freshEnv(extra: Record<string, string> = {}): Record<string, unknown> {
  resetMemory();
  const base = { DEMO_AUTH: "true", PUBLIC_BASE_URL: "https://example.test", ...extra };
  return testMode === "d1" ? { ...base, DATA_MODE: "d1", DB: fakeD1() } : { ...base, DATA_MODE: "mock" };
}

/** Runs one request and, on D1, checks it stayed under the per-request query cap. */
export async function withQueryCap<T>(env: Record<string, unknown>, fn: () => T | Promise<T>): Promise<T> {
  const db = env.DB as FakeD1 | undefined;
  if (!db) return fn();
  db.queries = 0;
  const out = await fn();
  expect(db.queries, "D1 queries in one request").toBeLessThanOrEqual(D1_QUERY_CAP);
  return out;
}
