'use client'

import { ListChecks, Route } from 'lucide-react'
import { cn } from '@/lib/utils'

type View = 'rides' | 'route'

export function MobileNav({
  view,
  onChange,
  selectedCount,
  stopCount,
  finishLabel,
}: {
  view: View
  onChange: (view: View) => void
  selectedCount: number
  stopCount: number
  /** e.g. "11:22 PM", or null when there is no route yet */
  finishLabel: string | null
}) {
  const items = [
    {
      key: 'rides' as const,
      label: 'Rides',
      detail: selectedCount > 0 ? `${selectedCount} checked` : 'Pick rides',
      Icon: ListChecks,
    },
    {
      key: 'route' as const,
      label: 'My route',
      detail: stopCount > 0 && finishLabel ? `${stopCount} · done ${finishLabel}` : 'Nothing yet',
      Icon: Route,
    },
  ]

  return (
    <nav
      aria-label="Rides and route"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-1 p-1.5">
        {items.map(({ key, label, detail, Icon }) => {
          const active = view === key
          return (
            <button
              key={key}
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => onChange(key)}
              className={cn(
                'flex min-h-12 flex-col items-center justify-center rounded-xl px-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                active ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground',
              )}
            >
              <span className="inline-flex items-center gap-2">
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </span>
              <span className="text-[11px] font-normal leading-tight tabular-nums">{detail}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
