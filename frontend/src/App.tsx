import { Suspense, lazy } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { Layout } from '@/components/Layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { BrandLoader } from '@/components/ui/BrandLoader'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'

const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const MyInventoryPage = lazy(() => import('@/pages/MyInventoryPage').then((m) => ({ default: m.MyInventoryPage })))
const AddVehiclePage = lazy(() => import('@/pages/AddVehiclePage').then((m) => ({ default: m.AddVehiclePage })))
const EditVehiclePage = lazy(() => import('@/pages/EditVehiclePage').then((m) => ({ default: m.EditVehiclePage })))
const VehicleDetailsPage = lazy(() => import('@/pages/VehicleDetailsPage').then((m) => ({ default: m.VehicleDetailsPage })))
const NetworkInventoryPage = lazy(() => import('@/pages/NetworkInventoryPage').then((m) => ({ default: m.NetworkInventoryPage })))
const DealerDirectoryPage = lazy(() => import('@/pages/DealerDirectoryPage').then((m) => ({ default: m.DealerDirectoryPage })))
const InquiriesPage = lazy(() => import('@/pages/InquiriesPage').then((m) => ({ default: m.InquiriesPage })))
const TransfersPage = lazy(() => import('@/pages/TransfersPage').then((m) => ({ default: m.TransfersPage })))
const TransferDetailsPage = lazy(() => import('@/pages/TransferDetailsPage').then((m) => ({ default: m.TransferDetailsPage })))
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })))
const AdminDealersPage = lazy(() => import('@/pages/AdminDealersPage').then((m) => ({ default: m.AdminDealersPage })))
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Suspense fallback={<BrandLoader fullScreen label="Loading DealerOS module..." />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <Layout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />

                  <Route
                    path="/inventory"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <MyInventoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/inventory/new"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <AddVehiclePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/inventory/:id"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER', 'SUPER_ADMIN']}>
                        <VehicleDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/inventory/:id/edit"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <EditVehiclePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/network-inventory"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <NetworkInventoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dealers"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <DealerDirectoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/inquiries"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER']}>
                        <InquiriesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transfers"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER', 'SUPER_ADMIN']}>
                        <TransfersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transfers/:id"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER', 'SUPER_ADMIN']}>
                        <TransferDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <ProtectedRoute roles={['VERIFIED_DEALER', 'SUPER_ADMIN']}>
                        <AnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute roles={['SUPER_ADMIN']}>
                        <AdminDealersPage defaultTab="overview" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/dealers"
                    element={
                      <ProtectedRoute roles={['SUPER_ADMIN']}>
                        <AdminDealersPage defaultTab="pending" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/audit-logs"
                    element={
                      <ProtectedRoute roles={['SUPER_ADMIN']}>
                        <AdminDealersPage defaultTab="audit" />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/settings" element={<ProfilePage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster richColors position="bottom-right" />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}

export default App
