import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, Bike, KeyRound, Lock, Moon, Sun } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Badge, Button, Card, statusVariant } from '@/components/ui/Primitives'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').trim().replace(/\/+$/, '')
const HEALTH_URL = API_BASE.endsWith('/api/v1') ? `${API_BASE}/health` : `${API_BASE}/api/v1/health`

const LIFECYCLE_STAGES = [
  {
    status: 'REQUESTED',
    actor: 'Destination Dealer',
    bikeState: 'AVAILABLE',
    summary: 'Verified partner submits a transfer request with proposed B2B price. X-Idempotency-Key prevents duplicate retries.',
  },
  {
    status: 'APPROVED',
    actor: 'Source Dealer',
    bikeState: 'RESERVED',
    summary: 'Owning dealer approves under row-level lock (FOR UPDATE). Vehicle is atomically reserved against double-booking.',
  },
  {
    status: 'IN_TRANSIT',
    actor: 'Source Dealer',
    bikeState: 'IN_TRANSIT',
    summary: 'Vehicle is physically dispatched. Disputes can be flagged here and require Super Admin resolution.',
  },
  {
    status: 'COMPLETED',
    actor: 'Destination Dealer',
    bikeState: 'AVAILABLE',
    summary: 'Receipt confirmed. Ownership, InventoryHistory, TransferHistory, and AuditLog commit in one atomic transaction.',
  },
] as const

export function LandingPage() {
  const { dealer } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [activeStage, setActiveStage] = useState(0)
  const current = LIFECYCLE_STAGES[activeStage]

  // Wake up Render free-tier backend silently while user views landing page
  useEffect(() => {
    fetch(HEALTH_URL, { method: 'GET' }).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo variant="sidebar" />
            <div>
              <span className="block text-sm font-semibold leading-none">DealerOS</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">Two-Wheeler Dealer Network</span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {dealer ? (
              <Link to={dealer.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard'}>
                <Button size="sm">
                  Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button size="sm" variant="ghost">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Register Dealership</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b">
        {/* Non-interactive architectural grid backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 bg-[radial-gradient(hsl(var(--border))_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
        />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-12 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-8 lg:py-24">
          <div className="lg:col-span-7 space-y-5 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="pointer-events-none relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Verified Dealerships Only • Atomic Ledger Active
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl lg:leading-[1.1]">
              Inter-Dealer Two-Wheeler Inventory &amp; Transfer Network.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Connect verified motorcycle and scooter dealerships on one operational ledger. Track
              individual physical units by chassis &amp; engine number, upload 4-side photographs, and
              execute atomic inter-dealer transfers.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/register">
                <Button>
                  Register Dealership <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary">Sign In with Dealer ID</Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Transfer State Machine
                  </p>
                  <p className="text-sm font-semibold">Atomic Lifecycle</p>
                </div>
                <Badge variant={statusVariant(current.status)}>{current.status}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {LIFECYCLE_STAGES.map((stage, idx) => (
                  <button
                    key={stage.status}
                    type="button"
                    onClick={() => setActiveStage(idx)}
                    className={`rounded-md px-2 py-2 font-mono text-[10px] font-semibold transition-colors ${
                      activeStage === idx
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    0{idx + 1}. {stage.status.replace('_', ' ')}
                  </button>
                ))}
              </div>

              <div className="rounded-md border bg-muted/40 p-4 space-y-2.5 text-xs">
                {/* Non-interactive animated transfer flow bar */}
                <div className="pointer-events-none select-none flex items-center justify-between gap-2 py-1 text-[10px] font-mono text-muted-foreground">
                  <span>SOURCE</span>
                  <div className="relative flex h-2 flex-1 items-center">
                    <div className="h-0.5 w-full rounded bg-border" />
                    <span className="animate-flow-dot absolute h-2 w-2 rounded-full bg-accent shadow-sm" />
                  </div>
                  <span>LEDGER</span>
                  <div className="relative flex h-2 flex-1 items-center">
                    <div className="h-0.5 w-full rounded bg-border" />
                    <span className="animate-flow-dot absolute h-2 w-2 rounded-full bg-emerald-500 shadow-sm" />
                  </div>
                  <span>DEST</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Authorized Actor</span>
                  <span className="font-semibold">{current.actor}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Physical Bike State</span>
                  <Badge variant={statusVariant(current.bikeState)}>{current.bikeState}</Badge>
                </div>
                <p className="border-t pt-2.5 leading-relaxed text-muted-foreground">{current.summary}</p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5 space-y-2">
            <Bike className="h-5 w-5 text-accent" />
            <h2 className="text-sm font-semibold">1-to-1 Physical Units</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Unique chassis &amp; engine constraints with mandatory 4-side photography (FRONT, BACK, LEFT, RIGHT).
            </p>
          </Card>
          <Card className="p-5 space-y-2">
            <Lock className="h-5 w-5 text-emerald-500" />
            <h2 className="text-sm font-semibold">Double-Transfer Lock</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Row-level locking and partial unique indexing prevent concurrent reservations on the same bike.
            </p>
          </Card>
          <Card className="p-5 space-y-2">
            <KeyRound className="h-5 w-5 text-amber-500" />
            <h2 className="text-sm font-semibold">Idempotent Operations</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              X-Idempotency-Key support ensures safe network retries without duplicate transfer records.
            </p>
          </Card>
          <Card className="p-5 space-y-2">
            <BarChart3 className="h-5 w-5 text-accent" />
            <h2 className="text-sm font-semibold">Real-Time Analytics</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Live database-computed inventory distributions, monthly transfer volume, and stock matching.
            </p>
          </Card>
        </div>
      </section>

      <footer className="border-t bg-card py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row lg:px-8">
          <p>DealerOS — Two-Wheeler Dealer Network &amp; Inter-Dealer Inventory Management</p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-foreground">Sign In</Link>
            <Link to="/register" className="hover:text-foreground">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
