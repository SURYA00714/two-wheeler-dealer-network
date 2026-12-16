function normalizeBaseUrl(raw?: string): string {
  const clean = (raw || 'http://localhost:5000/api/v1').trim().replace(/\/+$/, '')
  return clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`
}

const BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL)

let accessToken: string | null = null
let refreshPromise: Promise<string | null> | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

export class ApiClientError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

async function attemptRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (!res.ok) {
        setAccessToken(null)
        return null
      }
      const data = await res.json()
      setAccessToken(data.access_token)
      return data.access_token as string
    } catch {
      setAccessToken(null)
      return null
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers, ...rest } = options
  const isFormData = rest.body instanceof FormData

  const finalHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(headers as Record<string, string>),
  }
  if (accessToken) {
    finalHeaders['Authorization'] = `Bearer ${accessToken}`
  }

  let res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    credentials: 'include',
  })

  if (res.status === 401 && !skipAuthRefresh && path !== '/auth/login' && path !== '/auth/refresh') {
    const newToken = await attemptRefresh()
    if (newToken) {
      finalHeaders['Authorization'] = `Bearer ${newToken}`
      res = await fetch(`${BASE_URL}${path}`, {
        ...rest,
        headers: finalHeaders,
        credentials: 'include',
      })
    }
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = data?.error
    throw new ApiClientError(
      err?.message || `Request failed (${res.status})`,
      res.status,
      err?.code || 'HTTP_ERROR',
      err?.details
    )
  }

  return data as T
}
