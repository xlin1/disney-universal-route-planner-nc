import { describe, expect, it } from 'vitest'
import {
  buildChartRows,
  forecastByHour,
  hourLabel,
  hourLong,
  localHour,
  pickBestTime,
  upcomingForecastHours,
  type RideHistory,
} from './best-time'

const LA = 'America/Los_Angeles'
// 7:00 PM in Los Angeles
const NOW = Date.parse('2026-12-08T03:00:00Z')

function forecastAt(hoursLocal: number[]) {
  // 4 PM Los Angeles is 00:00 UTC on 2026-12-08
  return hoursLocal.map((h) => ({
    time: Date.parse('2026-12-08T00:00:00Z') + (h - 16) * 3_600_000,
    waitMinutes: 10 + h,
  }))
}

describe('hour formatting', () => {
  it('formats short and long labels across midnight and noon', () => {
    expect(hourLabel(0)).toBe('12a')
    expect(hourLabel(12)).toBe('12p')
    expect(hourLabel(13)).toBe('1p')
    expect(hourLong(0)).toBe('12 AM')
    expect(hourLong(21)).toBe('9 PM')
  })
})

describe('localHour', () => {
  it('converts an instant to the park-local hour', () => {
    expect(localHour(NOW, LA)).toBe(19)
    expect(localHour(NOW, 'America/New_York')).toBe(22)
  })
})

describe('forecastByHour', () => {
  it('averages forecast points that land in the same local hour', () => {
    const map = forecastByHour(
      [
        { time: NOW, waitMinutes: 20 },
        { time: NOW + 20 * 60_000, waitMinutes: 40 },
      ],
      LA,
    )
    expect(map.get(19)).toBe(30)
  })
})

describe('buildChartRows', () => {
  const history: RideHistory = {
    days: 5,
    totalSamples: 100,
    hours: [
      { hour: 9, avgWait: 20, samples: 20 },
      { hour: 22, avgWait: 5, samples: 2 },
      { hour: 0, avgWait: 10, samples: 9 },
    ],
  }

  it('drops hours with too few readings to be a pattern', () => {
    const rows = buildChartRows(history, new Map())
    expect(rows.some((r) => r.hour === 22)).toBe(false)
  })

  it('orders hours from 6 AM so a late night reads after the evening', () => {
    const rows = buildChartRows(history, new Map([[20, 30]]))
    expect(rows.map((r) => r.label)).toEqual(['9a', '8p', '12a'])
  })

  it('returns nothing when there is no history and no forecast', () => {
    expect(buildChartRows(undefined, new Map())).toEqual([])
  })
})

describe('pickBestTime', () => {
  const history: RideHistory = {
    days: 5,
    totalSamples: 100,
    hours: [
      { hour: 9, avgWait: 20, samples: 20 },
      { hour: 15, avgWait: 50, samples: 20 },
    ],
  }

  it('prefers real history over the forecast', () => {
    const forecast = forecastByHour(forecastAt([20, 21]), LA)
    const rows = buildChartRows(history, forecast)
    expect(pickBestTime(rows, upcomingForecastHours(forecastAt([20, 21]), LA, NOW))).toEqual({
      hour: 9,
      wait: 20,
      source: 'history',
    })
  })

  it('only suggests forecast hours that have not passed yet', () => {
    const points = forecastAt([8, 12, 19, 20, 23])
    const rows = buildChartRows(undefined, forecastByHour(points, LA))
    // 8 AM has the lowest wait, but it is already 7 PM.
    expect(pickBestTime(rows, upcomingForecastHours(points, LA, NOW))).toEqual({
      hour: 19,
      wait: 29,
      source: 'forecast',
    })
  })

  it('returns null when the forecast has only past hours and there is no history', () => {
    const points = forecastAt([8, 12])
    const rows = buildChartRows(undefined, forecastByHour(points, LA))
    expect(pickBestTime(rows, upcomingForecastHours(points, LA, NOW))).toBeNull()
  })
})
