// A D1Database stand-in backed by Node's built-in SQLite, with the real
// migrations applied, so tests exercise the actual schema and SQL. It counts
// queries the way D1 does (a batch is one) so tests can check the free
// plan's per-request query cap.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

// Loaded at runtime: the test bundler does not know the node:sqlite builtin.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

const MIGRATIONS = join(__dirname, "../../d1/migrations");

export interface FakeD1 extends D1Database {
  queries: number;
}

export function fakeD1(): FakeD1 {
  const sql = new DatabaseSync(":memory:");
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith(".sql")).sort()) sql.exec(readFileSync(join(MIGRATIONS, f), "utf8"));

  const stmt = (query: string, args: unknown[] = []) => {
    const run = () => sql.prepare(query);
    const s = {
      bind: (...a: unknown[]) => stmt(query, a),
      _exec(kind: "all" | "first" | "run") {
        const p = run();
        if (kind === "run") {
          const r = p.run(...(args as never[]));
          return { success: true, results: [], meta: { changes: Number(r.changes) } };
        }
        const rows = p.all(...(args as never[])) as Record<string, unknown>[];
        return kind === "first" ? rows[0] ?? null : { success: true, results: rows, meta: {} };
      },
      async all() {
        db.queries++;
        return s._exec("all");
      },
      async first(col?: string) {
        db.queries++;
        const r = s._exec("first") as Record<string, unknown> | null;
        return col && r ? r[col] : r;
      },
      async run() {
        db.queries++;
        return s._exec("run");
      },
    };
    return s;
  };

  const db = {
    queries: 0,
    prepare: (q: string) => stmt(q),
    async batch(list: ReturnType<typeof stmt>[]) {
      db.queries++;
      sql.exec("begin");
      try {
        const out = list.map((s) => s._exec("all"));
        sql.exec("commit");
        return out;
      } catch (e) {
        sql.exec("rollback");
        throw e;
      }
    },
    async exec(q: string) {
      db.queries++;
      sql.exec(q);
      return { count: 1, duration: 0 };
    },
  };
  return db as unknown as FakeD1;
}
