import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import type { RideHistory } from '@/lib/best-time'
import { db } from '@/lib/db'
import { getPark } from '@/lib/parks'

const RIDE_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/

type Row = { hour: number; avg_wait: number; samples: number; days: number }

export async function GET(_req: Request, ctx: { params: Promise<{ parkId: string; rideId: string }> }) {
  const { parkId, rideId } = await ctx.params
  const park = getPark(parkId)
  if (!park) return NextResponse.json({ error: 'Unknown park' }, { status: 404 })
  if (!RIDE_ID_PATTERN.test(rideId)) return NextResponse.json({ error: 'Invalid ride' }, { status: 400 })

  try {
    const result = await db.execute(sql`
      select
        extract(hour from captured_at at time zone ${park.timezone}::text)::int as hour,
        round(avg(wait_minutes))::int as avg_wait,
        count(*)::int as samples,
        count(distinct (captured_at at time zone ${park.timezone}::text)::date)::int as days
      from wait_snapshots
      where park_id = ${parkId}
        and ride_id = ${rideId}
        and status = 'OPERATING'
        and wait_minutes is not null
      group by 1
      order by 1`)

    const rows = result.rows as Row[]
    const history: RideHistory = {
      hours: rows.map((r) => ({ hour: r.hour, avgWait: r.avg_wait, samples: r.samples })),
      days: rows.reduce((max, r) => Math.max(max, r.days), 0),
      totalSamples: rows.reduce((sum, r) => sum + r.samples, 0),
    }
    return NextResponse.json(history, {
      headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
    })
  } catch (error) {
    console.error('[history] failed to load', error)
    return NextResponse.json({ error: 'History is temporarily unavailable' }, { status: 502 })
  }
}
