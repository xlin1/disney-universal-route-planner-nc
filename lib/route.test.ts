import { describe, expect, it } from 'vitest'
import { expectedWait, optimizeRoute, simulate, walkMinutes } from './route'
import type { Ride } from './types'

const NOW = Date.parse('2026-12-08T18:00:00Z')
const MIN = 60_000

// About 111 metres per 0.001 degrees of latitude.
const ORIGIN = { lat: 33.81, lng: -117.92 }

function ride(id: string, overrides: Partial<Ride> = {}): Ride {
  return {
    id,
    name: `Ride ${id}`,
    type: 'coaster',
    status: 'OPERATING',
    waitMinutes: 20,
    lat: ORIGIN.lat,
    lng: ORIGIN.lng,
    forecast: [],
    ...overrides,
  }
}

function at(id: string, northMetres: number, overrides: Partial<Ride> = {}): Ride {
  return ride(id, { lat: ORIGIN.lat + northMetres / 111_000, ...overrides })
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  )
}

// Small deterministic generator so the randomized cases are repeatable.
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296
    return state / 4_294_967_296
  }
}

describe('walkMinutes', () => {
  it('is zero for the same point', () => {
    expect(walkMinutes(ORIGIN, ORIGIN)).toBe(0)
  })

  it('is symmetric', () => {
    const a = at('a', 0)
    const b = at('b', 800)
    expect(walkMinutes(a, b)).toBeCloseTo(walkMinutes(b, a), 6)
  })

  it('applies the winding-path factor and crowd-speed walking pace', () => {
    // 1 km straight line * 1.35 path factor at 3.2 km/h
    const minutes = walkMinutes(ORIGIN, { lat: ORIGIN.lat + 1 / 111.195, lng: ORIGIN.lng })
    expect(minutes).toBeCloseTo((1.35 / 3.2) * 60, 1)
  })

  it('grows with distance', () => {
    expect(walkMinutes(ORIGIN, at('b', 500))).toBeGreaterThan(walkMinutes(ORIGIN, at('a', 100)))
  })
})

describe('expectedWait', () => {
  it('uses the live wait for arrivals in the near term', () => {
    const r = ride('a', { waitMinutes: 25, forecast: [{ time: NOW + 45 * MIN, waitMinutes: 80 }] })
    expect(expectedWait(r, 10, NOW)).toBe(25)
    expect(expectedWait(r, 30, NOW)).toBe(25)
  })

  it('falls back to a default when no wait is reported', () => {
    expect(expectedWait(ride('a', { waitMinutes: null }), 5, NOW)).toBe(15)
  })

  it('uses the forecast point nearest to a later arrival', () => {
    const r = ride('a', {
      waitMinutes: 20,
      forecast: [
        { time: NOW + 40 * MIN, waitMinutes: 35 },
        { time: NOW + 100 * MIN, waitMinutes: 70 },
        { time: NOW + 160 * MIN, waitMinutes: 45 },
      ],
    })
    expect(expectedWait(r, 95, NOW)).toBe(70)
    expect(expectedWait(r, 45, NOW)).toBe(35)
  })

  it('ignores a forecast more than two hours from the arrival time', () => {
    const r = ride('a', { waitMinutes: 20, forecast: [{ time: NOW + 10 * MIN, waitMinutes: 90 }] })
    expect(expectedWait(r, 200, NOW)).toBe(20)
  })

  it('ignores a forecast of zero, which usually means the park is closed by then', () => {
    const r = ride('a', { waitMinutes: 20, forecast: [{ time: NOW + 90 * MIN, waitMinutes: 0 }] })
    expect(expectedWait(r, 90, NOW)).toBe(20)
  })
})

describe('simulate', () => {
  it('returns an empty plan for no rides', () => {
    expect(simulate([], ORIGIN, NOW)).toEqual({ stops: [], totalMin: 0 })
  })

  it('adds walk, wait and the six-minute ride for a single stop', () => {
    const target = at('a', 500, { waitMinutes: 20 })
    const { stops, totalMin } = simulate([target], ORIGIN, NOW)
    const walk = walkMinutes(ORIGIN, target)
    expect(stops[0].walkMin).toBeCloseTo(walk, 6)
    expect(stops[0].waitMin).toBe(20)
    expect(stops[0].rideMin).toBe(6)
    expect(stops[0].arriveAt).toBeCloseTo(walk, 6)
    expect(totalMin).toBeCloseTo(walk + 20 + 6, 6)
  })

  it('chains stops so each one starts where the last ended', () => {
    const rides = [at('a', 200), at('b', 700), at('c', 300)]
    const { stops, totalMin } = simulate(rides, ORIGIN, NOW)
    expect(stops[1].arriveAt).toBeCloseTo(stops[0].doneAt + walkMinutes(rides[0], rides[1]), 6)
    expect(stops[2].arriveAt).toBeCloseTo(stops[1].doneAt + walkMinutes(rides[1], rides[2]), 6)
    expect(totalMin).toBeCloseTo(stops[2].doneAt, 6)
  })

  it('walks from the given start, not from the first ride', () => {
    const rides = [at('a', 1000)]
    const fromHere = simulate(rides, ORIGIN, NOW).totalMin
    const fromThere = simulate(rides, rides[0], NOW).totalMin
    expect(fromHere).toBeGreaterThan(fromThere)
    expect(fromThere).toBeCloseTo(20 + 6, 6)
  })
})

