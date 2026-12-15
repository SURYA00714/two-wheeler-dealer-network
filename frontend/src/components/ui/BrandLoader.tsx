import { BrandLogo } from '@/components/ui/BrandLogo'

/**
 * Initial branded application splash / loading screen using the official handshake logo.
 * Non-interactive, respects prefers-reduced-motion, and never displays fake percentages.
 */
export function BrandLoader({
  label = 'Initializing dealer workspace...',
  fullScreen = false,
}: {
  label?: string
  fullScreen?: boolean
}) {
  const wrapperClass = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm pointer-events-none select-none'
    : 'flex flex-col items-center justify-center py-14 pointer-events-none select-none'

  return (
    <div className={wrapperClass} role="status" aria-live="polite" aria-label={label}>
      <div className="flex flex-col items-center rounded-xl border bg-card px-10 py-8 text-card-foreground shadow-sm">
        <BrandLogo variant="splash" />
        <h2 className="mt-4 text-base font-semibold tracking-tight text-foreground">DealerOS</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Two-Wheeler Dealer Network</p>

        {/* Minimal indeterminate progress bar (no fake percentages) */}
        <div className="mt-5 h-1 w-40 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
        </div>
        <p className="mt-2.5 text-[11px] text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}
