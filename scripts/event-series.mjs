// One-off: add events.series (additive, idempotent) and move the Turkish Builders
// Meetup events into their own series. Usage:
//   node --env-file=.env.local scripts/event-series.mjs          (dry run: lists events)
//   node --env-file=.env.local scripts/event-series.mjs --apply  (alters + updates)
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const apply = process.argv.includes("--apply");
try {
  const rows = await sql`SELECT id, title, status, start_at FROM events ORDER BY start_at NULLS LAST`;
  for (const r of rows) console.log(`${r.status.padEnd(9)} ${r.start_at?.toISOString().slice(0, 10) ?? "undated   "} ${r.title}`);
  if (apply) {
    await sql`ALTER TABLE events ADD COLUMN IF NOT EXISTS series text`;
    const moved = await sql`UPDATE events SET series = 'turkish-builders', updated_at = now()
      WHERE title ILIKE 'Turkish Builders Meetup%' RETURNING title`;
    console.log(`\ncolumn ready; moved to series 'turkish-builders': ${moved.map((m) => m.title).join(", ") || "none"}`);
  }
} finally {
  await sql.end();
}
