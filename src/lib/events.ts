import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db, events, type EventItem, type EventSeriesKey } from "@/db";

export type SplitEvents = {
  upcoming: EventItem[];
  past: EventItem[];
};

function startMs(e: EventItem): number | null {
  if (!e.startAt) return null;
  const t = new Date(e.startAt).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Published events for the public site, split into upcoming (active) and past
 * (finished). Undated events are treated as upcoming and sorted last.
 * Upcoming: soonest first. Past: most recent first (recap archive order).
 */
export async function getPublishedEvents(): Promise<SplitEvents> {
  // Events in a series live on their own archive page, not the main lists.
  const rows = await db
    .select()
    .from(events)
    .where(and(eq(events.status, "published"), isNull(events.series)));
  return split(rows);
}

/** Published events of one series, for its archive page (/events/<series>). */
export async function getSeriesEvents(series: EventSeriesKey): Promise<SplitEvents> {
  const rows = await db
    .select()
    .from(events)
    .where(and(eq(events.status, "published"), eq(events.series, series)));
  return split(rows);
}

/** Series keys that have at least one published event (for the quiet archive links). */
export async function getPublishedSeries(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ series: events.series })
    .from(events)
    .where(and(eq(events.status, "published"), isNotNull(events.series)));
  return rows.map((r) => r.series).filter((x): x is string => Boolean(x));
}

function split(rows: EventItem[]): SplitEvents {
  const now = Date.now();
  const upcoming: EventItem[] = [];
  const past: EventItem[] = [];

  for (const e of rows) {
    const ms = startMs(e);
    if (ms !== null && ms < now) past.push(e);
    else upcoming.push(e);
  }

  upcoming.sort((a, b) => (startMs(a) ?? Infinity) - (startMs(b) ?? Infinity));
  past.sort((a, b) => (startMs(b) ?? 0) - (startMs(a) ?? 0));

  return { upcoming, past };
}
