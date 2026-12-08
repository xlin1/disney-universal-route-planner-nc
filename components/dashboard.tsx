'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import { RefreshCw } from 'lucide-react'
import { PARKS } from '@/lib/parks'
import type { ParkData } from '@/lib/types'
import { optimizeRoute, simulate } from '@/lib/route'
import { formatClock } from '@/lib/format'
import { formatOpening } from '@/lib/hours'
import { track } from '@/lib/track'
import { cn } from '@/lib/utils'
import { LayoutToggle } from '@/components/layout-toggle'
import { MobileNav } from '@/components/mobile-nav'
import { Wordmark } from '@/components/wordmark'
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
  const [mapFull, setMapFull] = useState(false)
  const [hideClosed, setHideClosed] = useState(true)
  // Selection order is kept so we can show how much the optimized route saves.
  const [selection, setSelection] = useState<PerPark>({})
  const [riddenMap, setRiddenMap] = useState<PerPark>({})

  const { data, error, isLoading, isValidating, mutate } = useSWR<ParkData>(
    `/api/parks/${parkId}`,
    fetcher,
    { refreshInterval: 60_000, keepPreviousData: false },
  )

  useEffect(() => {
    if (!mapFull) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mapFull])

  const selected = selection[parkId] ?? []
  const ridden = riddenMap[parkId] ?? []

  const update = (setter: typeof setSelection, fn: (current: string[]) => string[]) =>
    setter((prev) => ({ ...prev, [parkId]: fn(prev[parkId] ?? []) }))

  const toggle = (id: string) =>
    update(setSelection, (cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const markRidden = (id: string) => {
    track('ride_ridden', parkId)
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
    // The API response can be a few minutes old, so plan from the real current time.
    const nowMs = Date.now()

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

  useEffect(() => {
    track('session_start')
  }, [])

  useEffect(() => {
    if (layout === 'map') track('map_opened', parkId)
  }, [layout, parkId])

  // Count a route once per distinct set of checked rides, after the user stops tapping,
  // not on every one-minute wait refresh.
  const latestRoute = useRef<Record<string, number> | null>(null)
  latestRoute.current =
    computed?.plan && computed.checkedOrderTotal !== null
      ? {
          stops: computed.plan.stops.length,
          totalMin: Math.round(computed.plan.totalMin),
          minutesSaved: Math.round(computed.checkedOrderTotal - computed.plan.totalMin),
        }
      : null
  const routeSignature = computed?.plan ? `${parkId}:${[...selected].sort().join(',')}` : null
  const sentSignature = useRef<string | null>(null)
  useEffect(() => {
    if (!routeSignature) return
    const timer = window.setTimeout(() => {
      if (sentSignature.current === routeSignature || !latestRoute.current) return
      sentSignature.current = routeSignature
      track('route_generated', parkId, latestRoute.current)
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [routeSignature, parkId])

  const renderUpdated = (className: string) => (
    <button
      type="button"
      onClick={() => mutate()}
      className={cn(
        '-my-2 inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
        className,
      )}
    >
      <RefreshCw className={cn('size-3.5', isValidating && 'animate-spin')} aria-hidden="true" />
      {data ? (
        <>
          <span className="hidden sm:inline">Updated </span>
          {formatClock(new Date(data.updatedAt).getTime(), data.timezone)}
        </>
      ) : (
        'Updating'
      )}
    </button>
  )

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 pb-20 pt-3 sm:gap-6 sm:pt-10 lg:pb-10">
      <header className="flex flex-col gap-3 sm:gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl leading-none sm:text-3xl">
              <Wordmark />
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold sm:px-2.5 sm:text-xs">
              <span aria-hidden="true" className="size-2 rounded-full bg-wait-low motion-safe:animate-pulse" />
              Live waits
            </span>
          </div>
          {renderUpdated('max-sm:hidden')}
        </div>

        <ParkSwitcher
          className="sm:order-last"
          value={parkId}
          onChange={(id) => {
            if (id !== parkId) track('park_selected', id)
            setParkId(id)
            setView('rides')
            setFocusId(null)
          }}
        />

        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-semibold text-balance sm:text-4xl">{park.name}</h2>
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground sm:gap-x-6 sm:text-sm"
            aria-live="polite"
          >
            {computed && data && (
              <>
                <span>
                  <b className="font-semibold tabular-nums text-foreground">{computed.openCount}</b>
                  <span className="sm:hidden"> running</span>
                  <span className="hidden sm:inline"> rides running</span>
                </span>
                <span>
                  {data.closesAt !== null ? (
                    <>
                      Closes{' '}
                      <b className="font-semibold tabular-nums text-foreground">
                        {formatClock(data.closesAt, data.timezone)}
                      </b>
                    </>
                  ) : data.opensAt !== null ? (
                    <>
                      Closed, opens{' '}
                      <b className="font-semibold tabular-nums text-foreground">
                        {formatOpening(data.opensAt, new Date(data.updatedAt).getTime(), data.timezone)}
                      </b>
                    </>
                  ) : (
                    'Hours unavailable'
                  )}
                </span>
                {computed.avgWait !== null && (
                  <span>
                    Avg<span className="hidden sm:inline"> wait</span>{' '}
                    <b className="font-semibold tabular-nums text-foreground">{computed.avgWait} min</b>
                  </span>
                )}
              </>
            )}
            {renderUpdated('ml-auto sm:hidden')}
          </div>
        </div>
      </header>

      {computed && computed.openCount === 0 && (
        <p role="status" className="rounded-xl border border-accent bg-accent/30 p-2.5 text-xs text-pretty sm:p-3 sm:text-sm">
          No rides are running at {park.name} right now
          {data?.opensAt ? `, and it opens ${formatOpening(data.opensAt, Date.now(), data.timezone)}` : ''}. Live
          waits and routes appear here as soon as the park opens.
        </p>
      )}

      {error && !data ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
          <p className="font-display text-lg font-semibold">Could not load wait times</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The live data feed did not respond. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => mutate()}
            className="mt-3 min-h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground"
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
            <LayoutToggle value={layout} onChange={setLayout} className="hidden sm:grid" />

            {layout === 'list' ? (
              <RideList
                leading={<LayoutToggle value={layout} onChange={setLayout} className="sm:hidden" />}
                parkId={parkId}
                timezone={data.timezone}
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
              <section aria-labelledby="map-heading" className="flex flex-col gap-2 sm:gap-3">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:items-baseline">
                  <LayoutToggle value={layout} onChange={setLayout} className="sm:hidden" />
                  <h2 id="map-heading" className="sr-only font-display text-xl font-semibold sm:not-sr-only">
                    Park map
                  </h2>
                  <p className="text-xs text-muted-foreground max-sm:flex-1 max-sm:text-right max-sm:leading-tight">
                    Bubbles show the current wait. Tap one for details.
                  </p>
                </div>
                <div
                  className={cn(
                    mapFull
                      ? 'fixed inset-0 z-50 bg-background'
                      : 'h-[calc(100dvh-14rem)] max-h-[36rem] min-h-72 overflow-hidden rounded-2xl border border-border sm:h-[60dvh] sm:min-h-80 lg:h-[36rem]',
                  )}
                >
                  <ParkMap
                    key={parkId}
                    parkId={parkId}
                    timezone={data.timezone}
                    rides={data.rides}
                    selected={selected}
                    routeIds={computed.plan?.stops.map((s) => s.ride.id) ?? []}
                    start={computed.start}
                    focusId={focusId}
                    onToggle={toggle}
                    fullscreen={mapFull}
                    onToggleFullscreen={() => setMapFull((v) => !v)}
                    hideClosed={hideClosed}
                    onToggleHideClosed={() => setHideClosed((v) => !v)}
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
              closesAt={data.closesAt}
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

      <MobileNav
        view={view}
        onChange={setView}
        selectedCount={selected.length}
        stopCount={planCount}
        finishLabel={
          data && computed?.plan
            ? formatClock(computed.nowMs + computed.plan.totalMin * 60_000, data.timezone)
            : null
        }
      />
    </div>
  )
}
