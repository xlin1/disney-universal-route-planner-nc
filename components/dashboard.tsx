'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import { List, Map as MapIcon, RefreshCw } from 'lucide-react'
import { PARKS } from '@/lib/parks'
import type { ParkData } from '@/lib/types'
import { optimizeRoute, simulate } from '@/lib/route'
import { formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ParkSwitcher } from '@/components/park-switcher'
import { RideList } from '@/components/ride-list'
import { RoutePlan } from '@/components/route-plan'
import { isRideable } from '@/components/wait-badge'

// Leaflet touches `window`, so the map only loads in the browser.
const ParkMap = dynamic(() => import('@/components/park-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" aria-label="Loading map" />,
})

const fetcher = async (url: string): Promise<ParkData> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Failed to load wait times')
  return res.json()
}

type PerPark = Record<string, string[]>

export function Dashboard() {
  const [parkId, setParkId] = useState(PARKS[0].id)
  const [view, setView] = useState<'rides' | 'route'>('rides')
  const [layout, setLayout] = useState<'list' | 'map'>('list')
  const [focusId, setFocusId] = useState<string | null>(null)
  // Selection order is kept so we can show how much the optimized route saves.
  const [selection, setSelection] = useState<PerPark>({})
  const [riddenMap, setRiddenMap] = useState<PerPark>({})

  const { data, error, isLoading, isValidating, mutate } = useSWR<ParkData>(
    `/api/parks/${parkId}`,
    fetcher,
    { refreshInterval: 60_000, keepPreviousData: false },
  )

  const selected = selection[parkId] ?? []
  const ridden = riddenMap[parkId] ?? []

  const update = (setter: typeof setSelection, fn: (current: string[]) => string[]) =>
    setter((prev) => ({ ...prev, [parkId]: fn(prev[parkId] ?? []) }))

  const toggle = (id: string) =>
    update(setSelection, (cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const markRidden = (id: string) => {
    update(setRiddenMap, (cur) => [...cur.filter((x) => x !== id), id])
    update(setSelection, (cur) => cur.filter((x) => x !== id))
  }

  const undoRidden = (id: string) => {
    update(setRiddenMap, (cur) => cur.filter((x) => x !== id))
    update(setSelection, (cur) => (cur.includes(id) ? cur : [...cur, id]))
  }

  const computed = useMemo(() => {
    if (!data) return null
    const byId = new Map(data.rides.map((r) => [r.id, r]))
    const nowMs = new Date(data.updatedAt).getTime()

    const chosen = selected.map((id) => byId.get(id)).filter((r) => !!r)
    const rideable = chosen.filter(isRideable)
    const skipped = chosen.filter((r) => !isRideable(r))

    const lastRiddenId = ridden[ridden.length - 1]
    const lastRidden = lastRiddenId ? byId.get(lastRiddenId) : undefined
    const start = lastRidden ?? data.entrance
    const startLabel = lastRidden ? `${lastRidden.name} (where you last rode)` : 'Park entrance (approximate)'

    const plan = rideable.length ? optimizeRoute(rideable, start, nowMs) : null
    const checkedOrderTotal = rideable.length ? simulate(rideable, start, nowMs).totalMin : null

    const openRides = data.rides.filter(isRideable)
    const waits = openRides.map((r) => r.waitMinutes).filter((w) => w !== null)
    const avgWait = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null

    return {
      plan,
      checkedOrderTotal,
      start,
      startLabel,
      nowMs,
      skipped,
      riddenRides: ridden.map((id) => byId.get(id)).filter((r) => !!r),
      openCount: openRides.length,
      avgWait,
    }
  }, [data, selected, ridden])

  const park = PARKS.find((p) => p.id === parkId)!
  const planCount = computed?.plan?.stops.length ?? 0

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:py-10">
      <header className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Universal and Disney, live
          </p>
          <h1 className="font-display text-4xl font-semibold text-balance sm:text-5xl">Queue Compass</h1>
          <p className="mt-2 max-w-xl text-pretty text-muted-foreground">
            Real standby waits, refreshed every minute. Check off what you want to ride and get the
            order that gets you off the last ride soonest.
          </p>
        </div>
        <ParkSwitcher
          value={parkId}
          onChange={(id) => {
            setParkId(id)
            setView('rides')
            setFocusId(null)
          }}
        />
      </header>

      <div
        className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm"
        aria-live="polite"
      >
        <span className="font-display text-base font-semibold">{park.name}</span>
        {computed && data && (
          <>
            <span className="text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{computed.openCount}</span> rides
              running
            </span>
            {computed.avgWait !== null && (
              <span className="text-muted-foreground">
                Avg wait{' '}
                <span className="font-semibold tabular-nums text-foreground">{computed.avgWait} min</span>
              </span>
            )}
          </>
        )}
        <button
          type="button"
          onClick={() => mutate()}
          className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <RefreshCw className={cn('size-3.5', isValidating && 'animate-spin')} aria-hidden="true" />
          {data ? `Updated ${formatClock(new Date(data.updatedAt).getTime(), data.timezone)}` : 'Updating'}
        </button>
      </div>

      {computed && computed.openCount === 0 && (
        <p role="status" className="rounded-xl border border-accent bg-accent/30 p-3 text-sm text-pretty">
          No rides are reporting as running at {park.name} right now, so it is probably closed. Live
          waits and routes will appear here as soon as the park opens.
        </p>
      )}

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 lg:hidden" role="tablist" aria-label="View">
        {(
          [
            ['rides', `Rides${selected.length ? ` (${selected.length})` : ''}`],
            ['route', `My route${planCount ? ` (${planCount})` : ''}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={cn(
              'rounded-lg py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
              view === key ? 'bg-card shadow-sm' : 'text-muted-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && !data ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
          <p className="font-display text-lg font-semibold">Could not load wait times</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The live data feed did not respond. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => mutate()}
            className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Retry
          </button>
        </div>
      ) : isLoading || !data || !computed ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading wait times">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className={cn(view === 'rides' ? 'flex' : 'hidden', 'flex-col gap-4 lg:flex')}>
            <div
              className="grid grid-cols-2 gap-1 self-start rounded-xl border border-border bg-card p-1"
              role="group"
              aria-label="Rides display"
            >
              {(
                [
                  ['list', 'List', List],
                  ['map', 'Map', MapIcon],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={layout === key}
                  onClick={() => setLayout(key)}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg px-5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                    layout === key
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            {layout === 'list' ? (
              <RideList
                rides={data.rides}
                selected={selected}
                ridden={ridden}
                onToggle={toggle}
                onSelectAllOpen={() =>
                  update(setSelection, () =>
                    data.rides.filter((r) => isRideable(r) && !ridden.includes(r.id)).map((r) => r.id),
                  )
                }
                onClear={() => update(setSelection, () => [])}
                onShowOnMap={(id) => {
                  setFocusId(id)
                  setLayout('map')
                }}
              />
            ) : (
              <section aria-labelledby="map-heading" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h2 id="map-heading" className="font-display text-xl font-semibold">
                    Park map
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Bubbles show the current wait. Tap one to add it to your route.
                  </p>
                </div>
                <div className="isolate h-[28rem] overflow-hidden rounded-2xl border border-border lg:h-[36rem]">
                  <ParkMap
                    key={parkId}
                    rides={data.rides}
                    selected={selected}
                    routeIds={computed.plan?.stops.map((s) => s.ride.id) ?? []}
                    start={computed.start}
                    focusId={focusId}
                    onToggle={toggle}
                  />
                </div>
              </section>
            )}
          </div>
          <div className={cn(view === 'route' ? 'block' : 'hidden', 'lg:sticky lg:top-6 lg:block')}>
            <RoutePlan
              plan={computed.plan}
              checkedOrderTotal={computed.checkedOrderTotal}
              startLabel={computed.startLabel}
              nowMs={computed.nowMs}
              timezone={data.timezone}
              ridden={computed.riddenRides}
              skipped={computed.skipped}
              onRidden={markRidden}
              onUndo={undoRidden}
            />
          </div>
        </div>
      )}

      <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
        Wait data from{' '}
        <a href="https://themeparks.wiki" className="underline underline-offset-2" target="_blank" rel="noreferrer">
          ThemeParks.wiki
        </a>
        . Walking times are estimates from ride coordinates, and each ride is assumed to take about 6
        minutes. Not affiliated with Universal or Disney.
      </footer>
    </div>
  )
}
