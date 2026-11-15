import type { Ride } from './types'

export type Point = { lat: number; lng: number }

export type Stop = {
  ride: Ride
  walkMin: number
  waitMin: number
  rideMin: number
  /** minutes from now when you reach the queue */
  arriveAt: number
  /** minutes from now when you step off */
  doneAt: number
}

export type Plan = {
  stops: Stop[]
  totalMin: number
}

// A crowded park walks slower than a sidewalk, and paths are never straight lines.
const WALK_KMH = 3.2
const PATH_FACTOR = 1.35
const RIDE_MIN = 6
const DEFAULT_WAIT_MIN = 15
const LIVE_WINDOW_MIN = 30

export function walkMinutes(a: Point, b: Point) {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  const km = 2 * R * Math.asin(Math.sqrt(h)) * PATH_FACTOR
  return (km / WALK_KMH) * 60
}

/**
 * Expected wait when you'd arrive `offsetMin` from now. Near-term uses the live
 * number; later in the plan we lean on the park's hourly forecast when present.
 */
export function expectedWait(ride: Ride, offsetMin: number, nowMs: number) {
  const live = ride.waitMinutes ?? DEFAULT_WAIT_MIN
  if (offsetMin <= LIVE_WINDOW_MIN || ride.forecast.length === 0) return live

  const target = nowMs + offsetMin * 60_000
  let best = ride.forecast[0]
  for (const point of ride.forecast) {
    if (Math.abs(point.time - target) < Math.abs(best.time - target)) best = point
  }
  // Ignore a forecast point that is more than 2h from our arrival time.
  if (Math.abs(best.time - target) > 2 * 3_600_000) return live
  // A forecast of 0 usually means "park is closed by then", not "no line"; don't plan around it.
  if (best.waitMinutes <= 0) return live
  return best.waitMinutes
}

export function simulate(order: Ride[], start: Point, nowMs: number): Plan {
  let t = 0
  let here = start
  const stops: Stop[] = []
  for (const ride of order) {
    const walkMin = walkMinutes(here, ride)
    const arriveAt = t + walkMin
    const waitMin = expectedWait(ride, arriveAt, nowMs)
    const doneAt = arriveAt + waitMin + RIDE_MIN
    stops.push({ ride, walkMin, waitMin, rideMin: RIDE_MIN, arriveAt, doneAt })
    t = doneAt
    here = ride
  }
  return { stops, totalMin: t }
}

function greedyOrder(rides: Ride[], start: Point, nowMs: number) {
  const remaining = [...rides]
  const order: Ride[] = []
  let here = start
  let t = 0
  while (remaining.length) {
    let bestIdx = 0
    let bestCost = Infinity
    remaining.forEach((ride, i) => {
      const walk = walkMinutes(here, ride)
      const cost = walk + expectedWait(ride, t + walk, nowMs) + RIDE_MIN
      if (cost < bestCost) {
        bestCost = cost
        bestIdx = i
      }
    })
    const [next] = remaining.splice(bestIdx, 1)
    t += bestCost
    here = next
    order.push(next)
  }
  return order
}

/** Nearest-neighbour seed, then 2-opt and relocate passes scored by the full timeline. */
export function optimizeRoute(rides: Ride[], start: Point, nowMs: number): Plan {
  if (rides.length <= 1) return simulate(rides, start, nowMs)

  let best = greedyOrder(rides, start, nowMs)
  let bestTotal = simulate(best, start, nowMs).totalMin

  for (let pass = 0; pass < 30; pass++) {
    let improved = false

    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ]
        const total = simulate(candidate, start, nowMs).totalMin
        if (total < bestTotal - 0.01) {
          best = candidate
          bestTotal = total
          improved = true
        }
      }
    }

    for (let from = 0; from < best.length; from++) {
      for (let to = 0; to < best.length; to++) {
        if (from === to) continue
        const candidate = [...best]
        const [moved] = candidate.splice(from, 1)
        candidate.splice(to, 0, moved)
        const total = simulate(candidate, start, nowMs).totalMin
        if (total < bestTotal - 0.01) {
          best = candidate
          bestTotal = total
          improved = true
        }
      }
    }

    if (!improved) break
  }

  return simulate(best, start, nowMs)
}
