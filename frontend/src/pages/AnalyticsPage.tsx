import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { analyticsApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, EmptyState, ErrorBanner, LoadingState } from '@/components/ui/Primitives'

export function AnalyticsPage() {
  const invQuery = useQuery({ queryKey: ['analytics', 'inventory'], queryFn: analyticsApi.inventory })
  const trQuery = useQuery({ queryKey: ['analytics', 'transfers'], queryFn: analyticsApi.transfers })

  if (invQuery.isLoading || trQuery.isLoading) return <LoadingState text="Loading network analytics..." />
  if (invQuery.error) return <ErrorBanner message={(invQuery.error as Error).message} />
  if (trQuery.error) return <ErrorBanner message={(trQuery.error as Error).message} />

  const inv = invQuery.data
  const tr = trQuery.data

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Real-time inventory distribution and inter-dealer transfer statistics." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Manufacturer Distribution (Units)</h2>
          {!inv?.manufacturer_distribution?.length ? (
            <EmptyState title="No manufacturer data" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inv.manufacturer_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="manufacturer" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar name="Units" dataKey="count" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Dealer Inventory Comparison</h2>
          {!inv?.dealer_distribution?.length ? (
            <EmptyState title="No dealer inventory data" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inv.dealer_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="dealership_name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar name="Active Units" dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Availability Status Breakdown</h2>
          {!inv?.status_breakdown?.length ? (
            <EmptyState title="No status data" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inv.status_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar name="Vehicles" dataKey="count" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Monthly Transfer Requests</h2>
          {!tr?.monthly_statistics?.length ? (
            <EmptyState title="No monthly transfer history" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tr.monthly_statistics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar name="Requests" dataKey="total_requests" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
