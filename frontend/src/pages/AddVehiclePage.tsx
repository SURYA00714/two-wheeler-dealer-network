import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Camera, RefreshCw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { inventoryApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ErrorBanner, Input } from '@/components/ui/Primitives'
import type { BikeModel, ImageSide } from '@/types/api'

const SIDES: { key: ImageSide; label: string }[] = [
  { key: 'FRONT', label: 'FRONT SIDE' },
  { key: 'BACK', label: 'BACK SIDE' },
  { key: 'LEFT', label: 'LEFT SIDE' },
  { key: 'RIGHT', label: 'RIGHT SIDE' },
]

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp']

const MAX_YEAR = new Date().getFullYear() + 1

const bikeSchema = z.object({
  bike_name: z.string().min(2, 'Bike name is required (e.g. Yamaha YZF R15 V3)'),
  model_id: z.string().min(1, 'Select a manufacturer & model'),
  variant: z.string().min(1, 'Variant is required'),
  colour: z
    .string()
    .regex(/^[A-Za-z\s\-/]{2,40}$/, 'Colour must contain only letters, spaces, or hyphens'),
  manufacturing_year: z.coerce
    .number()
    .min(1980, 'Year must be 1980 or later')
    .max(MAX_YEAR, `Year cannot exceed ${MAX_YEAR}`),
  emission_standard: z.enum(['BS3', 'BS4', 'BS6', 'EV']),
  registration_number: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, '').toUpperCase() : ''))
    .refine(
      (v) => !v || (/^[A-Z0-9-]{4,20}$/.test(v) && /[A-Z]/.test(v) && /\d/.test(v)),
      'Registration number must be 4-20 alphanumeric characters with letters & digits (e.g. TN01AB1234)',
    ),
  chassis_number: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, '').toUpperCase() : ''))
    .refine((v) => !v || /^[A-Z0-9-]{5,50}$/.test(v), 'Chassis number must be 5-50 alphanumeric characters'),
  engine_number: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, '').toUpperCase() : ''))
    .refine((v) => !v || /^[A-Z0-9-]{5,50}$/.test(v), 'Engine number must be 5-50 alphanumeric characters'),
  contact_phone: z
    .string()
    .transform((v) => v.replace(/[\s\-()]/g, ''))
    .refine((v) => /^\+?[1-9]\d{9,14}$/.test(v), 'Enter a valid 10-15 digit phone number'),
  listing_price: z.coerce
    .number()
    .min(1, 'Listing price must be at least ₹1')
    .max(50000000, 'Listing price cannot exceed ₹5,00,00,000'),
  description: z.string().max(2000).optional(),
})

type BikeFormValues = z.infer<typeof bikeSchema>

