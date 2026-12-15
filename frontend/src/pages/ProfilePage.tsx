import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { dealerApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'

export function ProfilePage() {
  const { refreshUser, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  const [dealershipName, setDealershipName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [postalCode, setPostalCode] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['dealers', 'me'],
    queryFn: dealerApi.me,
  })

  useEffect(() => {
    if (data?.dealer) {
      setDealershipName(data.dealer.dealership_name)
      setOwnerName(data.dealer.owner_name || '')
      setPhone(data.dealer.phone)
      setAddress(data.dealer.address || '')
      setCity(data.dealer.city)
      setState(data.dealer.state)
      setPostalCode(data.dealer.postal_code)
    }
  }, [data])

  const saveMut = useMutation({
    mutationFn: () =>
      dealerApi.updateMe({
        dealership_name: dealershipName,
        owner_name: ownerName,
        phone,
        address,
        city,
        state,
        postal_code: postalCode,
      }),
    onSuccess: async () => {
      setError(null)
      await refreshUser()
      toast.success('Settings saved')
    },
    onError: (e) => setError(e instanceof ApiClientError ? e.message : 'Failed to update profile.'),
  })

  if (isLoading) return <LoadingState text="Loading settings..." />
  const d = data?.dealer

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Settings"
        description="Manage dealership profile, contact details, appearance, and active session."
        actions={
          d && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{d.dealer_id}</span>
              <Badge variant={statusVariant(d.verification_status)}>{d.verification_status}</Badge>
            </div>
          )
        }
      />

      {error && <ErrorBanner message={error} />}

      <Card className="p-6">
        <h2 className="mb-4 border-b pb-3 text-sm font-semibold">Dealership Profile &amp; Contact Details</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            saveMut.mutate()
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <Input label="Dealership Name" required value={dealershipName} onChange={(e) => setDealershipName(e.target.value)} />
          <Input label="Owner Name" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
          <Input label="Email (read-only)" disabled value={d?.email || ''} />
          <Input label="Phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="sm:col-span-2">
            <Input label="Address" required value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <Input label="City" required value={city} onChange={(e) => setCity(e.target.value)} />
          <Input label="State" required value={state} onChange={(e) => setState(e.target.value)} />
          <Input label="Postal Code" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Theme Preference</h3>
            <p className="text-xs text-muted-foreground">Current: {theme === 'dark' ? 'Dark' : 'Light'} mode</p>
          </div>
          <Button size="sm" variant="secondary" onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Session Management</h3>
            <p className="text-xs text-muted-foreground">Revoke refresh token on this device</p>
          </div>
          <Button
            size="sm"
            variant="danger"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            Sign Out
          </Button>
        </Card>
      </div>
    </div>
  )
}
