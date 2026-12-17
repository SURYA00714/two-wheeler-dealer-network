import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bike as BikeIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { analyticsApi, inquiryApi, inventoryApi, transferApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { ImageSide } from '@/types/api'

const SIDE_ORDER: ImageSide[] = ['FRONT', 'BACK', 'LEFT', 'RIGHT']

export function VehicleDetailsPage() {
  const { id } = useParams()
  const { dealer } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [selectedSide, setSelectedSide] = useState<ImageSide>('FRONT')
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({})
  const [inquiryMsg, setInquiryMsg] = useState('')
  const [proposedPrice, setProposedPrice] = useState('')
  const [transferNotes, setTransferNotes] = useState('')
  const [confirmArchive, setConfirmArchive] = useState(false)

  const bikeQuery = useQuery({
    queryKey: ['bike', id],
    queryFn: () => inventoryApi.getBike(id!),
  })

  const pricingQuery = useQuery({
    queryKey: ['pricing', id],
    queryFn: () => analyticsApi.pricingSuggestion(id!),
    enabled: !!id && dealer?.role === 'VERIFIED_DEALER',
  })

  const publishMut = useMutation({
    mutationFn: () => inventoryApi.publishBike(id!),
    onSuccess: () => {
      toast.success('Vehicle published to network')
      qc.invalidateQueries({ queryKey: ['bike', id] })
      qc.invalidateQueries({ queryKey: ['bikes'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Cannot publish vehicle'),
  })

  const archiveMut = useMutation({
    mutationFn: () => inventoryApi.archiveBike(id!),
    onSuccess: () => {
      toast.success('Vehicle archived')
      setConfirmArchive(false)
      qc.invalidateQueries({ queryKey: ['bikes'] })
      navigate('/inventory')
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const inquiryMut = useMutation({
    mutationFn: () => inquiryApi.create(Number(id), inquiryMsg),
    onSuccess: () => {
      setInquiryMsg('')
      toast.success('Inquiry sent to supplying dealer')
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Failed to send inquiry'),
  })

  const transferMut = useMutation({
    mutationFn: () => {
      const priceVal = Number(proposedPrice || bikeQuery.data?.bike.listing_price)
      if (!priceVal || priceVal <= 0) throw new Error('Proposed price must be greater than zero.')
      return transferApi.create(Number(id), String(priceVal), transferNotes || null)
    },
    onSuccess: (res) => {
      toast.success('Transfer request created')
      navigate(`/transfers/${res.transfer.id}`)
    },
    onError: (e) => toast.error((e as Error).message),
  })

  if (bikeQuery.isLoading) return <LoadingState text="Loading vehicle details..." />
  if (bikeQuery.error) return <ErrorBanner message={(bikeQuery.error as Error).message} />

  const bike = bikeQuery.data!.bike
  const isOwner = dealer?.id === bike.dealer_id
  const canTransact = dealer?.role === 'VERIFIED_DEALER' && !isOwner && bike.availability_status === 'AVAILABLE'

  const photoBySide = Object.fromEntries(bike.photos.map((p) => [p.image_side, p]))
  const activePhoto = photoBySide[selectedSide] || bike.photos[0]

  return (
    <div className="space-y-6">
      <PageHeader
        title={bike.bike_name || `${bike.model.manufacturer} ${bike.model.model_name} — ${bike.variant}`}
        description={`${bike.model.manufacturer} ${bike.model.model_name} • Listed by ${bike.dealer.dealership_name} (${bike.dealer.city}, ${bike.dealer.state})`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={statusVariant(bike.availability_status)}>{bike.availability_status}</Badge>
            {isOwner && bike.availability_status === 'DRAFT' && (
              <Button size="sm" onClick={() => publishMut.mutate()} disabled={publishMut.isPending}>
                {publishMut.isPending ? 'Publishing...' : 'Publish Listing'}
              </Button>
            )}
            {isOwner && (
              <>
                <Link to={`/inventory/${bike.id}/edit`}>
                  <Button size="sm" variant="secondary">Edit</Button>
                </Link>
                {bike.availability_status === 'AVAILABLE' && (
                  <Button size="sm" variant="danger" onClick={() => setConfirmArchive(true)}>
                    Archive
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Four-Side Image Gallery */}
        <Card className="p-4 lg:col-span-5 space-y-3 h-fit">
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md border bg-muted">
            {activePhoto && !brokenImages[activePhoto.id] ? (
              <>
                <img
                  src={activePhoto.image_url}
                  alt={`${bike.variant} — ${activePhoto.image_side}`}
                  onError={() => setBrokenImages((prev) => ({ ...prev, [activePhoto.id]: true }))}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-2.5 top-2.5 rounded bg-background/90 px-2 py-0.5 text-[10px] font-semibold">
                  {activePhoto.image_side} SIDE
                </span>
              </>
            ) : (
              <div className="flex flex-col items-center text-muted-foreground">
                <BikeIcon className="h-10 w-10" />
                <span className="mt-2 text-xs">No photograph uploaded for {selectedSide} side</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {SIDE_ORDER.map((side) => {
              const p = photoBySide[side]
              const isSelected = (activePhoto?.image_side || selectedSide) === side
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => setSelectedSide(side)}
                  className={`flex flex-col items-center overflow-hidden rounded border p-1 text-center transition-all ${
                    isSelected ? 'ring-2 ring-ring border-primary' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {p && !brokenImages[p.id] ? (
                    <img
                      src={p.image_url}
                      alt={side}
                      onError={() => setBrokenImages((prev) => ({ ...prev, [p.id]: true }))}
                      className="h-12 w-full rounded-sm object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-full items-center justify-center rounded-sm bg-muted text-muted-foreground">
                      <BikeIcon className="h-4 w-4" />
                    </div>
                  )}
                  <span className="mt-1 text-[10px] font-medium">{side}</span>
                </button>
              )
            })}
          </div>
        </Card>

        {/* Right: Specs + Actions */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <span className="block text-xs text-muted-foreground">Listing Price</span>
                <span className="font-mono text-base font-semibold">₹{bike.listing_price}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Variant</span>
                <span>{bike.variant}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Colour</span>
                <span>{bike.colour}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Year &amp; Emission</span>
                <span>{bike.manufacturing_year} • {bike.emission_standard || 'BS6'}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Engine Capacity</span>
                <span className="font-mono">{bike.model.engine_capacity}cc</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Contact Phone</span>
                <a
                  href={`tel:${bike.contact_phone || bike.dealer.phone || ''}`}
                  className="font-mono text-xs font-medium text-accent hover:underline"
                >
                  {bike.contact_phone || bike.dealer.phone || '—'}
                </a>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Registration No.</span>
                <span className="font-mono text-xs">{bike.registration_number || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Chassis Number</span>
                <span className="font-mono text-xs">{bike.chassis_number || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Engine Number</span>
                <span className="font-mono text-xs">{bike.engine_number || '—'}</span>
              </div>
            </div>

            {bike.description && (
              <p className="border-t pt-3 text-sm text-muted-foreground">{bike.description}</p>
            )}

            {pricingQuery.data && (
              <div className="rounded-md border bg-muted/50 p-3.5 text-xs">
                <p className="font-semibold">
                  Suggested B2B Range: ₹{pricingQuery.data.suggested_min_price} – ₹{pricingQuery.data.suggested_max_price}
                </p>
                <ul className="mt-1 list-disc pl-4 text-muted-foreground space-y-0.5">
                  {pricingQuery.data.explanation.map((line: string, i: number) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {canTransact && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="p-4 space-y-3">
                <h2 className="text-sm font-semibold">Request Transfer</h2>
                <Input
                  label="Proposed Price (INR)"
                  type="number"
                  min="1"
                  placeholder={bike.listing_price}
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(e.target.value)}
                />
                <Input
                  label="Notes"
                  placeholder="Transport / timeline notes"
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                />
                <Button className="w-full" onClick={() => transferMut.mutate()} disabled={transferMut.isPending}>
                  {transferMut.isPending ? 'Submitting...' : 'Request Transfer'}
                </Button>
              </Card>

              <Card className="p-4 space-y-3">
                <h2 className="text-sm font-semibold">Send Inquiry</h2>
                <textarea
                  rows={4}
                  placeholder="Ask about condition, documents, or dispatch..."
                  value={inquiryMsg}
                  onChange={(e) => setInquiryMsg(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => inquiryMut.mutate()}
                  disabled={inquiryMut.isPending || inquiryMsg.trim().length < 3}
                >
                  {inquiryMut.isPending ? 'Sending...' : 'Send Inquiry'}
                </Button>
              </Card>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title="Archive Vehicle Listing"
        description="This marks the unit as SOLD_OR_REMOVED and removes it from active partner discovery."
        confirmLabel="Archive"
        destructive
        loading={archiveMut.isPending}
        onConfirm={() => archiveMut.mutate()}
      />
    </div>
  )
}
