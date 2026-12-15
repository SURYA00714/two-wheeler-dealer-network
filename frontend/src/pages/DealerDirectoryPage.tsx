import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ColumnDef } from '@tanstack/react-table'
import { dealerApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { Badge, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Dealer } from '@/types/api'

export function DealerDirectoryPage() {
  const [q, setQ] = useState('')
  const [city, setCity] = useState('')
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams({
    page: String(page),
    per_page: '15',
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
  }).toString()

  const { data, isLoading, error } = useQuery({
    queryKey: ['dealers', qs],
    queryFn: () => dealerApi.list(qs),
  })

  const columns = useMemo<ColumnDef<Dealer, unknown>[]>(
    () => [
      { accessorKey: 'dealer_id', header: 'Dealer ID', cell: ({ row }) => <span className="font-mono text-xs">{row.original.dealer_id}</span> },
      { accessorKey: 'dealership_name', header: 'Dealership Name', cell: ({ row }) => <span className="font-medium">{row.original.dealership_name}</span> },
      { accessorKey: 'city', header: 'City' },
      { accessorKey: 'state', header: 'State' },
      { accessorKey: 'phone', header: 'Phone', cell: ({ row }) => <span className="font-mono text-xs">{row.original.phone}</span> },
      { accessorKey: 'email', header: 'Email' },
      {
        accessorKey: 'verification_status',
        header: 'Status',
        cell: ({ row }) => <Badge variant={statusVariant(row.original.verification_status)}>{row.original.verification_status}</Badge>,
      },
    ],
    []
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Dealer Directory" description="Search verified partner two-wheeler dealerships." />

      <Card className="p-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input placeholder="Search dealership name or ID..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        <Input placeholder="Filter by city..." value={city} onChange={(e) => { setCity(e.target.value); setPage(1) }} />
      </Card>

      {isLoading ? (
        <LoadingState text="Loading dealer directory..." />
      ) : error ? (
        <ErrorBanner message={(error as Error).message} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.dealers ?? []}
          pagination={data?.pagination}
          onPageChange={setPage}
          renderMobileCard={(d) => (
            <Card className="p-4 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{d.dealership_name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{d.dealer_id}</p>
                </div>
                <Badge variant={statusVariant(d.verification_status)}>{d.verification_status}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{d.city}, {d.state}</p>
              <p className="text-xs text-muted-foreground">{d.phone} • {d.email}</p>
            </Card>
          )}
        />
      )}
    </div>
  )
}
