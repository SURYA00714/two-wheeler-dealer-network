import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { inventoryApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ErrorBanner, Input, LoadingState } from '@/components/ui/Primitives'
import {
  FourSidePhotoUploader,
  VEHICLE_PHOTO_SIDES,
  validateVehiclePhoto,
} from '@/components/inventory/FourSidePhotoUploader'
import type { BikeModel, ImageSide } from '@/types/api'

const MAX_YEAR = new Date().getFullYear() + 1

export function EditVehiclePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [bikeName, setBikeName] = useState('')
  const [modelId, setModelId] = useState('')
  const [variant, setVariant] = useState('')
  const [colour, setColour] = useState('')
  const [year, setYear] = useState('')
  const [emissionStandard, setEmissionStandard] = useState('BS6')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [chassisNumber, setChassisNumber] = useState('')
  const [engineNumber, setEngineNumber] = useState('')
  const [price, setPrice] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [status, setStatus] = useState('AVAILABLE')
  const [description, setDescription] = useState('')
  const [sideFiles, setSideFiles] = useState<Partial<Record<ImageSide, File>>>({})
  const [sideErrors, setSideErrors] = useState<Partial<Record<ImageSide, string>>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['bike', id],
    queryFn: () => inventoryApi.getBike(id!),
  })

  const modelsQuery = useQuery({
    queryKey: ['bike-models'],
    queryFn: inventoryApi.listModels,
  })

  useEffect(() => {
    if (data?.bike) {
      setBikeName(data.bike.bike_name || '')
      setModelId(String(data.bike.model_id))
      setVariant(data.bike.variant)
      setColour(data.bike.colour)
      setYear(String(data.bike.manufacturing_year))
      setEmissionStandard(data.bike.emission_standard || 'BS6')
      setRegistrationNumber(data.bike.registration_number || '')
      setChassisNumber(data.bike.chassis_number || '')
      setEngineNumber(data.bike.engine_number || '')
      setPrice(data.bike.listing_price)
      setContactPhone(data.bike.contact_phone || data.bike.dealer?.phone || '')
      setStatus(data.bike.availability_status)
      setDescription(data.bike.description || '')
    }
  }, [data])

  const existingUrls = useMemo(() => {
    const map: Partial<Record<ImageSide, string>> = {}
    data?.bike.photos.forEach((p) => {
      if (p.image_side) map[p.image_side] = p.image_url
    })
    return map
  }, [data?.bike.photos])

  if (isLoading) return <LoadingState text="Loading vehicle..." />

  const handleSideFile = (side: ImageSide, file: File | undefined) => {
    if (!file) {
      setSideFiles((prev) => ({ ...prev, [side]: undefined }))
      return
    }
    const err = validateVehiclePhoto(file)
    if (err) {
      setSideErrors((prev) => ({ ...prev, [side]: err }))
      return
    }
    setSideErrors((prev) => ({ ...prev, [side]: undefined }))
    setSideFiles((prev) => ({ ...prev, [side]: file }))
  }

  const handleBulkFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList).slice(0, 4)
    if (!files.length) return
    const nextFiles = { ...sideFiles }
    const nextErrors = { ...sideErrors }
    const emptySides = VEHICLE_PHOTO_SIDES.map((s) => s.key).filter((k) => !nextFiles[k] && !existingUrls[k])
    const targets = files.length === 4 || emptySides.length === 0 ? VEHICLE_PHOTO_SIDES.map((s) => s.key) : emptySides

    files.forEach((file, idx) => {
      const side = targets[idx]
      if (!side) return
      const err = validateVehiclePhoto(file)
      if (err) {
        nextErrors[side] = err
      } else {
        nextErrors[side] = undefined
        nextFiles[side] = file
      }
    })
    setSideFiles(nextFiles)
    setSideErrors(nextErrors)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await inventoryApi.updateBike(id!, {
        bike_name: bikeName.trim() || null,
        model_id: modelId ? Number(modelId) : undefined,
        variant,
        colour,
        manufacturing_year: Number(year),
        emission_standard: emissionStandard,
        registration_number: registrationNumber.trim() || null,
        chassis_number: chassisNumber.trim() || null,
        engine_number: engineNumber.trim() || null,
        listing_price: price,
        contact_phone: contactPhone || null,
        availability_status: status,
        description: description || null,
      })
      for (const s of VEHICLE_PHOTO_SIDES) {
        const file = sideFiles[s.key]
        if (!file) continue
        const fd = new FormData()
        fd.append('photos', file)
        fd.append('image_side', s.key)
        fd.append('image_type', s.key === 'FRONT' ? 'PRIMARY' : 'SIDE')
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
    <div className="max-w-3xl space-y-4">
      <PageHeader title={`Edit Vehicle #${id}`} description="Update specifications, identifiers, pricing, availability, or photographs." />
      {error && <ErrorBanner message={error} />}
      <Card className="p-6">
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Bike Name" placeholder="e.g. Yamaha YZF R15 V3" value={bikeName} onChange={(e) => setBikeName(e.target.value)} />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium">Manufacturer &amp; Model *</label>
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              required
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {modelsQuery.data?.bike_models.map((m: BikeModel) => (
                <option key={m.id} value={m.id}>
                  {m.manufacturer} {m.model_name} ({m.engine_capacity}cc)
                </option>
              ))}
            </select>
          </div>
          <Input label="Variant *" placeholder="e.g. Racing Blue ABS" required value={variant} onChange={(e) => setVariant(e.target.value)} />
          <Input label="Colour *" placeholder="e.g. Metallic Blue" required value={colour} onChange={(e) => setColour(e.target.value)} />
          <Input label="Manufacturing Year *" placeholder="e.g. 2024" type="number" min="1980" max={MAX_YEAR} required value={year} onChange={(e) => setYear(e.target.value)} />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium">Emission Standard *</label>
            <select
              value={emissionStandard}
              onChange={(e) => setEmissionStandard(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="BS6">BS6</option>
              <option value="BS4">BS4</option>
              <option value="BS3">BS3</option>
              <option value="EV">EV (Electric)</option>
            </select>
          </div>
          <Input label="Listing Price (INR) *" placeholder="e.g. 125000" type="number" min="1" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} />
          <Input label="Contact Phone *" placeholder="e.g. 9876543210" type="tel" required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          <Input label="Registration Number" placeholder="e.g. TN01AB1234" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())} />
          <Input label="Chassis Number" placeholder="e.g. ME4KC201..." value={chassisNumber} onChange={(e) => setChassisNumber(e.target.value.toUpperCase())} />
          <Input label="Engine Number" placeholder="e.g. KC20E104..." value={engineNumber} onChange={(e) => setEngineNumber(e.target.value.toUpperCase())} />
          <div className="space-y-1.5">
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
              placeholder="e.g. Single-owner, showroom condition, full service history..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 space-y-2 border-t pt-4">
            <label className="block text-xs font-semibold">Vehicle Photographs (Front, Back, Left, Right)</label>
            <FourSidePhotoUploader
              sideFiles={sideFiles}
              onChangeSideFile={handleSideFile}
              onBulkFiles={handleBulkFiles}
              sideErrors={sideErrors}
              existingUrls={existingUrls}
            />
          </div>
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
