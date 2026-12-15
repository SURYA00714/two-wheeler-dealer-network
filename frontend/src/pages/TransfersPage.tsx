import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router-dom'
import { transferApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge, Button, Card, ErrorBanner, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { TransferRequest } from '@/types/api'

const STATUS_TABS = ['ALL', 'REQUESTED', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'REJECTED', 'DISPUTED'] as const

export function TransfersPage() {
  const [statusTab, setStatusTab] = useState<(typeof STATUS_TABS)[number]>('ALL')
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams({
    page: String(page),
    per_page: '15',
    ...(statusTab !== 'ALL' ? { status: statusTab } : {}),
  }).toString()

  const { data, isLoading, error } = useQuery({
    queryKey: ['transfers', qs],
    queryFn: () => transferApi.list(qs),
  })

  const columns = useMemo<ColumnDef<TransferRequest, unknown>[]>(
    () => [
      { accessorKey: 'id', header: 'ID', cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span> },
      {
        id: 'vehicle',
        header: 'Vehicle',
        cell: ({ row }) => {
          const b = row.original.bike
          return b ? `${b.model.manufacturer} ${b.model.model_name} (${b.variant})` : `Bike #${row.original.bike_id}`
        },
      },
      { id: 'source', header: 'Source Dealer', accessorFn: (r) => r.source_dealer?.dealership_name || '—' },
      { id: 'dest', header: 'Destination Dealer', accessorFn: (r) => r.destination_dealer?.dealership_name || '—' },
      {
        accessorKey: 'proposed_price',
        header: 'Proposed Price',
        cell: ({ row }) => <span className="font-mono font-medium">₹{row.original.proposed_price}</span>,
      },
      {
        accessorKey: 'created_at',
        header: 'Requested',
        cell: ({ row }) => <span className="text-xs text-muted-foreground">{new Date(row.original.created_at).toLocaleDateString()}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge variant={statusVariant(row.original.status)}>{row.original.status}</Badge>,
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => (
          <Link to={`/transfers/${row.original.id}`}>
            <Button size="sm" variant="secondary">Manage</Button>
          </Link>
        ),
      },
    ],
    []
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Transfers" description="Manage inter-dealer vehicle transfer requests, dispatches, and receipts." />

      <Tabs value={statusTab} onValueChange={(v) => { setStatusTab(v as typeof statusTab); setPage(1) }}>
        <TabsList className="flex-wrap h-auto">
          {STATUS_TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {t.replace('_', ' ')}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <LoadingState text="Loading transfers..." />
      ) : error ? (
        <ErrorBanner message={(error as Error).message} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.transfers ?? []}
          pagination={data?.pagination}
          onPageChange={setPage}
          renderMobileCard={(tr) => (
            <Card className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold">Transfer #{tr.id}</span>
                <Badge variant={statusVariant(tr.status)}>{tr.status}</Badge>
              </div>
              <p className="text-sm font-medium">
                {tr.bike ? `${tr.bike.model.manufacturer} ${tr.bike.model.model_name} (${tr.bike.variant})` : `Bike #${tr.bike_id}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {tr.source_dealer?.dealership_name} → {tr.destination_dealer?.dealership_name}
              </p>
              <div className="flex items-center justify-between border-t pt-2.5">
                <span className="font-mono text-sm font-semibold">₹{tr.proposed_price}</span>
                <Link to={`/transfers/${tr.id}`}>
                  <Button size="sm" variant="secondary">Manage</Button>
                </Link>
              </div>
            </Card>
          )}
        />
      )}
    </div>
  )
}