export function AddVehiclePage() {
  const { dealer } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)
  const [sideFiles, setSideFiles] = useState<Partial<Record<ImageSide, File>>>({})
  const [sideErrors, setSideErrors] = useState<Partial<Record<ImageSide, string>>>({})
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const [createdBikeId, setCreatedBikeId] = useState<number | null>(null)

  const [showNewModel, setShowNewModel] = useState(false)
  const [manufacturer, setManufacturer] = useState('')
  const [modelName, setModelName] = useState('')
  const [category, setCategory] = useState<'MOTORCYCLE' | 'SCOOTER' | 'ELECTRIC_TWO_WHEELER'>('MOTORCYCLE')
  const [engineCc, setEngineCc] = useState('155')

  const modelsQuery = useQuery({
    queryKey: ['bike-models'],
    queryFn: inventoryApi.listModels,
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BikeFormValues>({
    resolver: zodResolver(bikeSchema),
    defaultValues: {
      manufacturing_year: Math.min(2024, MAX_YEAR),
      emission_standard: 'BS6',
      contact_phone: dealer?.phone || '',
    },
  })

  const selectedModelId = watch('model_id')
  const selectedModel = modelsQuery.data?.bike_models.find((m) => String(m.id) === selectedModelId)

  const createModelMut = useMutation({
    mutationFn: () =>
      inventoryApi.createModel({
        manufacturer,
        model_name: modelName,
        category,
        engine_capacity: Number(engineCc),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['bike-models'] })
      setValue('model_id', String(res.bike_model.id))
      setShowNewModel(false)
      toast.success('Model added to catalog')
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : 'Failed to create model'),
  })

  const handleSideFile = (side: ImageSide, file: File | undefined) => {
    if (!file) return
    if (!ALLOWED_TYPES.includes(file.type)) {
      setSideErrors((prev) => ({ ...prev, [side]: 'Only PNG, JPG, or WEBP files allowed.' }))
      return
    }
    if (file.size > MAX_BYTES) {
      setSideErrors((prev) => ({ ...prev, [side]: 'Image must be 5 MB or smaller.' }))
      return
    }
    setSideErrors((prev) => ({ ...prev, [side]: undefined }))
    setSideFiles((prev) => ({ ...prev, [side]: file }))
  }

  const submitListing = async (values: BikeFormValues, asDraft: boolean) => {
    setServerError(null)
    if (!asDraft) {
      const missing: Partial<Record<ImageSide, string>> = {}
      for (const s of SIDES) {
        if (!sideFiles[s.key]) missing[s.key] = `${s.label} photograph is required`
      }
      if (Object.keys(missing).length > 0) {
        setSideErrors(missing)
        toast.error('All four side photographs are required to publish')
        return
      }
    }

    try {
      let bikeId = createdBikeId
      if (!bikeId) {
        setUploadProgress('Saving vehicle record...')
        const res = await inventoryApi.createBike({
          ...values,
          model_id: Number(values.model_id),
          listing_price: String(values.listing_price),
          registration_number: values.registration_number || null,
          chassis_number: values.chassis_number || null,
          engine_number: values.engine_number || null,
          description: values.description || null,
          is_draft: true,
        })
        bikeId = res.bike.id
        setCreatedBikeId(bikeId)
      }

      const uploadedSides = SIDES.filter((s) => !!sideFiles[s.key])
      for (let i = 0; i < uploadedSides.length; i++) {
        const s = uploadedSides[i]
        const file = sideFiles[s.key]!
        setUploadProgress(`Uploading ${s.label} (${i + 1}/${uploadedSides.length})...`)
        const fd = new FormData()
        fd.append('photos', file)
        fd.append('image_side', s.key)
        fd.append('image_type', s.key === 'FRONT' ? 'PRIMARY' : 'SIDE')
        await inventoryApi.uploadPhotos(bikeId, fd)
      }

      if (!asDraft) {
        setUploadProgress('Publishing listing...')
        await inventoryApi.publishBike(bikeId)
        toast.success('Vehicle published to network inventory')
      } else {
        toast.success('Vehicle saved as draft')
      }

      qc.invalidateQueries({ queryKey: ['bikes'] })
      navigate(`/inventory/${bikeId}`)
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setServerError(`${err.message} Check My Inventory if a draft was already created.`)
      } else {
        setServerError(err instanceof ApiClientError ? err.message : 'Upload failed. Your selected images are preserved.')
      }
    } finally {
      setUploadProgress(null)
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Upload Vehicle Inventory"
        description="Complete vehicle details and upload all four side photographs to publish."
      />

      {serverError && <ErrorBanner message={serverError} />}

      <form onSubmit={handleSubmit((v) => submitListing(v, false))} className="space-y-6">
        {/* Section 1: Vehicle Details */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="text-sm font-semibold">Section 1 — Vehicle Details</h2>
            <button
              type="button"
              onClick={() => setShowNewModel(!showNewModel)}
              className="text-xs font-medium text-accent hover:underline"
            >
              {showNewModel ? 'Select existing model' : '+ New catalog model'}
            </button>
          </div>

          {showNewModel && (
            <div className="grid grid-cols-1 gap-3 rounded-md border bg-muted/40 p-4 sm:grid-cols-2">
              <Input label="Manufacturer" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
              <Input label="Model Name" value={modelName} onChange={(e) => setModelName(e.target.value)} />
              <div>
                <label className="mb-1.5 block text-xs font-medium">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="MOTORCYCLE">Motorcycle</option>
                  <option value="SCOOTER">Scooter</option>
                  <option value="ELECTRIC_TWO_WHEELER">Electric Two-Wheeler</option>
                </select>
              </div>
              <Input label="Engine Capacity (cc)" type="number" min="0" value={engineCc} onChange={(e) => setEngineCc(e.target.value)} />
              <div className="sm:col-span-2">
                <Button type="button" size="sm" onClick={() => createModelMut.mutate()} disabled={createModelMut.isPending}>
                  {createModelMut.isPending ? 'Saving...' : 'Save Model Entry'}
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Bike Name *"
              placeholder="e.g. Yamaha YZF R15 V3"
              error={errors.bike_name?.message}
              {...register('bike_name')}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Manufacturer &amp; Model *</label>
              <select
                {...register('model_id')}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select manufacturer &amp; model...</option>
                {modelsQuery.data?.bike_models.map((m: BikeModel) => (
                  <option key={m.id} value={m.id}>
                    {m.manufacturer} {m.model_name} ({m.engine_capacity}cc)
                  </option>
                ))}
              </select>
              {errors.model_id && <p className="text-xs text-destructive">{errors.model_id.message}</p>}
            </div>

            <Input label="Variant *" placeholder="e.g. Racing Blue" error={errors.variant?.message} {...register('variant')} />
            <Input label="Colour *" placeholder="e.g. Metallic Blue" error={errors.colour?.message} {...register('colour')} />
            <Input label="Model Year *" type="number" min="1980" max={MAX_YEAR} placeholder="2024" error={errors.manufacturing_year?.message} {...register('manufacturing_year')} />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Emission Standard *</label>
              <select
                {...register('emission_standard')}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="BS6">BS6</option>
                <option value="BS4">BS4</option>
                <option value="BS3">BS3</option>
                <option value="EV">EV (Electric)</option>
              </select>
              {errors.emission_standard && <p className="text-xs text-destructive">{errors.emission_standard.message}</p>}
            </div>
            <Input
              label="Engine Capacity"
              disabled
              value={selectedModel ? `${selectedModel.engine_capacity} cc` : 'Select model above'}
            />
            <Input label="Listing Price (INR) *" type="number" min="1" step="1" placeholder="125000" error={errors.listing_price?.message} {...register('listing_price')} />
            <Input
              label="Contact Phone *"
              type="tel"
              placeholder="e.g. 9876543210"
              helperText="Auto-filled from your dealership profile; editable for this listing."
              error={errors.contact_phone?.message}
              {...register('contact_phone')}
            />
            <Input
              label="Registration Number"
              placeholder="e.g. TN01AB1234 (optional)"
              error={errors.registration_number?.message}
              {...register('registration_number')}
            />
            <Input
              label="Chassis Number"
              placeholder="e.g. ME4KC201... (optional)"
              error={errors.chassis_number?.message}
              {...register('chassis_number')}
            />
            <Input
              label="Engine Number"
              placeholder="e.g. KC20E104... (optional)"
              error={errors.engine_number?.message}
              {...register('engine_number')}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium">Description</label>
            <textarea
              rows={2}
              placeholder="Condition notes, service records, accessories..."
              {...register('description')}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
        </Card>

        {/* Section 2: Auto-Populated Dealer Information */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="text-sm font-semibold">Section 2 — Dealer Information (Auto-Populated)</h2>
            <Link to="/settings" className="text-xs text-accent hover:underline">
              Edit in Settings
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input label="Dealer Phone" disabled value={dealer?.phone || ''} />
            <Input label="Dealer Shop Name" disabled value={dealer?.dealership_name || ''} />
            <Input label="Dealer Location" disabled value={dealer ? `${dealer.city}, ${dealer.state}` : ''} />
          </div>
        </Card>

        {/* Section 3: Four-Side Image Uploader (2x2 Grid) */}
        <Card className="p-5 space-y-4">
          <div className="border-b pb-3">
            <h2 className="text-sm font-semibold">Section 3 — Upload 4-Side Images (FRONT, BACK, LEFT, RIGHT) *</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              All four photographs are required before publishing. PNG, JPG, or WEBP up to 5 MB each.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SIDES.map(({ key, label }) => {
              const file = sideFiles[key]
              const err = sideErrors[key]
              return (
                <div key={key} className="space-y-1.5">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      handleSideFile(key, e.dataTransfer.files?.[0])
                    }}
                    className={`relative flex h-44 flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed transition-colors ${
                      err ? 'border-destructive bg-destructive/5' : 'border-input bg-muted/30 hover:bg-muted/50'
                    }`}
                  >
                    {file ? (
                      <>
                        <img
                          src={URL.createObjectURL(file)}
                          alt={label}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded bg-background/90 px-2 py-0.5 text-[10px] font-semibold">
                          {label}
                        </span>
                        <div className="absolute right-2 top-2 flex gap-1">
                          <label
                            title="Replace image"
                            className="cursor-pointer rounded-md bg-background/90 p-1.5 text-foreground shadow hover:bg-background"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => handleSideFile(key, e.target.files?.[0])}
                            />
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove ${label}`}
                            onClick={() => setSideFiles((prev) => ({ ...prev, [key]: undefined }))}
                            className="rounded-md bg-background/90 p-1.5 text-destructive shadow hover:bg-background"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-4 text-center">
                        <Camera className="h-6 w-6 text-muted-foreground" />
                        <span className="mt-2 text-xs font-semibold text-foreground">{label}</span>
                        <span className="mt-0.5 text-[11px] text-muted-foreground">Click or drag &amp; drop</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => handleSideFile(key, e.target.files?.[0])}
                        />
                      </label>
                    )}
                  </div>
                  {err && <p className="text-xs text-destructive">{err}</p>}
                </div>
              )
            })}
          </div>
        </Card>

        {uploadProgress && (
          <div className="rounded-md border bg-muted/50 px-4 py-2.5 text-xs font-medium text-foreground">
            {uploadProgress}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button type="button" variant="secondary" onClick={() => navigate('/inventory')} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={handleSubmit((v) => submitListing(v, true))}
          >
            Save as Draft
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Uploading Inventory...' : 'Upload & Publish Inventory'}
          </Button>
        </div>
      </form>
    </div>
  )
}
