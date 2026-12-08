'use client'

import { List, Map as MapIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Layout = 'list' | 'map'

const OPTIONS = [
  ['list', 'List', List],
  ['map', 'Map', MapIcon],
] as const

export function LayoutToggle({
  value,
  onChange,
  className,
}: {
  value: Layout
  onChange: (layout: Layout) => void
  className?: string
}) {
  return (
    <div
      className={cn('grid grid-cols-2 gap-1 shrink-0 self-start rounded-xl border border-border bg-card p-1', className)}
      role="group"
      aria-label="Rides display"
    >
      {OPTIONS.map(([key, label, Icon]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          aria-label={`${label} view`}
          onClick={() => onChange(key)}
          className={cn(
            'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors min-[360px]:px-3 sm:px-6 focus-visible:outline-2 focus-visible:outline-ring',
            value === key ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <span aria-hidden="true" className="hidden min-[360px]:inline sm:inline">
            {label}
          </span>
        </button>
      ))}
    </div>
  )
}
