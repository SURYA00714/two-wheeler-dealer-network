import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowLeftRight, Bike, MessageSquare, Plus, Search } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { analyticsApi, inventoryApi, transferApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, Button, Card, ErrorBanner, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Bike as BikeType, TransferRequest } from '@/types/api'

export function DashboardPage() {
  const { dealer } = useAuth()
  const isVerified = dealer?.role === 'VERIFIED_DEALER'
  const isVerifiedOrAdmin = isVerified || dealer?.role === 'SUPER_ADMIN'

  const dashQuery = useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: analyticsApi.dashboard,
  })
  const invAnalyticsQuery = useQuery({
    queryKey: ['analytics', 'inventory'],
    queryFn: analyticsApi.inventory,
    enabled: isVerifiedOrAdmin,
  })
  const trAnalyticsQuery = useQuery({
    queryKey: ['analytics', 'transfers'],
    queryFn: analyticsApi.transfers,
    enabled: isVerifiedOrAdmin,
  })
  const recentBikesQuery = useQuery({
    queryKey: ['bikes', 'recent-own'],
    queryFn: () => inventoryApi.listBikes('own_only=true&per_page=5'),
    enabled: isVerified,
  })
  const recentTransfersQuery = useQuery({
    queryKey: ['transfers', 'recent'],
    queryFn: () => transferApi.list('per_page=5'),
    enabled: isVerifiedOrAdmin,
  })

  if (dashQuery.isLoading) return <LoadingState text="Loading dealer overview..." />
  if (dashQuery.error) return <ErrorBanner message={(dashQuery.error as Error).message} />

  const d = dashQuery.data
  const kpis = [
    { label: 'Total Vehicles', value: isVerified ? d.dealer.total_inventory : d.network.total_inventory },
    { label: 'Available Vehicles', value: isVerified ? d.dealer.available_vehicles : d.network.available_vehicles },
    { label: 'Reserved Vehicles', value: isVerified ? d.dealer.reserved_vehicles : d.network.reserved_vehicles },
    { label: 'Active Transfers', value: d.network.in_transit_vehicles + d.network.pending_transfer_requests },
    { label: 'Pending Approvals', value: d.dealer.incoming_pending_transfers },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dealer Overview"
        description="Monitor your dealership inventory and inter-dealer operations."
        actions={
          isVerified && (
            <>
              <Link to="/inventory/new">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" /> Add Vehicle
                </Button>
              </Link>
              <Link to="/network-inventory">
                <Button size="sm" variant="secondary">
                  <Search className="h-3.5 w-3.5" /> Browse Network
                </Button>
              </Link>
            </>
          )
        }
      />

      {dealer?.role === 'PENDING_DEALER' && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          Account <span className="font-mono font-semibold">{dealer.dealer_id}</span> is awaiting administrator
          verification. Partner inventory, inquiries, and transfers will unlock once approved.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight">{kpi.value}</p>
          </Card>
        ))}
      </div>

      {/* Quick Actions Bar */}
      {isVerified && (
        <Card className="p-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <span className="col-span-2 px-2 text-xs font-medium text-muted-foreground sm:col-span-1">Quick Actions:</span>
          <Link to="/inventory/new"><Button size="sm" variant="ghost" className="w-full justify-start sm:w-auto"><Bike className="h-3.5 w-3.5" /> Add Vehicle</Button></Link>
          <Link to="/network-inventory"><Button size="sm" variant="ghost" className="w-full justify-start sm:w-auto"><Search className="h-3.5 w-3.5" /> Network Inventory</Button></Link>
          <Link to="/transfers"><Button size="sm" variant="ghost" className="w-full justify-start sm:w-auto"><ArrowLeftRight className="h-3.5 w-3.5" /> View Transfers</Button></Link>
          <Link to="/inquiries"><Button size="sm" variant="ghost" className="w-full justify-start sm:w-auto"><MessageSquare className="h-3.5 w-3.5" /> Manage Inquiries</Button></Link>
        </Card>
      )}

      {/* Charts */}
      {isVerifiedOrAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Inventory by Manufacturer</h2>
            {!invAnalyticsQuery.data?.manufacturer_distribution?.length ? (
              <p className="py-10 text-center text-xs text-muted-foreground">No inventory records available.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={invAnalyticsQuery.data.manufacturer_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="manufacturer" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        color: 'hsl(var(--foreground))',
                        borderRadius: '6px',
                      }}
                    />
                    <Bar dataKey="count" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Transfer Activity Over Time</h2>
            {!trAnalyticsQuery.data?.monthly_statistics?.length ? (
              <p className="py-10 text-center text-xs text-muted-foreground">No transfer activity recorded yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trAnalyticsQuery.data.monthly_statistics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        color: 'hsl(var(--foreground))',
                        borderRadius: '6px',
                      }}
                    />
                    <Bar dataKey="total_requests" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Operational Lists */}
      {isVerifiedOrAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {isVerified && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Inventory Additions</h2>
                <Link to="/inventory" className="text-xs text-accent hover:underline">View all</Link>
              </div>
              {!recentBikesQuery.data?.bikes.length ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No vehicles added yet.</p>
              ) : (
                <div className="divide-y">
                  {recentBikesQuery.data.bikes.map((b: BikeType) => (
                    <div key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <Link to={`/inventory/${b.id}`} className="font-medium hover:underline">
                          {b.model.manufacturer} {b.model.model_name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{b.variant} • ₹{b.listing_price}</p>
                      </div>
                      <Badge variant={statusVariant(b.availability_status)}>{b.availability_status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Transfer Requests</h2>
              <Link to="/transfers" className="text-xs text-accent hover:underline">View all</Link>
            </div>
            {!recentTransfersQuery.data?.transfers.length ? (
              <p className="py-6 text-center text-xs text-muted-foreground">No transfer requests yet.</p>
            ) : (
              <div className="divide-y">
                {recentTransfersQuery.data.transfers.map((tr: TransferRequest) => (
                  <div key={tr.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <Link to={`/transfers/${tr.id}`} className="font-medium hover:underline">
                        Transfer #{tr.id} — {tr.bike ? `${tr.bike.model.manufacturer} ${tr.bike.model.model_name}` : `Bike #${tr.bike_id}`}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {tr.source_dealer?.dealership_name} → {tr.destination_dealer?.dealership_name}
                      </p>
                    </div>
                    <Badge variant={statusVariant(tr.status)}>{tr.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
