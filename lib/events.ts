/**
 * Anonymous product events. Shared by the browser (to send) and the server (to validate),
 * so the server never trusts anything beyond this allowlist.
 */
export const EVENT_PROPS = {
  session_start: [],
  park_selected: [],
  map_opened: [],
  ride_ridden: [],
  route_generated: ['stops', 'totalMin', 'minutesSaved'],
} as const

export type EventName = keyof typeof EVENT_PROPS

export const EVENT_NAMES = Object.keys(EVENT_PROPS) as EventName[]

export function isEventName(value: unknown): value is EventName {
  return typeof value === 'string' && (EVENT_NAMES as string[]).includes(value)
}

export const SESSION_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/

/** Keep only the numeric props this event is allowed to carry, clamped to sane ranges. */
export function sanitizeProps(name: EventName, raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const key of EVENT_PROPS[name]) {
    const value = (raw as Record<string, unknown>)[key]
    if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = Math.round(Math.min(Math.max(value, -10_000), 10_000))
    }
  }
  return out
}
