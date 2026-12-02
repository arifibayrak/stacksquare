// One-off: publish the Orchestra hackathon (12 Dec 2026, Entrepreneurs First) as a main-list event.
// Idempotent on title. Usage: node --env-file=.env.local scripts/add-orchestra-event.mjs
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
try {
  const [have] = await sql`SELECT id FROM events WHERE title = 'Orchestra Hackathon'`;
  if (have) console.log("already there:", have.id);
  else {
    const slug = "orchestra-hackathon-" + Math.random().toString(36).slice(2, 6);
    const [row] = await sql`INSERT INTO events (title, slug, summary, luma_url, start_at, location, cover_image, status, featured, sort_order)
      VALUES ('Orchestra Hackathon', ${slug},
        'One day to build an AI native operation, with agents doing the work. A selective hackathon for the strongest builders, researchers and founders in London, on real partner problems.',
        'https://luma.com/qga6hf4t', '2026-12-12T09:00:00Z', 'Entrepreneurs First, London', '/events/orchestra/cover.jpg', 'published', true, 0)
      RETURNING id, slug`;
    console.log("added:", row.id, row.slug);
  }
} finally {
  await sql.end();
}
