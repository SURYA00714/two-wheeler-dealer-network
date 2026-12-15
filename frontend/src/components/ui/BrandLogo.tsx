import { cn } from '@/lib/utils'

type LogoVariant = 'compact' | 'sidebar' | 'auth' | 'splash'

/**
 * Official DealerOS brand emblem using the supplied two-dealer handshake silhouette.
 * Always rendered on a clean white surface with preserved aspect ratio (object-contain).
 */
export function BrandLogo({
  variant = 'sidebar',
  className,
}: {
  variant?: LogoVariant
  className?: string
}) {
  const frameClasses: Record<LogoVariant, string> = {
    compact: 'h-8 w-8 rounded-md p-1',
    sidebar: 'h-9 w-9 rounded-md p-1',
    auth: 'h-14 w-14 rounded-lg p-1.5',
    splash: 'h-24 w-24 rounded-xl p-2',
  }

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/60 bg-white shadow-sm',
        frameClasses[variant],
        className
      )}
    >
      <img
        src="/assets/brand/dealer-network-logo.webp"
        alt="DealerOS — Two-Wheeler Dealer Network"
        className="h-full w-full object-contain"
        loading="eager"
      />
    </div>
  )
}
