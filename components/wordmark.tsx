import { cn } from '@/lib/utils'

/** "Queue" is the quiet half; "Zip" carries the weight. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-display font-bold tracking-tight', className)}>
      <span className="font-medium text-muted-foreground">Queue</span>
      <span className="text-primary">Zip</span>
    </span>
  )
}
