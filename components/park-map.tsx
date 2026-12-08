'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, ZoomControl, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { EyeOff, Maximize2, X } from 'lucide-react'
import type { Ride } from '@/lib/types'
import type { Point } from '@/lib/route'
import { RIDE_TYPE_LABEL } from '@/lib/ride-type'
import { cn } from '@/lib/utils'
import { BestTimeChart } from '@/components/best-time-chart'
import { WaitBadge, isRideable } from '@/components/wait-badge'

type Props = {
  parkId: string
  timezone: string
  rides: Ride[]
  selected: string[]
  /** ride ids in the order the optimized route visits them */
  routeIds: string[]
  start: Point
  focusId: string | null
  onToggle: (id: string) => void
  fullscreen: boolean
  onToggleFullscreen: () => void
  hideClosed: boolean
  onToggleHideClosed: () => void
}

function waitTone(ride: Ride) {
  if (!isRideable(ride)) return 'border-border bg-muted text-muted-foreground'
  const w = ride.waitMinutes
  if (w === null) return 'border-input bg-card text-muted-foreground'
  if (w <= 20) return 'border-wait-low bg-card text-foreground'
  if (w <= 45) return 'border-wait-mid bg-card text-foreground'
  return 'border-wait-high bg-card text-foreground'
}

// Ride names come from a third-party API and are interpolated into marker HTML, so escape them.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// A marker whose icon object changes gets its DOM element rebuilt, which drops keyboard focus.
// Reusing the same icon object for an unchanged marker keeps focus where the user put it.
const iconCache = new Map<string, L.DivIcon>()

function rideIcon(ride: Ride, selected: boolean, order: number | null) {
  const open = isRideable(ride)
  const label = !open ? '×' : ride.waitMinutes === null ? '–' : String(ride.waitMinutes)
  const spoken = escapeHtml(
    `${ride.name}, ${RIDE_TYPE_LABEL[ride.type]}, ${
      open ? (ride.waitMinutes === null ? 'wait not reported' : `${ride.waitMinutes} minute wait`) : 'closed'
    }${selected && order !== null ? `, stop ${order} on your route` : selected ? ', added to your route' : ''}`,
  )
  const tone = selected && open ? 'border-accent bg-primary text-primary-foreground' : waitTone(ride)
  const badge =
    order !== null
      ? `<span aria-hidden="true" class="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground shadow">${order}</span>`
      : ''
  const html = `<div role="img" aria-label="${spoken}" class="relative flex size-10 items-center justify-center rounded-full border-[3px] text-sm font-semibold tabular-nums shadow-md ${tone}">${label}${badge}</div>`

  const cached = iconCache.get(html)
  if (cached) return cached
  if (iconCache.size > 500) iconCache.clear()
  const icon = L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 20], html })
  iconCache.set(html, icon)
  return icon
}

// The highlight for the open ride is its own non-interactive marker, so opening a ride never
// changes the focused marker's own icon.
const activeRingIcon = L.divIcon({
  className: '',
  iconSize: [52, 52],
  iconAnchor: [26, 26],
  html: '<div class="size-[52px] rounded-full ring-4 ring-accent"></div>',
})

const startIcon = L.divIcon({
  className: '',
  iconSize: [44, 24],
  iconAnchor: [22, 12],
  html: '<div class="flex h-6 items-center justify-center rounded-full bg-accent px-2 text-xs font-bold uppercase tracking-wide text-accent-foreground shadow-md">Start</div>',
})

function MapClickAway({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick })
  return null
}

