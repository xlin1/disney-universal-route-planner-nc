export type ScheduleEntry = { type?: string; openingTime?: string; closingTime?: string }

export type ParkHours = {
  /** Closing time of the operating window that is open right now, in epoch ms. */
  closesAt: number | null
  /** Next opening time when the park is not open right now, in epoch ms. */
  opensAt: number | null
}

/**
 * From a park's schedule, find when it closes (if open right now) or when it opens next (if not).
 * Only regular OPERATING hours count: early entry and after-hours ticketed events are separate entries.
 */
export function pickHours(schedule: ScheduleEntry[], nowMs: number): ParkHours {
  let closesAt: number | null = null
  let opensAt: number | null = null

  for (const entry of schedule) {
    if (entry.type !== 'OPERATING' || !entry.openingTime || !entry.closingTime) continue
    const opens = new Date(entry.openingTime).getTime()
    const closes = new Date(entry.closingTime).getTime()
    if (Number.isNaN(opens) || Number.isNaN(closes)) continue

    if (opens <= nowMs && nowMs < closes) {
      if (closesAt === null || closes > closesAt) closesAt = closes
    } else if (opens > nowMs && (opensAt === null || opens < opensAt)) {
      opensAt = opens
    }
  }

  return closesAt !== null ? { closesAt, opensAt: null } : { closesAt: null, opensAt }
}

function localDay(ms: number, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(ms),
  )
}

/** "10:00 AM", "tomorrow 10:00 AM", or "Thu 10:00 AM", relative to the park's own calendar day. */
export function formatOpening(opensAtMs: number, nowMs: number, timeZone: string) {
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(
    new Date(opensAtMs),
  )
  const today = localDay(nowMs, timeZone)
  const day = localDay(opensAtMs, timeZone)
  if (day === today) return time
  if (day === localDay(nowMs + 24 * 3_600_000, timeZone)) return `tomorrow ${time}`
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(new Date(opensAtMs))
  return `${weekday} ${time}`
}
