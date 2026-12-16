import React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-lg border bg-card text-card-foreground shadow-sm', className)}>{children}</div>
}

export function Badge({
  variant = 'neutral',
  children,
}: {
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  children: React.ReactNode
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-secondary text-secondary-foreground border-border',
    success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
    warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
    danger: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/25',
    info: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25',
  }
  return (
    <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium', styles[variant])}>
      {children}
    </span>
  )
}

export function statusVariant(status: string): 'neutral' | 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'AVAILABLE':
    case 'VERIFIED':
    case 'COMPLETED':
    case 'ACCEPTED':
    case 'ACTIVE':
      return 'success'
    case 'RESERVED':
    case 'REQUESTED':
    case 'PENDING':
    case 'OPEN':
      return 'warning'
    case 'IN_TRANSIT':
    case 'APPROVED':
    case 'REPLIED':
      return 'info'
    case 'REJECTED':
    case 'CANCELLED':
    case 'DISPUTED':
    case 'SUSPENDED':
    case 'SOLD_OR_REMOVED':
      return 'danger'
    default:
      return 'neutral'
  }
}

export const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
    size?: 'sm' | 'md'
  }
>(({ variant = 'primary', size = 'md', className = '', children, ...props }, ref) => {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none'
  const sizes = {
    sm: 'h-8 px-2.5 text-xs',
    md: 'h-9 px-3.5 text-sm',
  }
  const variants = {
    primary: 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm',
    secondary: 'border border-input bg-background text-foreground hover:bg-muted',
    danger: 'bg-destructive text-destructive-foreground hover:opacity-90 shadow-sm',
    ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  }
  return (
    <button ref={ref} className={cn(base, sizes[size], variants[variant], className)} {...props}>
      {children}
    </button>
  )
})
Button.displayName = 'Button'

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; helperText?: string }
>(({ label, error, helperText, className = '', onKeyDown, ...props }, ref) => {
  const preventNegative = props.type === 'number' && props.min !== undefined && Number(props.min) >= 0

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-foreground">{label}</label>}
      <input
        ref={ref}
        onKeyDown={(e) => {
          if (preventNegative && ['-', '+', 'e', 'E'].includes(e.key)) {
            e.preventDefault()
          }
          onKeyDown?.(e)
        }}
        className={cn(
          'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        {...props}
      />
      {helperText && !error && <p className="text-[11px] text-muted-foreground">{helperText}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
})
Input.displayName = 'Input'

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />
}

export function LoadingState({ text = 'Loading...' }: { text?: string }) {
  return (
    <div className="space-y-4 py-2" aria-label={text}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-dashed bg-card py-12 px-6 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  )
}
