export type Role = 'SUPER_ADMIN' | 'VERIFIED_DEALER' | 'PENDING_DEALER'
export type AvailabilityStatus = 'DRAFT' | 'AVAILABLE' | 'RESERVED' | 'IN_TRANSIT' | 'SOLD_OR_REMOVED'
export type ImageSide = 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT'
export type TransferStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'DISPUTED'

export interface Dealer {
  id: number
  dealer_id: string
  dealership_name: string
  owner_name?: string
  email: string
  phone: string
  address?: string
  city: string
  state: string
  postal_code: string
  latitude?: number | null
  longitude?: number | null
  role?: Role
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED'
  account_status?: 'ACTIVE' | 'SUSPENDED'
  created_at?: string
}

export interface BikeModel {
  id: number
  manufacturer: string
  model_name: string
  category: 'MOTORCYCLE' | 'SCOOTER' | 'ELECTRIC_TWO_WHEELER'
  engine_capacity: number
  specifications?: Record<string, unknown> | null
}

export interface BikePhoto {
  id: number
  bike_id: number
  image_url: string
  image_side: ImageSide
  image_type: string
  uploaded_at: string
}

export interface Bike {
  id: number
  dealer_id: number
  model_id: number
  bike_name?: string | null
  variant: string
  colour: string
  manufacturing_year: number
  emission_standard?: string
  contact_phone?: string | null
  chassis_number?: string | null
  engine_number?: string | null
  registration_number?: string | null
  listing_price: string
  availability_status: AvailabilityStatus
  description?: string | null
  created_at: string
  updated_at: string
  model: BikeModel
  dealer: {
    id: number
    dealer_id: string
    dealership_name: string
    city: string
    state: string
    phone?: string
  }
  photos: BikePhoto[]
}

export interface Inquiry {
  id: number
  requesting_dealer_id: number
  supplying_dealer_id: number
  bike_id: number
  message: string
  reply_message?: string | null
  status: 'OPEN' | 'REPLIED' | 'ACCEPTED' | 'REJECTED' | 'CLOSED'
  created_at: string
  updated_at: string
  requesting_dealer?: { dealer_id: string; dealership_name: string; city: string }
  supplying_dealer?: { dealer_id: string; dealership_name: string; city: string }
}

export interface TransferHistoryItem {
  id: number
  transfer_id: number
  previous_status: string | null
  new_status: TransferStatus
  changed_by: number
  notes?: string | null
  timestamp: string
}

export interface TransferRequest {
  id: number
  source_dealer_id: number
  destination_dealer_id: number
  bike_id: number
  proposed_price: string
  status: TransferStatus
  request_notes?: string | null
  approval_notes?: string | null
  created_at: string
  approved_at?: string | null
  dispatched_at?: string | null
  received_at?: string | null
  source_dealer?: { id: number; dealer_id: string; dealership_name: string; city: string }
  destination_dealer?: { id: number; dealer_id: string; dealership_name: string; city: string }
  bike?: Bike
  history?: TransferHistoryItem[]
}

export interface PaginationMeta {
  page: number
  per_page: number
  total: number
  pages: number
  has_next: boolean
  has_prev: boolean
}
