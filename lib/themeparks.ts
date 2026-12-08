import 'server-only'
import { classifyRide } from './ride-type'
import type { ForecastPoint, ParkData, Ride, RideStatus } from './types'

const BASE = 'https://api.themeparks.wiki/v1'

type ApiLive = {
  id: string
  name: string
  entityType: string
  status?: string
  queue?: { STANDBY?: { waitTime?: number | null } }
  forecast?: { time: string; waitTime: number | null }[]
}

type ApiChild = {
  id: string
  entityType: string
  location?: { latitude: number; longitude: number }
}

async function getJson<T>(path: string, revalidate: number): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { next: { revalidate } })
  if (!res.ok) throw new Error(`ThemeParks.wiki ${path} responded ${res.status}`)
  return res.json() as Promise<T>
}

function normalizeStatus(status: string | undefined): RideStatus {
  if (status === 'OPERATING' || status === 'DOWN' || status === 'REFURBISHMENT') return status
  return 'CLOSED'
}

type ApiScheduleEntry = { type?: string; openingTime?: string; closingTime?: string }

/** Closing time of the operating window that contains `nowMs`, or null if there isn't one. */
async function fetchClosingTime(parkId: string, nowMs: number): Promise<number | null> {
  try {
    const { schedule } = await getJson<{ schedule: ApiScheduleEntry[] }>(`/entity/${parkId}/schedule`, 3600)
    let closesAt: number | null = null
    for (const entry of schedule) {
      if (entry.type !== 'OPERATING' || !entry.openingTime || !entry.closingTime) continue
      const opens = new Date(entry.openingTime).getTime()
      const closes = new Date(entry.closingTime).getTime()
      if (Number.isNaN(opens) || Number.isNaN(closes)) continue
      if (opens <= nowMs && nowMs < closes && (closesAt === null || closes > closesAt)) closesAt = closes
    }
    return closesAt
  } catch {
    // Hours are a nice-to-have; never fail the whole park because of them.
    return null
  }
}

export async function fetchPark(parkId: string): Promise<ParkData> {
  // Live wait times change constantly (cache 60s). Names and coordinates are stable (cache 1 day).
  const [entity, children, live, closesAt] = await Promise.all([
    getJson<{
      name: string
      timezone: string
      location?: { latitude: number; longitude: number }
    }>(`/entity/${parkId}`, 86400),
    getJson<{ children: ApiChild[] }>(`/entity/${parkId}/children`, 86400),
    getJson<{ liveData: ApiLive[] }>(`/entity/${parkId}/live`, 60),
    fetchClosingTime(parkId, Date.now()),
  ])

  const locations = new Map<string, { lat: number; lng: number }>()
  for (const child of children.children) {
    if (child.entityType === 'ATTRACTION' && child.location) {
      locations.set(child.id, { lat: child.location.latitude, lng: child.location.longitude })
    }
  }

  const rides: Ride[] = []
  for (const item of live.liveData) {
    if (item.entityType !== 'ATTRACTION') continue
    const loc = locations.get(item.id)
    if (!loc) continue

    const forecast: ForecastPoint[] = (item.forecast ?? [])
      .filter((f) => typeof f.waitTime === 'number')
      .map((f) => ({ time: new Date(f.time).getTime(), waitMinutes: f.waitTime as number }))

    rides.push({
      id: item.id,
      name: item.name,
      type: classifyRide(item.name),
      status: normalizeStatus(item.status),
      waitMinutes: item.queue?.STANDBY?.waitTime ?? null,
      lat: loc.lat,
      lng: loc.lng,
      forecast,
    })
  }

  const fallback = rides.length
    ? {
        lat: rides.reduce((sum, r) => sum + r.lat, 0) / rides.length,
        lng: rides.reduce((sum, r) => sum + r.lng, 0) / rides.length,
      }
    : { lat: 0, lng: 0 }

  return {
    parkId,
    name: entity.name,
    timezone: entity.timezone,
    entrance: entity.location
      ? { lat: entity.location.latitude, lng: entity.location.longitude }
      : fallback,
    rides,
    closesAt,
    updatedAt: new Date().toISOString(),
  }
}
