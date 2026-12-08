'use client'

import { useMemo, useState } from 'react'
import { Check, Clock, MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { BestTimeContent } from '@/components/best-time-chart'
import type { Ride } from '@/lib/types'
import { RIDE_TYPE_LABEL, type RideType } from '@/lib/ride-type'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { WaitBadge, isRideable } from '@/components/wait-badge'

type SortKey = 'wait-asc' | 'wait-desc' | 'name' | 'type'

const ROW_COLUMNS = 'grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[auto_minmax(0,1fr)_10rem_auto]'

export function RideList({
  leading,
  parkId,
  timezone,
  rides,
  selected,
  ridden,
  onToggle,
  onSelectAllOpen,
  onClear,
  onShowOnMap,
}: {
  /** Shown at the start of the header row on phones, where space is tight. */
  leading?: React.ReactNode
  parkId: string
  timezone: string
  rides: Ride[]
  selected: string[]
  ridden: string[]
  onToggle: (id: string) => void
  onSelectAllOpen: () => void
  onClear: () => void
  onShowOnMap: (id: string) => void
}) {
  const [sort, setSort] = useState<SortKey>('wait-desc')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<RideType | 'all'>('all')
  const [chartRideId, setChartRideId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const typesPresent = useMemo(() => {
    const set = new Set(rides.map((r) => r.type))
    return (Object.keys(RIDE_TYPE_LABEL) as RideType[]).filter((t) => set.has(t))
  }, [rides])

  // A park switch can leave a stale filter that has no rides; fall back to all.
  const activeType = typeFilter !== 'all' && typesPresent.includes(typeFilter) ? typeFilter : 'all'

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = rides.filter(
      (r) => (!q || r.name.toLowerCase().includes(q)) && (activeType === 'all' || r.type === activeType),
    )
    return filtered.sort((a, b) => {
      const aOpen = isRideable(a)
      const bOpen = isRideable(b)
      if (aOpen !== bOpen) return aOpen ? -1 : 1
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'type') {
        return RIDE_TYPE_LABEL[a.type].localeCompare(RIDE_TYPE_LABEL[b.type]) || a.name.localeCompare(b.name)
      }
      const aw = a.waitMinutes ?? -1
      const bw = b.waitMinutes ?? -1
      return sort === 'wait-asc' ? aw - bw : bw - aw
    })
  }, [rides, sort, query, activeType])

  return (
    <section aria-labelledby="rides-heading" className="flex flex-col gap-2 sm:gap-3">
      <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:items-end">
        {leading}
        <h2 id="rides-heading" className="sr-only font-display text-xl font-semibold sm:not-sr-only">
          Pick your rides
        </h2>
        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="max-sm:min-h-10 max-sm:px-3"
            onClick={onSelectAllOpen}
          >
            Select all<span className="hidden sm:inline">&nbsp;open</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="max-sm:min-h-10 max-sm:px-3"
            onClick={onClear}
            disabled={selected.length === 0}
          >
            Clear
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex flex-1 gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search rides</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rides"
              className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
          </label>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-controls="ride-filters"
            aria-label="Type and sort options"
            className={cn(
              'relative flex size-10 shrink-0 items-center justify-center rounded-lg border bg-card sm:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              filtersOpen ? 'border-primary text-foreground' : 'border-input text-muted-foreground',
            )}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {(activeType !== 'all' || sort !== 'wait-desc') && (
              <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" />
            )}
          </button>
        </div>
        <div id="ride-filters" className={cn('gap-2', filtersOpen ? 'flex' : 'hidden', 'sm:flex')}>
          <label className="flex-1 sm:flex-none">
            <span className="sr-only">Filter by ride type</span>
            <select
              value={activeType}
              onChange={(e) => setTypeFilter(e.target.value as RideType | 'all')}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <option value="all">All types</option>
              {typesPresent.map((t) => (
                <option key={t} value={t}>
                  {RIDE_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex-1 sm:flex-none">
            <span className="sr-only">Sort rides</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <option value="wait-desc">Longest wait</option>
              <option value="wait-asc">Shortest wait</option>
              <option value="type">By type</option>
              <option value="name">A to Z</option>
            </select>
          </label>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No rides match those filters.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div
            aria-hidden="true"
            className={cn(
              'hidden gap-3 px-3 pr-26 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:grid',
              ROW_COLUMNS,
            )}
          >
            <span className="w-6" />
            <span>Ride</span>
            <span>Type</span>
            <span className="min-w-16 text-center">Wait</span>
          </div>
          <ul className="flex flex-col gap-1.5 sm:gap-2">
            {visible.map((ride) => {
              const isSelected = selected.includes(ride.id)
              const isDone = ridden.includes(ride.id)
              const open = isRideable(ride)
              return (
                <li key={ride.id} className="flex flex-col gap-2">
                  <div className="flex items-stretch gap-1.5 sm:gap-2">
                    <label
                      className={cn(
                        'grid min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card p-2 transition-colors sm:gap-3 sm:p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                        ROW_COLUMNS,
                        open ? 'cursor-pointer hover:border-primary/50' : 'cursor-not-allowed opacity-60',
                        isSelected && open ? 'border-primary bg-secondary' : 'border-border',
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
                          'flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors sm:size-6',
                          isSelected && open
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-background text-transparent',
                        )}
                      >
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-sm font-medium leading-tight sm:line-clamp-1">{ride.name}</span>
                        <span className="block truncate text-xs text-muted-foreground sm:hidden">
                          {RIDE_TYPE_LABEL[ride.type]}
                          {isDone && ' · Ridden already'}
                        </span>
                        {isDone && (
                          <span className="hidden text-xs font-medium text-muted-foreground sm:block">
                            Ridden already
                          </span>
                        )}
                      </span>
                      <span className="hidden sm:block">
                        <span className="inline-block rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground">
                          {RIDE_TYPE_LABEL[ride.type]}
                        </span>
                      </span>
                      <WaitBadge ride={ride} />
                    </label>
                    <button
                      type="button"
                      onClick={() => onShowOnMap(ride.id)}
                      aria-label={`Show ${ride.name} on the map`}
                      title="Show on map"
                      className="flex w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors sm:w-11 hover:border-primary/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <MapPin className="size-4 sm:size-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartRideId((current) => (current === ride.id ? null : ride.id))}
                      aria-expanded={chartRideId === ride.id}
                      aria-label={`Best time to ride ${ride.name}`}
                      title="Best time to ride"
                      className={cn(
                        'flex w-9 shrink-0 items-center justify-center rounded-xl border bg-card transition-colors sm:w-11 hover:border-primary/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        chartRideId === ride.id
                          ? 'border-primary text-foreground'
                          : 'border-border text-muted-foreground',
                      )}
                    >
                      <Clock className="size-4 sm:size-5" aria-hidden="true" />
                    </button>
                  </div>
                  {chartRideId === ride.id && (
                    <div className="rounded-xl border border-border bg-card p-3">
                      <BestTimeContent ride={ride} parkId={parkId} timezone={timezone} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
