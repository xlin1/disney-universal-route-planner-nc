import { describe, expect, it } from 'vitest'
import { formatOpening, pickHours, type ScheduleEntry } from './hours'

const LA = 'America/Los_Angeles'
const at = (iso: string) => Date.parse(iso)

// 7:45 PM in Los Angeles
const EVENING = at('2026-12-08T03:45:00Z')

const hollywood: ScheduleEntry[] = [
  { type: 'EXTRA_HOURS', openingTime: '2026-12-07T09:00:00-08:00', closingTime: '2026-12-07T10:00:00-08:00' },
  { type: 'OPERATING', openingTime: '2026-12-07T10:00:00-08:00', closingTime: '2026-12-07T18:00:00-08:00' },
  { type: 'EXTRA_HOURS', openingTime: '2026-12-08T09:00:00-08:00', closingTime: '2026-12-08T10:00:00-08:00' },
  { type: 'OPERATING', openingTime: '2026-12-08T10:00:00-08:00', closingTime: '2026-12-08T18:00:00-08:00' },
]

describe('pickHours', () => {
  it('returns the closing time while the park is open', () => {
    const noon = at('2026-12-07T20:00:00Z') // 12:00 PM PT
    expect(pickHours(hollywood, noon)).toEqual({ closesAt: at('2026-12-08T02:00:00Z'), opensAt: null })
  })

  it('returns the next opening once the park has closed for the day', () => {
    expect(pickHours(hollywood, EVENING)).toEqual({ closesAt: null, opensAt: at('2026-12-08T18:00:00Z') })
  })

  it('ignores early entry and after-hours ticketed events', () => {
    const earlyEntryOnly = at('2026-12-08T17:30:00Z') // 9:30 AM PT, only EXTRA_HOURS is running
    expect(pickHours(hollywood, earlyEntryOnly)).toEqual({ closesAt: null, opensAt: at('2026-12-08T18:00:00Z') })

    const ticketed: ScheduleEntry[] = [
      { type: 'OPERATING', openingTime: '2026-12-08T08:00:00-08:00', closingTime: '2026-12-08T21:00:00-08:00' },
      { type: 'TICKETED_EVENT', openingTime: '2026-12-08T21:00:00-08:00', closingTime: '2026-12-09T01:00:00-08:00' },
    ]
    const ninePm30 = at('2026-12-09T05:30:00Z')
    expect(pickHours(ticketed, ninePm30).closesAt).toBeNull()
  })

  it('handles a park that closes after midnight', () => {
    const disneyland: ScheduleEntry[] = [
      { type: 'OPERATING', openingTime: '2026-12-07T08:00:00-08:00', closingTime: '2026-12-08T00:00:00-08:00' },
    ]
    expect(pickHours(disneyland, EVENING).closesAt).toBe(at('2026-12-08T08:00:00Z'))
  })

  it('returns nothing for an empty or malformed schedule', () => {
    expect(pickHours([], EVENING)).toEqual({ closesAt: null, opensAt: null })
    expect(pickHours([{ type: 'OPERATING', openingTime: 'nope', closingTime: 'nope' }], EVENING)).toEqual({
      closesAt: null,
      opensAt: null,
    })
  })
})

describe('formatOpening', () => {
  it('shows just the time when it opens later the same day', () => {
    const earlyMorning = at('2026-12-08T14:00:00Z') // 6:00 AM PT
    expect(formatOpening(at('2026-12-08T18:00:00Z'), earlyMorning, LA)).toBe('10:00 AM')
  })

  it('says tomorrow for the next calendar day in the park timezone', () => {
    expect(formatOpening(at('2026-12-08T18:00:00Z'), EVENING, LA)).toBe('tomorrow 10:00 AM')
  })

  it('uses the weekday for later days', () => {
    expect(formatOpening(at('2026-12-11T18:00:00Z'), EVENING, LA)).toBe('Fri 10:00 AM')
  })

  it('compares days in the park timezone, not UTC', () => {
    // 11:30 PM PT on Dec 7 is already Dec 8 in UTC, but the park still calls it Dec 7.
    const lateNight = at('2026-12-08T07:30:00Z')
    expect(formatOpening(at('2026-12-08T18:00:00Z'), lateNight, LA)).toBe('tomorrow 10:00 AM')
  })
})
