import type { EventName } from '@/lib/events'

const SESSION_KEY = 'qc-session'

// A random per-tab id with no link to the person. Cleared when the tab closes.
function getSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return null
  }
}

export function track(name: EventName, parkId?: string | null, props?: Record<string, number>) {
  // Development and preview traffic would pollute the real numbers.
  if (process.env.NODE_ENV !== 'production') return
  const sessionId = getSessionId()
  if (!sessionId) return
  fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, sessionId, parkId: parkId ?? null, props }),
    keepalive: true,
  }).catch(() => {})
}
