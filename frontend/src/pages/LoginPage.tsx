import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { ApiClientError } from '@/lib/api'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Button, Card, ErrorBanner, Input } from '@/components/ui/Primitives'

const loginSchema = z.object({
  dealer_id: z.string().min(3, 'Enter your Dealer ID (e.g. DLR-XXXXXX)'),
  password: z.string().min(1, 'Password is required'),
})

type LoginValues = z.infer<typeof loginSchema>

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', id: 'ADM-000001', pass: 'AdminPass123!' },
  { label: 'Verified Dealer A', id: 'DLR-ALPHA1', pass: 'DealerPass123!' },
  { label: 'Verified Dealer B', id: 'DLR-BETA02', pass: 'DealerPass123!' },
  { label: 'Pending Dealer', id: 'DLR-PEND03', pass: 'DealerPass123!' },
]

const SHOW_DEMO_SHORTCUTS = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'false'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberSession, setRememberSession] = useState(true)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  const onSubmit = async (values: LoginValues) => {
    setServerError(null)
    try {
      const user = await login(values.dealer_id.trim().toUpperCase(), values.password)
      if (!rememberSession) {
        localStorage.removeItem('mg_has_session')
      }
      if (user.role === 'PENDING_DEALER') {
        toast.info('Account pending verification', {
          description: 'An administrator must verify your dealership before partner access unlocks.',
        })
      } else {
        toast.success(`Signed in as ${user.dealership_name}`)
      }
      navigate(user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard')
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to sign in.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Landing Page
          </Link>
        </div>
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-3">
            <BrandLogo variant="auth" />
            <div>
              <span className="text-base font-semibold tracking-tight block">DealerOS</span>
              <span className="text-xs text-muted-foreground">Two-Wheeler Dealer Network</span>
            </div>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Sign in to your workspace</h1>
        </div>

        {serverError && (
          <div className="mb-4">
            <ErrorBanner message={serverError} />
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Dealer ID"
            placeholder="DLR-XXXXXX"
            error={errors.dealer_id?.message}
            {...register('dealer_id')}
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 pr-9 py-1 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register('password')}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={rememberSession}
              onChange={(e) => setRememberSession(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-input accent-primary"
            />
            Keep session active across reloads
          </label>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        {SHOW_DEMO_SHORTCUTS && (
          <div className="mt-6 border-t pt-4">
            <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Demo Sign-In (All Roles)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <Button
                  key={acc.id}
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-9 justify-between px-3"
                  disabled={isSubmitting}
                  onClick={() => {
                    setValue('dealer_id', acc.id)
                    setValue('password', acc.pass)
                    onSubmit({ dealer_id: acc.id, password: acc.pass })
                  }}
                >
                  <span>{acc.label}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{acc.id}</span>
                </Button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-muted-foreground">
          New dealership?{' '}
          <Link to="/register" className="font-medium text-accent hover:underline">
            Register dealership
          </Link>
        </p>
      </Card>
    </div>
  )
}
