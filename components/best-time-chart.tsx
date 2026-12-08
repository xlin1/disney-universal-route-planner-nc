'use client'

import { useId, useMemo, useState } from 'react'
import useSWR from 'swr'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChevronDown } from 'lucide-react'
import {
  buildChartRows,
  forecastByHour,
  hourLong,
  pickBestTime,
  upcomingForecastHours,
  type RideHistory,
} from '@/lib/best-time'
import type { Ride } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'

const chartConfig = {
  typical: { label: 'Typical wait', color: 'var(--primary)' },
  forecast: { label: 'Park forecast', color: 'var(--chart-2)' },
} satisfies ChartConfig

async function fetchHistory(url: string): Promise<RideHistory> {
  const res = await fetch(url)
  if (!res.ok) throw new Error('History unavailable')
  return res.json()
}

export function BestTimeChart({
  ride,
  parkId,
  timezone,
}: {
  ride: Ride
  parkId: string
  timezone: string
}) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  // Only fetch once someone asks to see the chart.
  const { data: history, error, isLoading } = useSWR<RideHistory>(
    open ? `/api/history/${parkId}/${ride.id}` : null,
    fetchHistory,
  )

  const rows = useMemo(
    () => buildChartRows(history, forecastByHour(ride.forecast, timezone)),
    [history, ride.forecast, timezone],
  )
  const hasHistory = rows.some((r) => r.typical !== null)
  const hasForecast = rows.some((r) => r.forecast !== null)
  const best = useMemo(
    () => pickBestTime(rows, upcomingForecastHours(ride.forecast, timezone, Date.now())),
    [rows, ride.forecast, timezone],
  )

  const summary = best
    ? best.source === 'history'
      ? `Waits are usually shortest around ${hourLong(best.hour)}, about ${best.wait} min. Based on ${history?.totalSamples} readings over ${history?.days} ${history?.days === 1 ? 'day' : 'days'}.`
      : `For the rest of today, the park's forecast has the shortest wait around ${hourLong(best.hour)}, about ${best.wait} min. Our own history for this ride is still building.`
    : hasForecast
      ? 'The park forecast has no later hours today. Our own history for this ride is still building.'
      : 'No forecast or history for this ride yet. History builds up while the app runs.'

  return (
    <div className="mt-3 border-t border-border pt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between rounded-lg text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Best time to ride
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      <div id={panelId} hidden={!open} className="flex flex-col gap-2 pb-1">
        {open && isLoading && <p className="text-sm text-muted-foreground">Loading wait history</p>}
        {open && !isLoading && (
          <>
            <p role="status" className="text-sm text-pretty">
              {summary}
            </p>
            {error && (
              <p className="text-xs text-muted-foreground">Saved history could not be loaded, so only the forecast is shown.</p>
            )}
            {rows.length > 0 && (
              <>
                <ChartContainer
                  config={chartConfig}
                  className="aspect-auto h-44 w-full"
                  role="img"
                  aria-label={`Wait times by hour of day for ${ride.name}. ${summary}`}
                >
                  <LineChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis tickLine={false} axisLine={false} width={32} unit="m" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    {hasHistory && (
                      <Line dataKey="typical" type="monotone" stroke="var(--color-typical)" strokeWidth={2.5} dot connectNulls />
                    )}
                    {hasForecast && (
                      <Line
                        dataKey="forecast"
                        type="monotone"
                        stroke="var(--color-forecast)"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={false}
                        connectNulls
                      />
                    )}
                  </LineChart>
                </ChartContainer>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {hasHistory && (
                    <li className="flex items-center gap-2">
                      <span aria-hidden="true" className="h-0.5 w-4 bg-primary" />
                      Typical wait from saved readings
                    </li>
                  )}
                  {hasForecast && (
                    <li className="flex items-center gap-2">
                      <span aria-hidden="true" className="h-0.5 w-4 border-t-2 border-dashed border-wait-mid" />
                      Park forecast for today
                    </li>
                  )}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
