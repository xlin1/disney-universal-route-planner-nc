'use client'

import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import type { Ride } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { WaitBadge, isRideable } from '@/components/wait-badge'

type SortKey = 'wait-asc' | 'wait-desc' | 'name'

export function RideList({
  rides,
  selected,
  ridden,
  onToggle,
  onSelectAllOpen,
  onClear,
}: {
  rides: Ride[]
  selected: string[]
  ridden: string[]
  onToggle: (id: string) => void
  onSelectAllOpen: () => void
  onClear: () => void
}) {
  const [sort, setSort] = useState<SortKey>('wait-desc')
  const [query, setQuery] = useState('')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = rides.filter((r) => !q || r.name.toLowerCase().includes(q))
    return filtered.sort((a, b) => {
      const aOpen = isRideable(a)
      const bOpen = isRideable(b)
      if (aOpen !== bOpen) return aOpen ? -1 : 1
      if (sort === 'name') return a.name.localeCompare(b.name)
      const aw = a.waitMinutes ?? -1
      const bw = b.waitMinutes ?? -1
      return sort === 'wait-asc' ? aw - bw : bw - aw
    })
  }, [rides, sort, query])

  return (
    <section aria-labelledby="rides-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="rides-heading" className="font-display text-xl font-semibold">
          Pick your rides
        </h2>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onSelectAllOpen}>
            Select all open
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={selected.length === 0}>
            Clear
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search rides</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rides"
            className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="shrink-0">Sort</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
          >
            <option value="wait-desc">Longest wait</option>
            <option value="wait-asc">Shortest wait</option>
            <option value="name">A to Z</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No rides match that search.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((ride) => {
            const isSelected = selected.includes(ride.id)
            const isDone = ridden.includes(ride.id)
            const open = isRideable(ride)
            return (
              <li key={ride.id}>
                <label
                  className={cn(
                    'flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                    open ? 'cursor-pointer hover:border-primary/50' : 'cursor-not-allowed opacity-60',
                    isSelected && open ? 'border-primary bg-primary/5' : 'border-border',
                  )}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={isSelected && open}
                    disabled={!open}
                    onChange={() => onToggle(ride.id)}
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
                      isSelected && open
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-background text-transparent',
                    )}
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{ride.name}</span>
                    {isDone && (
                      <span className="text-xs font-medium text-muted-foreground">Ridden already</span>
                    )}
                  </span>
                  <WaitBadge ride={ride} />
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
