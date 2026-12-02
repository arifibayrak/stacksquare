import Link from "next/link";
import Script from "next/script";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { EventCard } from "@/components/event-card";
import { FadeIn, MaskedLine, Reveal } from "@/components/motion/reveal";
import { EVENT_SERIES, type EventSeriesKey } from "@/db/schema";
import { getSeriesEvents } from "@/lib/events";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ series: string }> };

const seriesOf = (key: string) =>
  key in EVENT_SERIES ? EVENT_SERIES[key as EventSeriesKey] : null;

export async function generateMetadata({ params }: Props) {
  const s = seriesOf((await params).series);
  if (!s) return {};
  return { title: `${s.name} · Stacksquare`, description: s.blurb };
}

/* Archive page for an event series that is kept off the main lists
   (linked only from the bottom of /events). */
export default async function SeriesPage({ params }: Props) {
  const key = (await params).series;
  const s = seriesOf(key);
  if (!s) notFound();
  const { upcoming, past } = await getSeriesEvents(key as EventSeriesKey);

  return (
    <PublicShell>
      <main className="mx-auto max-w-4xl px-6">
        <section className="py-24 sm:py-32">
          <FadeIn delay={0.05}>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--color-ink-muted)]">
              <Link href="/events" className="transition-colors hover:text-[var(--color-ink)]">
                Events
              </Link>{" "}
              / Archive
            </p>
          </FadeIn>
          <h1 className="mt-8 max-w-3xl font-display text-5xl font-medium leading-[1.06] text-[var(--color-ink)] sm:text-6xl">
            <MaskedLine delay={0.12}>{s.name}</MaskedLine>
          </h1>
          <FadeIn delay={0.35}>
            <p className="mt-10 max-w-2xl text-lg leading-relaxed text-[var(--color-ink-soft)] sm:text-xl">
              {s.blurb}
            </p>
          </FadeIn>
        </section>

        {upcoming.length > 0 && (
          <section className="pb-20">
            <Reveal>
              <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--color-ink-muted)]">
                Upcoming
              </h2>
            </Reveal>
            <div className="mt-10 space-y-12">
              {upcoming.map((e, i) => (
                <Reveal key={e.id} delay={i * 0.06}>
                  <EventCard event={e} variant="upcoming" index={i} />
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section className="border-t border-[var(--color-rule)] py-20">
            <Reveal>
              <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--color-ink-muted)]">
                Past editions
              </h2>
            </Reveal>
            <div className="mt-10 space-y-12">
              {past.map((e, i) => (
                <Reveal key={e.id} delay={i * 0.06}>
                  <EventCard event={e} variant="past" index={i} />
                </Reveal>
              ))}
            </div>
          </section>
        )}

        <p className="border-t border-[var(--color-rule)] py-10 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--color-ink-muted)]">
          <Link href="/events" className="underline decoration-[var(--color-rule)] underline-offset-4 transition-colors hover:text-[var(--color-ink)]">
            All Stacksquare events
          </Link>
        </p>
      </main>
      <Script
        id="luma-checkout"
        src="https://embed.lu.ma/checkout-button.js"
        strategy="afterInteractive"
      />
    </PublicShell>
  );
}