describe('optimizeRoute', () => {
  it('handles no rides', () => {
    expect(optimizeRoute([], ORIGIN, NOW)).toEqual({ stops: [], totalMin: 0 })
  })

  it('handles a single ride', () => {
    const only = at('a', 300)
    const plan = optimizeRoute([only], ORIGIN, NOW)
    expect(plan.stops.map((s) => s.ride.id)).toEqual(['a'])
    expect(plan.totalMin).toBeCloseTo(simulate([only], ORIGIN, NOW).totalMin, 6)
  })

  it('visits every ride exactly once', () => {
    const rng = seeded(7)
    const rides = Array.from({ length: 9 }, (_, i) => at(`r${i}`, rng() * 2000, { waitMinutes: 5 + Math.round(rng() * 60) }))
    const plan = optimizeRoute(rides, ORIGIN, NOW)
    expect(plan.stops.map((s) => s.ride.id).sort()).toEqual(rides.map((r) => r.id).sort())
  })

  it('reports a total that matches simulating its own order', () => {
    const rides = [at('a', 900), at('b', 100), at('c', 500), at('d', 1500)]
    const plan = optimizeRoute(rides, ORIGIN, NOW)
    const replay = simulate(
      plan.stops.map((s) => s.ride),
      ORIGIN,
      NOW,
    )
    expect(plan.totalMin).toBeCloseTo(replay.totalMin, 6)
  })

  it('does not mutate the input array', () => {
    const rides = [at('a', 900), at('b', 100), at('c', 500)]
    const copy = [...rides]
    optimizeRoute(rides, ORIGIN, NOW)
    expect(rides).toEqual(copy)
  })

  it('beats a back-and-forth order for rides along a line', () => {
    const rides = [at('far', 1800), at('near', 200), at('mid', 1000)]
    const plan = optimizeRoute(rides, ORIGIN, NOW)
    expect(plan.stops.map((s) => s.ride.id)).toEqual(['near', 'mid', 'far'])
    expect(plan.totalMin).toBeLessThan(simulate(rides, ORIGIN, NOW).totalMin)
  })

  it('rides a ride first when its forecast wait climbs later in the day', () => {
    // All at the same spot, so only waiting time differs between orders.
    const rising = ride('rising', {
      waitMinutes: 10,
      forecast: [{ time: NOW + 55 * MIN, waitMinutes: 90 }],
    })
    const steadyA = ride('steadyA', { waitMinutes: 20 })
    const steadyB = ride('steadyB', { waitMinutes: 20 })
    const plan = optimizeRoute([steadyA, steadyB, rising], ORIGIN, NOW)
    expect(plan.stops[0].ride.id).toBe('rising')
    expect(plan.totalMin).toBeLessThan(simulate([steadyA, steadyB, rising], ORIGIN, NOW).totalMin)
  })

  it('stays close to the best possible order on small random parks', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const rng = seeded(seed)
      const rides = Array.from({ length: 6 }, (_, i) =>
        at(`s${seed}-${i}`, rng() * 2500, {
          lng: ORIGIN.lng + (rng() * 2500) / 92_000,
          waitMinutes: 5 + Math.round(rng() * 80),
          forecast: rng() > 0.5 ? [{ time: NOW + 70 * MIN, waitMinutes: 10 + Math.round(rng() * 90) }] : [],
        }),
      )
      const best = Math.min(...permutations(rides).map((order) => simulate(order, ORIGIN, NOW).totalMin))
      const found = optimizeRoute(rides, ORIGIN, NOW).totalMin
      expect(found).toBeGreaterThanOrEqual(best - 1e-6)
      expect(found).toBeLessThanOrEqual(best * 1.05)
    }
  })

  it('handles a full-park selection quickly', () => {
    const rng = seeded(42)
    const rides = Array.from({ length: 40 }, (_, i) =>
      at(`p${i}`, rng() * 3000, { lng: ORIGIN.lng + (rng() * 3000) / 92_000, waitMinutes: Math.round(rng() * 90) }),
    )
    const started = performance.now()
    const plan = optimizeRoute(rides, ORIGIN, NOW)
    expect(plan.stops).toHaveLength(40)
    expect(performance.now() - started).toBeLessThan(2000)
  })
})
