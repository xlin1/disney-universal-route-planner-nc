'use client'

import { Footprints, Hourglass, RotateCcw, Check } from 'lucide-react'
import type { Plan } from '@/lib/route'
import type { Ride } from '@/lib/types'
import { formatClock, formatDuration } from '@/lib/format'
import { RIDE_TYPE_LABEL } from '@/lib/ride-type'
import { Button } from '@/components/ui/button'

export function RoutePlan({
  plan,
  checkedOrderTotal,
  startLabel,
  nowMs,
  closesAt,
  timezone,
  ridden,
  skipped,
  onRidden,
  onUndo,
}: {
  plan: Plan | null
  checkedOrderTotal: number | null
  startLabel: string
  nowMs: number
  closesAt: number | null
  timezone: string
  ridden: Ride[]
  skipped: Ride[]
  onRidden: (id: string) => void
  onUndo: (id: string) => void
}) {
  const saved =
    plan && checkedOrderTotal !== null ? Math.round(checkedOrderTotal - plan.totalMin) : 0

  const minutesUntilClose = closesAt === null ? null : (closesAt - nowMs) / 60_000
  const overrun = plan && minutesUntilClose !== null ? Math.round(plan.totalMin - minutesUntilClose) : 0
  // You can't join a line after the park has closed.
  const tooLate =
    plan && minutesUntilClose !== null ? plan.stops.filter((s) => s.arriveAt > minutesUntilClose) : []

  return (
    <section aria-labelledby="route-heading" className="flex flex-col gap-4">
      <h2 id="route-heading" className="font-display text-xl font-semibold">
        Your route
      </h2>

      {skipped.length > 0 && (
        <p role="status" className="rounded-xl border border-accent bg-accent/30 p-3 text-sm">
          Left out because they are not running right now: {skipped.map((r) => r.name).join(', ')}.
        </p>
      )}

      {!plan ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
          <p className="font-display text-lg font-semibold">Nothing checked yet</p>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Check off the rides you want and the fastest order shows up here, rebuilt every time the
            wait times refresh.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-primary p-3 text-primary-foreground sm:p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Estimated finish</p>
            <p className="font-display text-2xl font-semibold tabular-nums sm:text-3xl">
              {formatClock(nowMs + plan.totalMin * 60_000, timezone)}
            </p>
            <p className="mt-1 text-sm text-primary-foreground/80">
              {plan.stops.length} {plan.stops.length === 1 ? 'ride' : 'rides'} in{' '}
              {formatDuration(plan.totalMin)}
              {saved >= 3 && `, about ${saved} min faster than the order you checked them in`}
            </p>
            {closesAt !== null && overrun <= 0 && (
              <p className="mt-1 text-sm text-primary-foreground/80">
                Park closes at {formatClock(closesAt, timezone)}, about {formatDuration(-overrun)} after you
                would finish.
              </p>
            )}
          </div>

          {closesAt !== null && overrun > 0 && (
            <p role="status" className="rounded-xl border border-accent bg-accent/30 p-3 text-sm text-pretty">
              The park closes at {formatClock(closesAt, timezone)}, and this plan runs about{' '}
              {formatDuration(overrun)} past that.
              {tooLate.length > 0 &&
                ` You probably will not get to ${
                  tooLate.length <= 3
                    ? tooLate.map((s) => s.ride.name).join(', ')
                    : `${tooLate.length} of the rides, starting with ${tooLate[0].ride.name}`
                } in time.`}
            </p>
          )}

          <ol className="flex flex-col gap-2">
            <li className="px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Start: {startLabel}
            </li>
            {plan.stops.map((stop, i) => (
              <li key={stop.ride.id} className="rounded-xl border border-border bg-card p-2.5 sm:p-3">
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-display font-semibold text-accent-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-balance">{stop.ride.name}</p>
                    <p className="text-xs text-muted-foreground">{RIDE_TYPE_LABEL[stop.ride.type]}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Footprints className="size-3.5" aria-hidden="true" />
                        {Math.max(1, Math.round(stop.walkMin))} min walk
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Hourglass className="size-3.5" aria-hidden="true" />
                        ~{Math.round(stop.waitMin)} min wait
                      </span>
                      <span className="tabular-nums">
                        in line {formatClock(nowMs + stop.arriveAt * 60_000, timezone)}
                      </span>
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="max-sm:min-h-11 max-sm:px-4"
                    onClick={() => onRidden(stop.ride.id)}
                  >
                    Rode it
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {ridden.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Ridden today
          </h3>
          <ul className="flex flex-col gap-1">
            {ridden.map((ride) => (
              <li
                key={ride.id}
                className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
              >
                <Check className="size-4 shrink-0 text-wait-low" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{ride.name}</span>
                <button
                  type="button"
                  onClick={() => onUndo(ride.id)}
                  className="-my-2 inline-flex min-h-11 items-center gap-1 px-2 text-xs font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
