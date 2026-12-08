import { createHash, timingSafeEqual } from 'node:crypto'
import { and, eq, gte, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { waitSnapshots } from '@/lib/db/schema'
import { PARKS } from '@/lib/parks'
import { fetchPark } from '@/lib/themeparks'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MIN_GAP_MINUTES = 10

function isAuthorized(req: Request) {
  const secret = process.env.CRON_SECRET
  // Fail closed: with no secret configured, nobody can trigger a snapshot.
  if (!secret) return false
  const given = req.headers.get('authorization') ?? ''
  const digest = (v: string) => createHash('sha256').update(v).digest()
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`))
}

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Snapshots are not configured' }, { status: 503 })
  }
  if (!isAuthorized(req)) return new NextResponse(null, { status: 401 })

  const results = await Promise.allSettled(
    PARKS.map(async (park) => {
      // A retried or doubled trigger shouldn't write the same moment twice.
      const [{ recent }] = await db
        .select({ recent: sql<number>`count(*)::int` })
        .from(waitSnapshots)
        .where(
          and(
            eq(waitSnapshots.parkId, park.id),
            gte(waitSnapshots.capturedAt, sql`now() - make_interval(mins => ${MIN_GAP_MINUTES})`),
          ),
        )
      if (recent > 0) return { park: park.shortName, rows: 0, note: 'recent snapshot exists' }

      const data = await fetchPark(park.id)
      const rides = data.rides.filter((r) => r.status !== 'CLOSED')
      // A park with nothing running is closed; don't store a page of empty rows.
      if (!rides.some((r) => r.status === 'OPERATING')) {
        return { park: park.shortName, rows: 0, note: 'park closed' }
      }

      await db.insert(waitSnapshots).values(
        rides.map((r) => ({
          parkId: park.id,
          rideId: r.id,
          rideName: r.name,
          status: r.status,
          waitMinutes: r.waitMinutes,
        })),
      )
      return { park: park.shortName, rows: rides.length }
    }),
  )

  const summary = results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { park: PARKS[i].shortName, error: true },
  )
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.error(`[snapshot] ${PARKS[i].shortName} failed`, r.reason)
  })

  return NextResponse.json({ ok: true, summary })
}
