'use client'

import { PARKS } from '@/lib/parks'
import { cn } from '@/lib/utils'

export function ParkSwitcher({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (id: string) => void
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose a park"
      className={cn('grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2', className)}
    >
      {PARKS.map((park) => {
        const active = park.id === value
        return (
          <button
            key={park.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${park.name}, ${park.resort}`}
            onClick={() => onChange(park.id)}
            className={cn(
              'flex min-h-10 items-center justify-center rounded-full border px-2 text-xs font-medium leading-tight transition-colors sm:px-4 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:border-primary/50',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mr-2 hidden text-xs font-semibold uppercase tracking-wider sm:inline',
                active ? 'text-accent' : 'text-muted-foreground',
              )}
            >
              {park.resort === 'Universal' ? 'Uni' : 'Dis'}
            </span>
            <span aria-hidden="true">{park.shortName}</span>
          </button>
        )
      })}
    </div>
  )
}
