import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { inventoryApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ErrorBanner, Input, LoadingState } from '@/components/ui/Primitives'

export function EditVehiclePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [variant, setVariant] = useState('')
  const [colour, setColour] = useState('')
  const [year, setYear] = useState('')
  const [price, setPrice] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [status, setStatus] = useState('AVAILABLE')
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<FileList | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['bike', id],
    queryFn: () => inventoryApi.getBike(id!),
  })

  useEffect(() => {
    if (data?.bike) {
      setVariant(data.bike.variant)
      setColour(data.bike.colour)
      setYear(String(data.bike.manufacturing_year))
      setPrice(data.bike.listing_price)
      setContactPhone(data.bike.contact_phone || data.bike.dealer?.phone || '')
      setStatus(data.bike.availability_status)
      setDescription(data.bike.description || '')
    }
  }, [data])

  if (isLoading) return <LoadingState text="Loading vehicle..." />

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await inventoryApi.updateBike(id!, {
        variant,
        colour,
        manufacturing_year: Number(year),
        listing_price: price,
        contact_phone: contactPhone || null,
        availability_status: status,
        description: description || null,
      })
      if (files && files.length > 0) {
        const fd = new FormData()
        Array.from(files).forEach((f) => fd.append('photos', f))
        await inventoryApi.uploadPhotos(id!, fd)
      }
      toast.success('Vehicle updated')
      qc.invalidateQueries({ queryKey: ['bikes'] })
      qc.invalidateQueries({ queryKey: ['bike', id] })
      navigate(`/inventory/${id}`)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title={`Edit Vehicle #${id}`} description="Update specifications, pricing, availability, or photographs." />
      {error && <ErrorBanner message={error} />}
      <Card className="p-6">
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Variant" required value={variant} onChange={(e) => setVariant(e.target.value)} />
          <Input label="Colour" required value={colour} onChange={(e) => setColour(e.target.value)} />
          <Input label="Manufacturing Year" type="number" min="1980" max="2100" required value={year} onChange={(e) => setYear(e.target.value)} />
          <Input label="Listing Price (INR)" type="number" min="1" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} />
          <Input label="Contact Phone" type="tel" required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium">Availability</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {status === 'DRAFT' && <option value="DRAFT">DRAFT</option>}
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="SOLD_OR_REMOVED">SOLD_OR_REMOVED</option>
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium">Upload Additional Photos</label>
            <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => setFiles(e.target.files)} className="text-sm" />
          </div>
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
