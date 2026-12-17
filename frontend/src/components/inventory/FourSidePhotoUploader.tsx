import { useEffect, useState } from 'react'
import { Camera, RefreshCw, UploadCloud, X } from 'lucide-react'
import type { ImageSide } from '@/types/api'

export const VEHICLE_PHOTO_SIDES: { key: ImageSide; label: string }[] = [
  { key: 'FRONT', label: 'FRONT SIDE' },
  { key: 'BACK', label: 'BACK SIDE' },
  { key: 'LEFT', label: 'LEFT SIDE' },
  { key: 'RIGHT', label: 'RIGHT SIDE' },
]

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function validateVehiclePhoto(file: File): string | null {
  if (!PHOTO_ALLOWED_TYPES.includes(file.type)) return 'Use PNG, JPG, or WEBP'
  if (file.size > PHOTO_MAX_BYTES) return 'Max 5 MB per photo'
  return null
}

function FilePreviewImg({ file, alt }: { file: File; alt: string }) {
  const [url, setUrl] = useState<string>('')
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  if (!url) return null
  return <img src={url} alt={alt} className="h-full w-full object-cover" />
}

interface FourSidePhotoUploaderProps {
  sideFiles: Partial<Record<ImageSide, File>>
  onChangeSideFile: (side: ImageSide, file: File | undefined) => void
  onBulkFiles: (files: FileList | File[]) => void
  sideErrors?: Partial<Record<ImageSide, string>>
  existingUrls?: Partial<Record<ImageSide, string>>
}

export function FourSidePhotoUploader({
  sideFiles,
  onChangeSideFile,
  onBulkFiles,
  sideErrors = {},
  existingUrls = {},
}: FourSidePhotoUploaderProps) {
  const [dragOverBulk, setDragOverBulk] = useState(false)

  return (
    <div className="space-y-4">
      {/* Unified multi-file uploader for all 4 photos at once */}
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragOverBulk(true)
        }}
        onDragLeave={() => setDragOverBulk(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOverBulk(false)
          if (e.dataTransfer.files?.length) onBulkFiles(e.dataTransfer.files)
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
          dragOverBulk
            ? 'border-primary bg-primary/5'
            : 'border-input bg-muted/30 hover:border-primary/60 hover:bg-muted/50'
        }`}
      >
        <UploadCloud className="h-7 w-7 text-muted-foreground" />
        <span className="mt-2 text-sm font-medium text-foreground">
          Select or drop all vehicle photos at once (up to 4)
        </span>
        <span className="mt-0.5 text-xs text-muted-foreground">
          Auto-assigns to Front, Back, Left, and Right slots • PNG, JPG, or WEBP up to 5 MB each
        </span>
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onBulkFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </label>

      {/* 2x2 preview & individual slot override grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {VEHICLE_PHOTO_SIDES.map(({ key, label }) => {
          const file = sideFiles[key]
          const existingUrl = existingUrls[key]
          const err = sideErrors[key]
          const hasPreview = Boolean(file || existingUrl)

          return (
            <div key={key} className="space-y-1.5">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  onChangeSideFile(key, e.dataTransfer.files?.[0])
                }}
                className={`relative flex h-40 flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed transition-colors ${
                  err ? 'border-destructive bg-destructive/5' : 'border-input bg-muted/20 hover:bg-muted/40'
                }`}
              >
                {hasPreview ? (
                  <>
                    {file ? (
                      <FilePreviewImg file={file} alt={label} />
                    ) : (
                      <img src={existingUrl} alt={label} className="h-full w-full object-cover" />
                    )}
                    <span className="absolute left-2 top-2 rounded bg-background/90 px-2 py-0.5 text-[10px] font-semibold">
                      {label}
                    </span>
                    <div className="absolute right-2 top-2 flex gap-1">
                      <label
                        title={`Replace ${label}`}
                        className="cursor-pointer rounded-md bg-background/90 p-1.5 text-foreground shadow hover:bg-background"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            onChangeSideFile(key, e.target.files?.[0])
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {file && (
                        <button
                          type="button"
                          aria-label={`Remove ${label}`}
                          onClick={() => onChangeSideFile(key, undefined)}
                          className="rounded-md bg-background/90 p-1.5 text-destructive shadow hover:bg-background"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-4 text-center">
                    <Camera className="h-5 w-5 text-muted-foreground" />
                    <span className="mt-1.5 text-xs font-semibold text-foreground">{label}</span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground">Optional single-slot override</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        onChangeSideFile(key, e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                )}
              </div>
              {err && <p className="text-xs text-destructive">{err}</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
