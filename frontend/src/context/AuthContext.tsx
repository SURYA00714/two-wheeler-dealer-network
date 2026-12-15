import React, { createContext, useContext, useEffect, useState } from 'react'
import { apiFetch, setAccessToken } from '@/lib/api'
import type { Dealer } from '@/types/api'

const SESSION_FLAG = 'mg_has_session'

interface AuthContextValue {
  dealer: Dealer | null
  loading: boolean
  login: (dealerId: string, password: string) => Promise<Dealer>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = async () => {
    if (localStorage.getItem(SESSION_FLAG) !== '1') {
      setLoading(false)
      return
    }
    try {
      const res = await apiFetch<{ access_token: string; dealer: Dealer }>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({}),
        skipAuthRefresh: true,
      })
      setAccessToken(res.access_token)
      setDealer(res.dealer)
    } catch {
      localStorage.removeItem(SESSION_FLAG)
      setAccessToken(null)
      setDealer(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [])

  const login = async (dealerId: string, password: string) => {
    const res = await apiFetch<{ access_token: string; dealer: Dealer }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ dealer_id: dealerId, password }),
    })
    localStorage.setItem(SESSION_FLAG, '1')
    setAccessToken(res.access_token)
    setDealer(res.dealer)
    return res.dealer
  }

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({}) })
    } finally {
      localStorage.removeItem(SESSION_FLAG)
      setAccessToken(null)
      setDealer(null)
    }
  }

  return (
    <AuthContext.Provider value={{ dealer, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
