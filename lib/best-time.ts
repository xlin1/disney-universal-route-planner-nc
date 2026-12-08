import type { ForecastPoint } from './types'

export type HistoryHour = { hour: number; avgWait: number; samples: number }

export type RideHistory = {
  hours: HistoryHour[]
  /** Distinct days that contributed readings. */
  days: number
  totalSamples: number
}

export type ChartRow = {
  hour: number
  label: string
  typical: number | null
  forecast: number | null
}

/** Fewer readings than this in an hour is noise, not a pattern. */
export const MIN_SAMPLES_PER_HOUR = 3

export function hourLabel(hour: number) {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}${hour < 12 ? 'a' : 'p'}`
}

export function hourLong(hour: number) {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12} ${hour < 12 ? 'AM' : 'PM'}`
}

/** Park-local hour (0-23) of an instant. */
export function localHour(ms: number, timeZone: string) {
  const part = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone })
    .formatToParts(new Date(ms))
    .find((p) => p.type === 'hour')
  return Number(part?.value ?? 0)
}

/** Average the park's own hourly forecast into park-local hours. */
export function forecastByHour(forecast: ForecastPoint[], timeZone: string) {
  const sums = new Map<number, { total: number; n: number }>()
  for (const point of forecast) {
    const h = localHour(point.time, timeZone)
    const entry = sums.get(h) ?? { total: 0, n: 0 }
    entry.total += point.waitMinutes
    entry.n += 1
    sums.set(h, entry)
  }
  return new Map([...sums].map(([h, { total, n }]) => [h, Math.round(total / n)]))
}

/**
 * Merge history and forecast into one row per hour. Hours run from 6 AM so a park that stays
 * open past midnight reads left to right in the order a day actually goes.
 */
export function buildChartRows(history: RideHistory | undefined, forecast: Map<number, number>): ChartRow[] {
  const typical = new Map<number, number>()
  for (const h of history?.hours ?? []) {
    if (h.samples >= MIN_SAMPLES_PER_HOUR) typical.set(h.hour, h.avgWait)
  }
  const order = [...Array(24).keys()].map((i) => (i + 6) % 24)
  const rows = order
    .filter((hour) => typical.has(hour) || forecast.has(hour))
    .map((hour) => ({
      hour,
      label: hourLabel(hour),
      typical: typical.get(hour) ?? null,
      forecast: forecast.get(hour) ?? null,
    }))
  return rows
}

export type BestTime = { hour: number; wait: number; source: 'history' | 'forecast' }

/** Park-local hours of forecast points that have not happened yet (with a little grace for the current hour). */
export function upcomingForecastHours(forecast: ForecastPoint[], timeZone: string, nowMs: number) {
  return new Set(
    forecast.filter((p) => p.time >= nowMs - 30 * 60_000).map((p) => localHour(p.time, timeZone)),
  )
}

/**
 * Lowest-wait hour, preferring real history over the park's forecast. History describes a typical
 * day, so any hour qualifies; the forecast is for today only, so past hours do not.
 */
export function pickBestTime(rows: ChartRow[], upcomingHours: Set<number>): BestTime | null {
  const pick = (key: 'typical' | 'forecast', source: BestTime['source']): BestTime | null => {
    let best: BestTime | null = null
    for (const row of rows) {
      if (key === 'forecast' && !upcomingHours.has(row.hour)) continue
      const wait = row[key]
      if (wait !== null && (best === null || wait < best.wait)) best = { hour: row.hour, wait, source }
    }
    return best
  }
  return pick('typical', 'history') ?? pick('forecast', 'forecast')
}
