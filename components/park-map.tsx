'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { Ride } from '@/lib/types'
import type { Point } from '@/lib/route'
import { RIDE_TYPE_LABEL } from '@/lib/ride-type'
import { isRideable } from '@/components/wait-badge'

type Props = {
  rides: Ride[]
  selected: string[]
  /** ride ids in the order the optimized route visits them */
  routeIds: string[]
  start: Point
  focusId: string | null
  onToggle: (id: string) => void
}

function waitTone(ride: Ride) {
  if (!isRideable(ride)) return 'border-border bg-muted text-muted-foreground'
  const w = ride.waitMinutes
  if (w === null) return 'border-input bg-card text-muted-foreground'
  if (w <= 20) return 'border-wait-low bg-card text-foreground'
  if (w <= 45) return 'border-wait-mid bg-card text-foreground'
  return 'border-wait-high bg-card text-foreground'
}

function rideIcon(ride: Ride, selected: boolean, order: number | null, focused: boolean) {
  const open = isRideable(ride)
  const label = !open ? '×' : ride.waitMinutes === null ? '–' : String(ride.waitMinutes)
  const tone = selected && open ? 'border-accent bg-primary text-primary-foreground' : waitTone(ride)
  const ring = focused ? 'ring-4 ring-accent' : ''
  const badge =
    order !== null
      ? `<span class="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground shadow">${order}</span>`
      : ''
  return L.divIcon({
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
    html: `<div class="relative flex size-10 items-center justify-center rounded-full border-[3px] text-sm font-semibold tabular-nums shadow-md ${tone} ${ring}">${label}${badge}</div>`,
  })
}

const startIcon = L.divIcon({
  className: '',
  iconSize: [44, 24],
  iconAnchor: [22, 12],
  html: '<div class="flex h-6 items-center justify-center rounded-full bg-accent px-2 text-xs font-bold uppercase tracking-wide text-accent-foreground shadow-md">Start</div>',
})

export default function ParkMap({ rides, selected, routeIds, start, focusId, onToggle }: Props) {
  const [map, setMap] = useState<L.Map | null>(null)
  const markerRefs = useRef(new Map<string, L.Marker>())

  const bounds = useMemo(() => {
    const points: [number, number][] = rides.map((r) => [r.lat, r.lng])
    points.push([start.lat, start.lng])
    return L.latLngBounds(points).pad(0.1)
    // Only fit once per mount (the map is re-keyed per park), not on every wait-time refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!map || !focusId) return
    const ride = rides.find((r) => r.id === focusId)
    if (!ride) return
    map.flyTo([ride.lat, ride.lng], 18, { duration: 0.8 })
    const timer = window.setTimeout(() => markerRefs.current.get(focusId)?.openPopup(), 850)
    return () => window.clearTimeout(timer)
    // Re-run only when the requested ride changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focusId])

  const byId = useMemo(() => new Map(rides.map((r) => [r.id, r])), [rides])
  const path: [number, number][] = [
    [start.lat, start.lng],
    ...routeIds.flatMap((id) => {
      const r = byId.get(id)
      return r ? [[r.lat, r.lng] as [number, number]] : []
    }),
  ]

  return (
    <MapContainer
      ref={setMap}
      bounds={bounds}
      maxZoom={19}
      scrollWheelZoom
      className="h-full w-full"
      aria-label="Map of rides in the park"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />

      {path.length > 1 && (
        <Polyline positions={path} pathOptions={{ className: 'stroke-primary', weight: 4, opacity: 0.7, dashArray: '8 8' }} />
      )}

      <Marker position={[start.lat, start.lng]} icon={startIcon} interactive={false} />

      {rides.map((ride) => {
        const isSelected = selected.includes(ride.id)
        const orderIdx = routeIds.indexOf(ride.id)
        const open = isRideable(ride)
        return (
          <Marker
            key={ride.id}
            position={[ride.lat, ride.lng]}
            icon={rideIcon(ride, isSelected, orderIdx >= 0 ? orderIdx + 1 : null, focusId === ride.id)}
            zIndexOffset={orderIdx >= 0 ? 500 : isSelected ? 300 : 0}
            ref={(m) => {
              if (m) markerRefs.current.set(ride.id, m)
              else markerRefs.current.delete(ride.id)
            }}
          >
            <Popup>
              <div className="flex min-w-44 flex-col gap-2 font-sans">
                <div>
                  <p className="!m-0 text-sm font-semibold leading-tight">{ride.name}</p>
                  <p className="!mx-0 !mb-0 !mt-1 text-xs text-muted-foreground">
                    {RIDE_TYPE_LABEL[ride.type]}
                    {' · '}
                    {open
                      ? ride.waitMinutes === null
                        ? 'Wait not reported'
                        : `${ride.waitMinutes} min wait`
                      : ride.status === 'DOWN'
                        ? 'Temporarily down'
                        : 'Closed'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!open}
                    onClick={() => onToggle(ride.id)}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                  >
                    {isSelected ? 'Remove from route' : 'Add to route'}
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${ride.lat},${ride.lng}&travelmode=walking`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md border border-border px-3 py-1.5 text-xs font-medium"
                  >
                    Directions
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        )
      })}
    </MapContainer>
  )
}
