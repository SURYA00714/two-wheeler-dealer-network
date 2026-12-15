import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { BrandLoader } from '@/components/ui/BrandLoader'
import type { Role } from '@/types/api'

export function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode
  roles?: Role[]
}) {
  const { dealer, loading } = useAuth()
  const location = useLocation()

  if (loading) return <BrandLoader fullScreen label="Verifying dealership session..." />
  if (!dealer) return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && dealer.role && !roles.includes(dealer.role)) {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}
