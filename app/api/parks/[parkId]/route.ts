import { NextResponse } from 'next/server'
import { getPark } from '@/lib/parks'
import { fetchPark } from '@/lib/themeparks'

export async function GET(_req: Request, ctx: { params: Promise<{ parkId: string }> }) {
  const { parkId } = await ctx.params

  // Only proxy parks we explicitly support.
  if (!getPark(parkId)) {
    return NextResponse.json({ error: 'Unknown park' }, { status: 404 })
  }

  try {
    const data = await fetchPark(parkId)
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
    })
  } catch (error) {
    console.error('[parks] failed to load live data', error)
    return NextResponse.json({ error: 'Live data is temporarily unavailable' }, { status: 502 })
  }
}