function RideSheet({
  ride,
  selected,
  onToggle,
  onClose,
  sheetRef,
  parkId,
  timezone,
}: {
  parkId: string
  timezone: string
  ride: Ride
  selected: boolean
  onToggle: () => void
  onClose: () => void
  sheetRef: React.RefObject<HTMLDivElement | null>
}) {
  const open = isRideable(ride)
  const status = open
    ? ride.waitMinutes === null
      ? 'Wait not reported'
      : `${ride.waitMinutes} min wait`
    : ride.status === 'DOWN'
      ? 'Temporarily down'
      : ride.status === 'REFURBISHMENT'
        ? 'Closed for refurbishment'
        : 'Closed'

  return (
    <div
      ref={sheetRef}
      tabIndex={-1}
      role="region"
      aria-label={`${ride.name} details`}
      className="absolute inset-x-0 bottom-0 z-[1100] max-h-[80%] overflow-y-auto sm:max-h-[calc(100%-2rem)] rounded-t-2xl border border-border bg-card p-4 shadow-xl outline-none sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-80 sm:rounded-2xl"
      style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-tight text-balance">{ride.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {RIDE_TYPE_LABEL[ride.type]} · {status}
          </p>
        </div>
        <WaitBadge ride={ride} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ride details"
          className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!open}
          onClick={onToggle}
          className="min-h-11 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {selected ? 'Remove from route' : 'Add to route'}
        </button>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${ride.lat},${ride.lng}&travelmode=walking`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Directions
        </a>
      </div>
      <BestTimeChart ride={ride} parkId={parkId} timezone={timezone} />
    </div>
  )
}

export default function ParkMap({
  parkId,
  timezone,
  rides,
  selected,
  routeIds,
  start,
  focusId,
  onToggle,
  fullscreen,
  onToggleFullscreen,
  hideClosed,
  onToggleHideClosed,
}: Props) {
  const [map, setMap] = useState<L.Map | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const markerRefs = useRef(new Map<string, L.Marker>())
  // Move focus into the sheet only for keyboard and assistive-tech activations, and hand it back
  // to the marker on close, so keyboard users never lose their place on the map.
  const focusSheetOnOpen = useRef(false)
  const returnFocusToMarker = useRef(false)

  const openRide = (id: string, viaKeyboard: boolean) => {
    focusSheetOnOpen.current = viaKeyboard
    returnFocusToMarker.current = viaKeyboard
    setActiveId(id)
  }

  const closeRide = (restoreFocus: boolean) => {
    if (restoreFocus && returnFocusToMarker.current && activeId) {
      markerRefs.current.get(activeId)?.getElement()?.focus()
    }
    returnFocusToMarker.current = false
    setActiveId(null)
  }

  useEffect(() => {
    if (activeId && focusSheetOnOpen.current) {
      focusSheetOnOpen.current = false
      sheetRef.current?.focus()
    }
  }, [activeId])

  // On phones a one-finger drag would trap page scrolling, so panning is reserved for full screen.
  const coarsePointer = useMemo(() => window.matchMedia('(pointer: coarse)').matches, [])

  // If a park has no running rides, hiding closed ones would leave an empty map.
  const anyOpen = rides.some(isRideable)
  const hiding = hideClosed && anyOpen
  const shown = rides.filter(
    (r) => !hiding || isRideable(r) || selected.includes(r.id) || r.id === activeId || r.id === focusId,
  )

  const bounds = useMemo(() => {
    const base = shown.length ? shown : rides
    const points: [number, number][] = base.map((r) => [r.lat, r.lng])
    points.push([start.lat, start.lng])
    return L.latLngBounds(points).pad(0.1)
    // Fit once per mount (the map is re-keyed per park), not on every wait-time refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lastFullscreen = useRef(fullscreen)
  useEffect(() => {
    if (!map) return
    if (fullscreen || !coarsePointer) map.dragging.enable()
    else map.dragging.disable()
    const changed = lastFullscreen.current !== fullscreen
    lastFullscreen.current = fullscreen
    const timer = window.setTimeout(() => {
      map.invalidateSize()
      // The container just changed size, so fit the park to the new frame.
      if (changed) map.fitBounds(bounds)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [map, fullscreen, coarsePointer, bounds])

  useEffect(() => {
    if (!map || !focusId) return
    const ride = rides.find((r) => r.id === focusId)
    if (!ride) return
    // Asked for from the ride list, so a keyboard user should land on the details.
    focusSheetOnOpen.current = true
    returnFocusToMarker.current = false
    setActiveId(focusId)
    map.flyTo([ride.lat, ride.lng], 18, { duration: 0.8 })
    // Re-run only when the requested ride changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focusId])

  // Escape peels back one layer: the ride details first, then full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (activeId) closeRide(true)
      else if (fullscreen) onToggleFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Full screen is a modal dialog, so Tab must stay inside it.
  const trapTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!fullscreen || e.key !== 'Tab' || !rootRef.current) return
    const focusable = [
      ...rootRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ].filter((el) => el.offsetParent !== null)
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const current = document.activeElement
    if (e.shiftKey && current === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && current === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const byId = useMemo(() => new Map(rides.map((r) => [r.id, r])), [rides])
  const activeRide = activeId ? byId.get(activeId) : undefined
  const path: [number, number][] = [
    [start.lat, start.lng],
    ...routeIds.flatMap((id) => {
      const r = byId.get(id)
      return r ? [[r.lat, r.lng] as [number, number]] : []
    }),
  ]

  return (
    <div
      ref={rootRef}
      onKeyDown={trapTab}
      role={fullscreen ? 'dialog' : undefined}
      aria-modal={fullscreen ? true : undefined}
      aria-label={fullscreen ? 'Park map' : undefined}
      className="relative isolate h-full w-full"
    >
      <MapContainer
        ref={setMap}
        bounds={bounds}
        maxZoom={19}
        zoomSnap={0.5}
        scrollWheelZoom
        zoomControl={false}
        className="h-full w-full"
        aria-label="Map of rides in the park"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        {!coarsePointer && <ZoomControl position="topleft" />}
        <MapClickAway onClick={() => closeRide(false)} />

        {path.length > 1 && (
          <Polyline
            positions={path}
            pathOptions={{ className: 'stroke-primary', weight: 4, opacity: 0.7, dashArray: '8 8' }}
          />
        )}

        <Marker position={[start.lat, start.lng]} icon={startIcon} interactive={false} />

        {activeRide && (
          <Marker
            position={[activeRide.lat, activeRide.lng]}
            icon={activeRingIcon}
            interactive={false}
            zIndexOffset={900}
          />
        )}

        {shown.map((ride) => {
          const isSelected = selected.includes(ride.id)
          const orderIdx = routeIds.indexOf(ride.id)
          const active = activeId === ride.id
          return (
            <Marker
              key={ride.id}
              position={[ride.lat, ride.lng]}
              icon={rideIcon(ride, isSelected, orderIdx >= 0 ? orderIdx + 1 : null)}
              zIndexOffset={active ? 1000 : orderIdx >= 0 ? 500 : isSelected ? 300 : 0}
              ref={(m) => {
                if (m) markerRefs.current.set(ride.id, m)
                else markerRefs.current.delete(ride.id)
              }}
              eventHandlers={{
                click: (e) => {
                  // A click with no pointer behind it (a screen reader activating the button).
                  const original = e.originalEvent as MouseEvent | undefined
                  openRide(ride.id, original?.detail === 0)
                },
                // Leaflet markers do not respond to the keyboard on their own, so a focused marker
                // gets the same Enter and Space behavior as a native button.
                keydown: (e) => {
                  const original = e.originalEvent as KeyboardEvent
                  if (original.key !== 'Enter' && original.key !== ' ') return
                  original.preventDefault()
                  openRide(ride.id, true)
                },
              }}
              keyboard
            />
          )
        })}
      </MapContainer>

      <div
        className={cn(
          'absolute right-3 z-[1000] flex flex-col items-end gap-2',
          fullscreen ? 'top-[max(0.75rem,env(safe-area-inset-top))]' : 'top-3',
        )}
      >
        {anyOpen && (
          <button
            type="button"
            onClick={onToggleHideClosed}
            aria-pressed={hideClosed}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              hideClosed
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground',
            )}
          >
            <EyeOff className="size-4" aria-hidden="true" />
            Hide closed
          </button>
        )}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            !fullscreen && 'lg:hidden',
          )}
        >
          {fullscreen ? (
            <>
              <X className="size-4" aria-hidden="true" />
              Close map
            </>
          ) : (
            <>
              <Maximize2 className="size-4" aria-hidden="true" />
              Full screen
            </>
          )}
        </button>
      </div>

      {activeRide && (
        <RideSheet
          ride={activeRide}
          selected={selected.includes(activeRide.id)}
          onToggle={() => onToggle(activeRide.id)}
          onClose={() => closeRide(true)}
          sheetRef={sheetRef}
          parkId={parkId}
          timezone={timezone}
        />
      )}
    </div>
  )
}
