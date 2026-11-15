'use client'

import { PARKS } from '@/lib/parks'
import { cn } from '@/lib/utils'

export function ParkSwitcher({
  value,
  onChange,
}: {
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose a park"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {PARKS.map((park) => {
        const active = park.id === value
        return (
          <button
            key={park.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(park.id)}
            className={cn(
              'min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors sm:min-h-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:border-primary/50',
            )}
          >
            <span
              className={cn(
                'mr-2 text-xs font-semibold uppercase tracking-wider',
                active ? 'text-accent' : 'text-muted-foreground',
              )}
            >
              {park.resort === 'Universal' ? 'Uni' : 'Dis'}
            </span>
            {park.shortName}
          </button>
        )
      })}
    </div>
  )
}
