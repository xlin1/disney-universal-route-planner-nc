import type { Metadata } from 'next'
import Link from 'next/link'
import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Usage and data | Queue Compass',
  description: 'Live, aggregated usage numbers and wait-time history collected by Queue Compass.',
}

type Row = Record<string, string | number | null>

async function query(statement: ReturnType<typeof sql>): Promise<Row> {
  const result = await db.execute(statement)
  return (result.rows[0] ?? {}) as Row
}

async function loadStats() {
  try {
    const [usage, routes, snaps] = await Promise.all([
      query(sql`
        select
          count(distinct session_id)::int as sessions,
          count(distinct session_id) filter (where created_at > now() - interval '7 days')::int as sessions_7d,
          min(created_at) as since
        from usage_events`),
      query(sql`
        select
          count(*)::int as routes,
          count(*) filter (where (props->>'stops')::int >= 2)::int as multi_stop,
          round(avg((props->>'minutesSaved')::numeric) filter (where (props->>'stops')::int >= 2), 1)::float as avg_saved,
          round(sum((props->>'minutesSaved')::numeric) filter (where (props->>'stops')::int >= 2) / 60, 1)::float as hours_saved
        from usage_events where name = 'route_generated'`),
      query(sql`
        select
          count(*)::int as rows,
          count(distinct ride_id)::int as rides,
          min(captured_at) as first_at,
          max(captured_at) as last_at
        from wait_snapshots`),
    ])
    return { usage, routes, snaps }
  } catch (error) {
    console.error('[stats] failed to load', error)
    return null
  }
}

const number = new Intl.NumberFormat('en-US')
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</dd>
      {note && <p className="mt-1 text-xs text-pretty text-muted-foreground">{note}</p>}
    </div>
  )
}

export default async function StatsPage() {
  const stats = await loadStats()
  const days =
    stats?.snaps.first_at && stats.snaps.last_at
      ? Math.max(
          1,
          Math.ceil(
            (new Date(String(stats.snaps.last_at)).getTime() -
              new Date(String(stats.snaps.first_at)).getTime()) /
              86_400_000,
          ),
        )
      : 0

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-muted-foreground underline underline-offset-2">
          Back to Queue Compass
        </Link>
        <h1 className="font-display text-3xl font-semibold text-balance sm:text-4xl">Usage and data</h1>
        <p className="max-w-xl text-pretty text-muted-foreground">
          Real numbers from this deployment, aggregated and anonymous. A session is one browser tab
          visit, not one person, so repeat visitors count more than once.
        </p>
      </header>

      {!stats ? (
        <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm">
          The numbers are not available right now. Try again in a few minutes.
        </p>
      ) : (
        <>
          <section aria-labelledby="usage-heading" className="flex flex-col gap-3">
            <h2 id="usage-heading" className="font-display text-xl font-semibold">
              How it is used
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Stat
                label="Sessions, all time"
                value={number.format(Number(stats.usage.sessions ?? 0))}
                note={
                  stats.usage.since
                    ? `Counting since ${dateFormat.format(new Date(String(stats.usage.since)))}`
                    : 'Counting starts with the first visit'
                }
              />
              <Stat label="Sessions, last 7 days" value={number.format(Number(stats.usage.sessions_7d ?? 0))} />
              <Stat
                label="Routes planned"
                value={number.format(Number(stats.routes.routes ?? 0))}
                note={`${number.format(Number(stats.routes.multi_stop ?? 0))} had two or more rides`}
              />
              <Stat
                label="Average time saved per route"
                value={
                  stats.routes.avg_saved === null || stats.routes.avg_saved === undefined
                    ? 'No data yet'
                    : `${stats.routes.avg_saved} min`
                }
                note="Compared with riding in the order the rides were checked, on routes with two or more rides. Can be negative if the checked order was already better."
              />
            </dl>
          </section>

          <section aria-labelledby="data-heading" className="flex flex-col gap-3">
            <h2 id="data-heading" className="font-display text-xl font-semibold">
              Wait-time history
            </h2>
            <dl className="grid gap-3 sm:grid-cols-3">
              <Stat label="Readings saved" value={number.format(Number(stats.snaps.rows ?? 0))} />
              <Stat label="Rides tracked" value={number.format(Number(stats.snaps.rides ?? 0))} />
              <Stat label="Days of history" value={number.format(days)} />
            </dl>
            <p className="text-xs text-muted-foreground">
              Every 15 minutes while a park is open, the standby wait for each running ride is saved.
              Source: ThemeParks.wiki.
            </p>
          </section>
        </>
      )}
    </main>
  )
}
