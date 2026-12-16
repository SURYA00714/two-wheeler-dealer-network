import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router-dom'
import { Bike as BikeIcon, LayoutGrid, List, Sparkles } from 'lucide-react'
import { analyticsApi, inventoryApi } from '@/lib/services'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { Badge, Button, Card, EmptyState, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Bike } from '@/types/api'

export function NetworkInventoryPage() {
  const [manufacturer, setManufacturer] = useState('')
  const [city, setCity] = useState('')
  const [colour, setColour] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [matchMode, setMatchMode] = useState(false)

  const qs = new URLSearchParams({
    page: String(page),
    per_page: '12',
    sort,
    ...(manufacturer ? { manufacturer } : {}),
    ...(city ? { city } : {}),
    ...(colour ? { colour } : {}),
    ...(priceMax ? { price_max: priceMax } : {}),
  }).toString()

  const { data, isLoading, error } = useQuery({
    queryKey: ['bikes', 'network', qs],
    queryFn: () => inventoryApi.listBikes(qs),
    enabled: !matchMode,
  })

  const matchMut = useMutation({
    mutationFn: () =>
      analyticsApi.matchBikes({
        ...(manufacturer ? { manufacturer } : {}),
        ...(city ? { city } : {}),
        ...(colour ? { colour } : {}),
        ...(priceMax ? { budget: Number(priceMax) } : {}),
      }),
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
      { id: 'manufacturer', header: 'Manufacturer', accessorFn: (r) => r.model.manufacturer },
      {
        id: 'model',
        header: 'Model',
        accessorFn: (r) => r.model.model_name,
        cell: ({ row }) => (
          <Link to={`/inventory/${row.original.id}`} className="font-medium hover:underline">
            {row.original.model.model_name}
          </Link>
        ),
      },
      { accessorKey: 'variant', header: 'Variant' },
      { accessorKey: 'colour', header: 'Colour' },
      {
        id: 'cc',
        header: 'Engine',
        accessorFn: (r) => r.model.engine_capacity,
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.model.engine_capacity}cc</span>,
      },
      {
        accessorKey: 'listing_price',
        header: 'Price',
        cell: ({ row }) => <span className="font-mono font-medium">₹{row.original.listing_price}</span>,
      },
      {
        id: 'dealer',
        header: 'Dealer / Location',
        accessorFn: (r) => `${r.dealer.dealership_name} (${r.dealer.city})`,
      },
      {
        accessorKey: 'availability_status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={statusVariant(row.original.availability_status)}>{row.original.availability_status}</Badge>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <Link to={`/inventory/${row.original.id}`}>
            <Button size="sm" variant="secondary">Inspect</Button>
          </Link>
        ),
      },
    ],
    []
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Network Inventory"
        description="Discover available motorcycles and scooters across verified dealerships."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border bg-card p-0.5">
              <button
                type="button"
                aria-label="Table view"
                onClick={() => { setMatchMode(false); setViewMode('table') }}
                className={`rounded p-1.5 ${viewMode === 'table' && !matchMode ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => { setMatchMode(false); setViewMode('grid') }}
                className={`rounded p-1.5 ${viewMode === 'grid' && !matchMode ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
            <Button
              size="sm"
              variant={matchMode ? 'primary' : 'secondary'}
              onClick={() => {
                setMatchMode(true)
                matchMut.mutate()
              }}
              disabled={matchMut.isPending}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {matchMut.isPending ? 'Matching...' : 'Smart Match'}
            </Button>
          </div>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input placeholder="Manufacturer" value={manufacturer} onChange={(e) => { setManufacturer(e.target.value); setPage(1) }} />
          <Input placeholder="City" value={city} onChange={(e) => { setCity(e.target.value); setPage(1) }} />
          <Input placeholder="Colour" value={colour} onChange={(e) => { setColour(e.target.value); setPage(1) }} />
          <Input placeholder="Max Price (INR)" type="number" min="1" value={priceMax} onChange={(e) => { setPriceMax(e.target.value); setPage(1) }} />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            disabled={matchMode}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
          >
            <option value="newest">Newest Listed</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </Card>

      {matchMode ? (
        matchMut.isPending ? (
          <LoadingState text="Scoring partner inventory..." />
        ) : matchMut.error ? (
          <ErrorBanner message={(matchMut.error as Error).message} />
        ) : !matchMut.data?.matches.length ? (
          <EmptyState title="No smart matches found" description="Adjust your filters or switch back to directory search." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {matchMut.data.matches.map((m) => (
              <Card key={m.bike_id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">{m.manufacturer} {m.model_name}</h2>
                      <p className="text-xs text-muted-foreground">{m.variant} • {m.colour} • {m.engine_capacity}cc</p>
                    </div>
                    <Badge variant="info">Score {m.match_score}</Badge>
                  </div>
                  <p className="mt-3 font-mono text-base font-semibold">₹{m.listing_price}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{m.dealership_name} — {m.city}, {m.state}</p>
                </div>
                <div className="mt-4 border-t pt-3">
                  <Link to={`/inventory/${m.bike_id}`}>
                    <Button size="sm" variant="secondary" className="w-full">View Details</Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : isLoading ? (
        <LoadingState text="Searching network inventory..." />
      ) : error ? (
        <ErrorBanner message={(error as Error).message} />
      ) : viewMode === 'table' ? (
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
                      <p className="truncate text-sm font-semibold">{b.model.manufacturer} {b.model.model_name}</p>
                      <Badge variant={statusVariant(b.availability_status)}>{b.availability_status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{b.variant} • {b.colour} • {b.model.engine_capacity}cc</p>
                    <p className="mt-1 text-xs text-muted-foreground">{b.dealer.dealership_name} ({b.dealer.city})</p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t pt-2.5">
                  <span className="font-mono text-sm font-semibold">₹{b.listing_price}</span>
                  <Link to={`/inventory/${b.id}`}><Button size="sm" variant="secondary">Inspect</Button></Link>
                </div>
              </Card>
            )
          }}
        />
      ) : !data?.bikes.length ? (
        <EmptyState title="No vehicles found" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.bikes.map((b) => (
            <Card key={b.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">{b.model.manufacturer} {b.model.model_name}</h2>
                    <p className="text-xs text-muted-foreground">{b.variant} • {b.colour} • {b.model.engine_capacity}cc</p>
                  </div>
                  <Badge variant={statusVariant(b.availability_status)}>{b.availability_status}</Badge>
                </div>
                <p className="mt-3 font-mono text-base font-semibold">₹{b.listing_price}</p>
                <p className="mt-1 text-xs text-muted-foreground">{b.dealer.dealership_name} — {b.dealer.city}, {b.dealer.state}</p>
              </div>
              <div className="mt-4 border-t pt-3">
                <Link to={`/inventory/${b.id}`}>
                  <Button size="sm" variant="secondary" className="w-full">View Details</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
