import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Badge, Button, Card, ErrorBanner, Input, statusVariant } from '@/components/ui/Primitives'
import type { Dealer } from '@/types/api'

const registerSchema = z
  .object({
    dealership_name: z.string().min(2, 'Dealership name is required'),
    owner_name: z.string().min(2, 'Owner name is required'),
    email: z.string().email('Valid email required'),
    phone: z.string().min(7, 'Valid phone number required'),
    address: z.string().min(3, 'Street address is required'),
    city: z.string().min(2, 'City is required'),
    state: z.string().min(2, 'State is required'),
    postal_code: z.string().min(3, 'Postal code is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string().min(8, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type RegisterValues = z.infer<typeof registerSchema>

export function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null)
  const [createdDealer, setCreatedDealer] = useState<Dealer | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) })

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null)
    try {
      const { confirm_password: _cp, ...payload } = values
      const res = await authApi.register(payload)
      setCreatedDealer(res.dealer)
      toast.success('Dealership registered', { description: `Dealer ID: ${res.dealer.dealer_id}` })
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Registration failed.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-2xl p-6">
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
          <h1 className="text-xl font-semibold tracking-tight">Register Dealership</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            New accounts start in pending verification until approved by a network administrator.
          </p>
        </div>

        {createdDealer ? (
          <div className="space-y-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">Registration Submitted</p>
              <Badge variant={statusVariant(createdDealer.verification_status)}>
                {createdDealer.verification_status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Your issued Dealer ID is{' '}
              <span className="rounded border bg-background px-2 py-0.5 font-mono font-semibold text-foreground">
                {createdDealer.dealer_id}
              </span>
              . Keep this ID for signing in.
            </p>
            <Link to="/login">
              <Button size="sm">Proceed to Sign In</Button>
            </Link>
          </div>
        ) : (
          <>
            {serverError && (
              <div className="mb-4">
                <ErrorBanner message={serverError} />
              </div>
            )}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dealership Information
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input label="Dealership Name *" error={errors.dealership_name?.message} {...register('dealership_name')} />
                  <Input label="Owner Name *" error={errors.owner_name?.message} {...register('owner_name')} />
                  <Input label="Dealer Email *" type="email" error={errors.email?.message} {...register('email')} />
                  <Input label="Phone *" error={errors.phone?.message} {...register('phone')} />
                  <div className="sm:col-span-2">
                    <Input label="Street Address *" error={errors.address?.message} {...register('address')} />
                  </div>
                  <Input label="City *" error={errors.city?.message} {...register('city')} />
                  <Input label="State *" error={errors.state?.message} {...register('state')} />
                  <Input label="Postal Code *" error={errors.postal_code?.message} {...register('postal_code')} />
                </div>
              </div>

              <div className="border-t pt-4">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Authentication
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input label="Password *" type="password" error={errors.password?.message} {...register('password')} />
                  <Input
                    label="Confirm Password *"
                    type="password"
                    error={errors.confirm_password?.message}
                    {...register('confirm_password')}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting registration...' : 'Create Dealership Account'}
              </Button>
            </form>
            <p className="mt-5 text-center text-xs text-muted-foreground">
              Already registered?{' '}
              <Link to="/login" className="font-medium text-accent hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </Card>
    </div>
  )
}
