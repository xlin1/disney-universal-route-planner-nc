import { cn } from '@/lib/utils'
import type { Ride } from '@/lib/types'

export function isRideable(ride: Ride) {
  return ride.status === 'OPERATING'
}

export function WaitBadge({ ride, className }: { ride: Ride; className?: string }) {
  const base =
    'inline-flex min-w-16 flex-col items-center justify-center rounded-lg px-2 py-1 leading-none tabular-nums'

  if (!isRideable(ride)) {
    const label = ride.status === 'DOWN' ? 'Down' : ride.status === 'REFURBISHMENT' ? 'Refurb' : 'Closed'
    return (
      <span className={cn(base, 'bg-muted text-muted-foreground', className)}>
        <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      </span>
    )
  }

  if (ride.waitMinutes === null) {
    return (
      <span className={cn(base, 'bg-muted text-muted-foreground', className)}>
        <span className="text-lg font-semibold">--</span>
        <span className="text-[11px]">no data</span>
      </span>
    )
  }

  const tone =
    ride.waitMinutes <= 20
      ? 'bg-wait-low/15 text-foreground ring-1 ring-wait-low/50'
      : ride.waitMinutes <= 45
        ? 'bg-wait-mid/25 text-foreground ring-1 ring-wait-mid/60'
        : 'bg-wait-high/15 text-foreground ring-1 ring-wait-high/50'

  return (
    <span className={cn(base, tone, className)}>
      <span className="text-lg font-semibold">{ride.waitMinutes}</span>
      <span className="text-[11px]">min</span>
    </span>
  )
}
