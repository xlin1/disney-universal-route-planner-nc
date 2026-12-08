import type { RideType } from './ride-type'

export type RideStatus = 'OPERATING' | 'DOWN' | 'CLOSED' | 'REFURBISHMENT'

export type ForecastPoint = {
  /** epoch milliseconds */
  time: number
  waitMinutes: number
}

export type Ride = {
  id: string
  name: string
  type: RideType
  status: RideStatus
  /** Current standby wait in minutes, or null when the park isn't reporting one. */
  waitMinutes: number | null
  lat: number
  lng: number
  forecast: ForecastPoint[]
}

export type ParkData = {
  parkId: string
  name: string
  timezone: string
  entrance: { lat: number; lng: number }
  rides: Ride[]
  /** Today's closing time in epoch ms, or null when the park is not in its operating window or hours are unknown. */
  closesAt: number | null
  /** Next opening time in epoch ms when the park is not open right now, or null. */
  opensAt: number | null
  updatedAt: string
}
