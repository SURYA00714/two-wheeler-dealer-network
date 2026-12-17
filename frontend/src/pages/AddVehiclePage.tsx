import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { inventoryApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ErrorBanner, Input } from '@/components/ui/Primitives'
import {
  FourSidePhotoUploader,
  VEHICLE_PHOTO_SIDES,
  validateVehiclePhoto,
} from '@/components/inventory/FourSidePhotoUploader'
import type { BikeModel, ImageSide } from '@/types/api'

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
    const emptySides = VEHICLE_PHOTO_SIDES.map((s) => s.key).filter((k) => !nextFiles[k])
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

  const submitListing = async (values: BikeFormValues, asDraft: boolean) => {
    setServerError(null)
    if (!asDraft) {
      const missing: Partial<Record<ImageSide, string>> = {}
      for (const s of VEHICLE_PHOTO_SIDES) {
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

      const uploadedSides = VEHICLE_PHOTO_SIDES.filter((s) => !!sideFiles[s.key])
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
              <Input label="Manufacturer" placeholder="e.g. Yamaha" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
              <Input label="Model Name" placeholder="e.g. YZF R15 V3" value={modelName} onChange={(e) => setModelName(e.target.value)} />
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
              <Input label="Engine Capacity (cc)" type="number" min="0" placeholder="e.g. 155" value={engineCc} onChange={(e) => setEngineCc(e.target.value)} />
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

          <FourSidePhotoUploader
            sideFiles={sideFiles}
            onChangeSideFile={handleSideFile}
            onBulkFiles={handleBulkFiles}
            sideErrors={sideErrors}
          />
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
