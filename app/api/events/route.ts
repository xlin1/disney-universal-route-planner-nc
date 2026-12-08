import { and, eq, gte, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usageEvents } from '@/lib/db/schema'
import { SESSION_ID_PATTERN, isEventName, sanitizeProps } from '@/lib/events'
import { getPark } from '@/lib/parks'

const MAX_BODY_BYTES = 2_048
const MAX_EVENTS_PER_SESSION_PER_HOUR = 300
const BOT_PATTERN = /bot|crawl|spider|slurp|headless|preview|monitor|curl|wget|python-requests/i

export async function POST(req: Request) {
  // Browsers always send Origin on cross-site POSTs; refuse anything not from this site.
  const origin = req.headers.get('origin')
  const host = req.headers.get('host')
  if (origin) {
    try {
      if (new URL(origin).host !== host) return new NextResponse(null, { status: 403 })
    } catch {
      return new NextResponse(null, { status: 403 })
    }
  }

  // Bots would inflate the numbers; accept the request but don't record it.
  if (BOT_PATTERN.test(req.headers.get('user-agent') ?? '')) {
    return new NextResponse(null, { status: 204 })
  }

  const text = await req.text()
  if (text.length > MAX_BODY_BYTES) return NextResponse.json({ error: 'Too large' }, { status: 413 })

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const { name, sessionId, parkId, props } = (body ?? {}) as Record<string, unknown>

  if (!isEventName(name)) return NextResponse.json({ error: 'Unknown event' }, { status: 400 })
  if (typeof sessionId !== 'string' || !SESSION_ID_PATTERN.test(sessionId)) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 400 })
  }
  if (parkId != null && (typeof parkId !== 'string' || !getPark(parkId))) {
    return NextResponse.json({ error: 'Unknown park' }, { status: 400 })
  }

  try {
    const [{ recent }] = await db
      .select({ recent: sql<number>`count(*)::int` })
      .from(usageEvents)
      .where(
        and(
          eq(usageEvents.sessionId, sessionId),
          gte(usageEvents.createdAt, sql`now() - interval '1 hour'`),
        ),
      )
    if (recent >= MAX_EVENTS_PER_SESSION_PER_HOUR) {
      return NextResponse.json({ error: 'Rate limited' }, { status: 429 })
    }

    await db.insert(usageEvents).values({
      sessionId,
      name,
      parkId: (parkId as string | null | undefined) ?? null,
      props: sanitizeProps(name, props),
    })
  } catch (error) {
    // Analytics must never break the app; log and move on.
    console.error('[events] failed to record event', error)
    return new NextResponse(null, { status: 202 })
  }

  return new NextResponse(null, { status: 204 })
}
