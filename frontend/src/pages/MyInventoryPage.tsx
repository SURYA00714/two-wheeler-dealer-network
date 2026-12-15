import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router-dom'
import { Bike as BikeIcon, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { inventoryApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Bike } from '@/types/api'

export function MyInventoryPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<Bike | null>(null)

  const qs = new URLSearchParams({
    own_only: 'true',
    page: String(page),
    per_page: '15',
    ...(q ? { q } : {}),
    ...(statusFilter ? { availability_status: statusFilter } : {}),
  }).toString()

  const { data, isLoading, error } = useQuery({
    queryKey: ['bikes', 'own', qs],
    queryFn: () => inventoryApi.listBikes(qs),
  })

  const archiveMut = useMutation({
    mutationFn: (id: number) => inventoryApi.archiveBike(id),
    onSuccess: () => {
      toast.success('Vehicle archived')
      setArchiveTarget(null)
      qc.invalidateQueries({ queryKey: ['bikes'] })
    },
    onError: (err) => toast.error((err as Error).message),
  })

  const columns = useMemo<ColumnDef<Bike, unknown>[]>(
    () => [
      {
        id: 'image',
        header: 'Image',
        enableSorting: false,
        cell: ({ row }) => {
          const front = row.original.photos?.find((p) => p.image_side === 'FRONT') || row.original.photos?.[0]
          return front ? (
            <img src={front.image_url} alt={row.original.variant} className="h-9 w-12 rounded border object-cover" />
          ) : (
            <div className="flex h-9 w-12 items-center justify-center rounded border bg-muted text-muted-foreground">
              <BikeIcon className="h-4 w-4" />
            </div>
          )
        },
      },
      {
        id: 'manufacturer',
        header: 'Manufacturer',
        accessorFn: (r) => r.model.manufacturer,
      },
      {
        id: 'model',
        header: 'Model',
        accessorFn: (r) => r.model.model_name,
        cell: ({ row }) => (
          <Link to={`/inventory/${row.original.id}`} className="font-medium text-foreground hover:underline">
            {row.original.model.model_name}
          </Link>
        ),
      },
      { accessorKey: 'variant', header: 'Variant' },
      { accessorKey: 'colour', header: 'Colour' },
      {
        id: 'engine_capacity',
        header: 'Engine',
        accessorFn: (r) => r.model.engine_capacity,
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.model.engine_capacity}cc</span>,
      },
      { accessorKey: 'manufacturing_year', header: 'Year' },
      {
        accessorKey: 'listing_price',
        header: 'Price (INR)',
        cell: ({ row }) => <span className="font-mono font-medium">₹{row.original.listing_price}</span>,
      },
      {
        accessorKey: 'availability_status',
        header: 'Availability',
        cell: ({ row }) => (
          <Badge variant={statusVariant(row.original.availability_status)}>{row.original.availability_status}</Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const b = row.original
          return (
            <div className="flex items-center gap-1">
              <Link to={`/inventory/${b.id}`} title="View">
                <Button size="sm" variant="ghost"><Eye className="h-3.5 w-3.5" /></Button>
              </Link>
              <Link to={`/inventory/${b.id}/edit`} title="Edit">
                <Button size="sm" variant="ghost"><Pencil className="h-3.5 w-3.5" /></Button>
              </Link>
              {b.availability_status === 'AVAILABLE' && (
                <Button size="sm" variant="ghost" title="Archive" onClick={() => setArchiveTarget(b)}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              )}
            </div>
          )
        },
      },
    ],
    []
  )

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Inventory"
        description="Manage individual physical motorcycles and scooters in your dealership."
        actions={
          <Link to="/inventory/new">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" /> Add Vehicle
            </Button>
          </Link>
        }
      />

      <Card className="p-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            placeholder="Search manufacturer, model, variant, colour..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="RESERVED">RESERVED</option>
            <option value="IN_TRANSIT">IN_TRANSIT</option>
            <option value="SOLD_OR_REMOVED">SOLD_OR_REMOVED</option>
          </select>
        </div>
      </Card>

      {isLoading ? (
        <LoadingState text="Loading inventory..." />
      ) : error ? (
        <ErrorBanner message={(error as Error).message} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.bikes ?? []}
          pagination={data?.pagination}
          onPageChange={setPage}
          renderMobileCard={(b) => {
            const front = b.photos?.find((p) => p.image_side === 'FRONT') || b.photos?.[0]
            return (
              <Card className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  {front ? (
                    <img src={front.image_url} alt={b.variant} className="h-14 w-16 shrink-0 rounded border object-cover" />
                  ) : (
                    <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded border bg-muted text-muted-foreground">
                      <BikeIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/inventory/${b.id}`} className="truncate text-sm font-semibold hover:underline">
                        {b.model.manufacturer} {b.model.model_name}
                      </Link>
                      <Badge variant={statusVariant(b.availability_status)}>{b.availability_status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {b.variant} • {b.colour} • {b.model.engine_capacity}cc
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold">₹{b.listing_price}</p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 border-t pt-2.5">
                  <Link to={`/inventory/${b.id}`}><Button size="sm" variant="secondary">View</Button></Link>
                  <Link to={`/inventory/${b.id}/edit`}><Button size="sm" variant="secondary">Edit</Button></Link>
                  {b.availability_status === 'AVAILABLE' && (
                    <Button size="sm" variant="danger" onClick={() => setArchiveTarget(b)}>Archive</Button>
                  )}
                </div>
              </Card>
            )
          }}
        />
      )}

      <ConfirmDialog
        open={!!archiveTarget}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="Archive Vehicle Listing"
        description={`Mark ${archiveTarget?.model.manufacturer} ${archiveTarget?.model.model_name} (${archiveTarget?.chassis_number}) as SOLD_OR_REMOVED?`}
        confirmLabel="Archive"
        destructive
        loading={archiveMut.isPending}
        onConfirm={() => archiveTarget && archiveMut.mutate(archiveTarget.id)}
      />
    </div>
  )
}
