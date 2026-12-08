import { bigserial, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const usageEvents = pgTable(
  'usage_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    sessionId: text('session_id').notNull(),
    name: text('name').notNull(),
    parkId: text('park_id'),
    props: jsonb('props').$type<Record<string, number>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('usage_events_name_created_idx').on(t.name, t.createdAt),
    index('usage_events_session_created_idx').on(t.sessionId, t.createdAt),
  ],
)

export const waitSnapshots = pgTable(
  'wait_snapshots',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    parkId: text('park_id').notNull(),
    rideId: text('ride_id').notNull(),
    rideName: text('ride_name').notNull(),
    status: text('status').notNull(),
    waitMinutes: integer('wait_minutes'),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('wait_snapshots_park_captured_idx').on(t.parkId, t.capturedAt),
    index('wait_snapshots_ride_captured_idx').on(t.rideId, t.capturedAt),
  ],
)
