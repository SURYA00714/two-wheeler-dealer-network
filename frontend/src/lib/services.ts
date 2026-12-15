import { apiFetch } from '@/lib/api'
import type { Bike, BikeModel, Dealer, Inquiry, PaginationMeta, TransferRequest } from '@/types/api'

export const authApi = {
  login: (dealer_id: string, password: string) =>
    apiFetch<{ access_token: string; dealer: Dealer }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ dealer_id, password }),
    }),
  register: (payload: Record<string, unknown>) =>
    apiFetch<{ dealer: Dealer }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({}) }),
  me: () => apiFetch<{ dealer: Dealer }>('/auth/me'),
}

export const dealerApi = {
  me: () => apiFetch<{ dealer: Dealer }>('/dealers/me'),
  updateMe: (payload: Record<string, unknown>) =>
    apiFetch<{ dealer: Dealer }>('/dealers/me', { method: 'PUT', body: JSON.stringify(payload) }),
  list: (params: string) =>
    apiFetch<{ dealers: Dealer[]; pagination: PaginationMeta }>(`/dealers${params ? `?${params}` : ''}`),
  get: (id: number | string) => apiFetch<{ dealer: Dealer }>(`/dealers/${id}`),
}

export const inventoryApi = {
  listModels: () => apiFetch<{ bike_models: BikeModel[] }>('/bike-models?per_page=100'),
  createModel: (payload: Record<string, unknown>) =>
    apiFetch<{ bike_model: BikeModel }>('/bike-models', { method: 'POST', body: JSON.stringify(payload) }),
  listBikes: (params: string) =>
    apiFetch<{ bikes: Bike[]; pagination: PaginationMeta }>(`/bikes?${params}`),
  getBike: (id: number | string) => apiFetch<{ bike: Bike }>(`/bikes/${id}`),
  createBike: (payload: Record<string, unknown>) =>
    apiFetch<{ bike: Bike }>('/bikes', { method: 'POST', body: JSON.stringify(payload) }),
  updateBike: (id: number | string, payload: Record<string, unknown>) =>
    apiFetch<{ bike: Bike }>(`/bikes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  archiveBike: (id: number | string) => apiFetch<{ bike: Bike }>(`/bikes/${id}`, { method: 'DELETE' }),
  uploadPhotos: (id: number | string, formData: FormData) =>
    apiFetch(`/bikes/${id}/photos`, { method: 'POST', body: formData }),
  deletePhoto: (id: number | string, side: string) =>
    apiFetch(`/bikes/${id}/photos/${side}`, { method: 'DELETE' }),
  publishBike: (id: number | string) =>
    apiFetch<{ bike: Bike }>(`/bikes/${id}/publish`, { method: 'POST' }),
}

export const inquiryApi = {
  list: (params: string) =>
    apiFetch<{ inquiries: Inquiry[]; pagination: PaginationMeta }>(`/inquiries${params ? `?${params}` : ''}`),
  create: (bike_id: number, message: string) =>
    apiFetch<{ inquiry: Inquiry }>('/inquiries', { method: 'POST', body: JSON.stringify({ bike_id, message }) }),
  respond: (id: number, action: string, reply_message?: string) =>
    apiFetch<{ inquiry: Inquiry }>(`/inquiries/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action, reply_message }),
    }),
}

export const transferApi = {
  list: (params: string) =>
    apiFetch<{ transfers: TransferRequest[]; pagination: PaginationMeta }>(`/transfers${params ? `?${params}` : ''}`),
  get: (id: number | string) => apiFetch<{ transfer: TransferRequest }>(`/transfers/${id}`),
  create: (bike_id: number, proposed_price: string, request_notes?: string | null) =>
    apiFetch<{ transfer: TransferRequest }>('/transfers', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': `tr-create-${bike_id}-${Date.now()}` },
      body: JSON.stringify({ bike_id, proposed_price, request_notes }),
    }),
  action: (id: number | string, act: string, notes?: string | null) =>
    apiFetch<{ transfer: TransferRequest }>(`/transfers/${id}/${act}`, {
      method: 'POST',
      headers: { 'X-Idempotency-Key': `tr-${id}-${act}-${Date.now()}` },
      body: JSON.stringify({ notes: notes || null }),
    }),
}

export const analyticsApi = {
  dashboard: () => apiFetch<any>('/analytics/dashboard'),
  inventory: () => apiFetch<any>('/analytics/inventory'),
  transfers: () => apiFetch<any>('/analytics/transfers'),
  matchBikes: (criteria: Record<string, unknown>) =>
    apiFetch<{ matches: any[] }>('/matching/bikes', { method: 'POST', body: JSON.stringify(criteria) }),
  pricingSuggestion: (bikeId: number | string) => apiFetch<any>(`/matching/pricing-suggestion/${bikeId}`),
}

export const adminApi = {
  pendingDealers: () => apiFetch<{ dealers: Dealer[] }>('/admin/dealers/pending'),
  allDealers: (q?: string) =>
    apiFetch<{ dealers: Dealer[] }>(`/admin/dealers${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  verifyDealer: (id: number, decision: 'VERIFIED' | 'REJECTED') =>
    apiFetch(`/admin/dealers/${id}/verify`, { method: 'POST', body: JSON.stringify({ decision }) }),
  suspendDealer: (id: number, account_status: 'ACTIVE' | 'SUSPENDED') =>
    apiFetch(`/admin/dealers/${id}/suspend`, { method: 'POST', body: JSON.stringify({ account_status }) }),
  auditLogs: () => apiFetch<{ audit_logs: any[] }>('/admin/audit-logs?per_page=50'),
  resolveDispute: (id: number | string, resolution: 'COMPLETE' | 'REVERT', notes?: string | null) =>
    apiFetch(`/admin/transfers/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, notes: notes || null }),
    }),
}
