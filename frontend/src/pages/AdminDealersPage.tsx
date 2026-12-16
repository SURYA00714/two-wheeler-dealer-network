import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ColumnDef } from '@tanstack/react-table'
import { toast } from 'sonner'
import { adminApi, analyticsApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Dealer } from '@/types/api'

interface AuditLogItem {
  id: number
  actor_id: number | null
  action: string
  entity_type: string
  entity_id: number | null
  timestamp: string
}

export function AdminDealersPage({ defaultTab = 'overview' }: { defaultTab?: 'overview' | 'pending' | 'all' | 'audit' }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [tab, setTab] = useState(defaultTab)
  const [search, setSearch] = useState('')

  useEffect(() => {
    setTab(defaultTab)
  }, [defaultTab])

  const handleTabChange = (next: 'overview' | 'pending' | 'all' | 'audit') => {
    setTab(next)
    if (next === 'overview') navigate('/admin')
    else if (next === 'audit') navigate('/admin/audit-logs')
    else if (next === 'pending') navigate('/admin/dealers')
  }

  const dashQuery = useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: analyticsApi.dashboard,
    enabled: tab === 'overview',
  })
  const pendingQuery = useQuery({
    queryKey: ['admin', 'pending'],
    queryFn: adminApi.pendingDealers,
    enabled: tab === 'overview' || tab === 'pending',
  })
  const allQuery = useQuery({
    queryKey: ['admin', 'all', search],
    queryFn: () => adminApi.allDealers(search),
    enabled: tab === 'overview' || tab === 'all',
  })
  const auditQuery = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: adminApi.auditLogs,
    enabled: tab === 'audit',
  })

  const verifyMut = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'VERIFIED' | 'REJECTED' }) => adminApi.verifyDealer(id, decision),
    onSuccess: (_, v) => {
      toast.success(`Dealership ${v.decision.toLowerCase()}`)
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Action failed'),
  })

  const suspendMut = useMutation({
    mutationFn: ({ id, account_status }: { id: number; account_status: 'ACTIVE' | 'SUSPENDED' }) =>
      adminApi.suspendDealer(id, account_status),
    onSuccess: (_, v) => {
      toast.success(`Account ${v.account_status.toLowerCase()}`)
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Action failed'),
  })

  const dealerColumns = useMemo<ColumnDef<Dealer, unknown>[]>(
    () => [
      { accessorKey: 'dealer_id', header: 'Dealer ID', cell: ({ row }) => <span className="font-mono text-xs">{row.original.dealer_id}</span> },
      {
        accessorKey: 'dealership_name',
        header: 'Dealership',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.dealership_name}</p>
            <p className="text-xs text-muted-foreground">{row.original.city}, {row.original.state}</p>
          </div>
        ),
      },
      { accessorKey: 'email', header: 'Email' },
      {
        accessorKey: 'verification_status',
        header: 'Verification',
        cell: ({ row }) => <Badge variant={statusVariant(row.original.verification_status)}>{row.original.verification_status}</Badge>,
      },
      {
        accessorKey: 'account_status',
        header: 'Account',
        cell: ({ row }) => <Badge variant={statusVariant(row.original.account_status || 'ACTIVE')}>{row.original.account_status || 'ACTIVE'}</Badge>,
      },
      {
        id: 'actions',
        header: 'Controls',
        enableSorting: false,
        cell: ({ row }) => {
          const d = row.original
          return (
            <div className="flex items-center gap-1.5">
              {d.verification_status !== 'VERIFIED' && (
                <Button size="sm" onClick={() => verifyMut.mutate({ id: d.id, decision: 'VERIFIED' })}>Verify</Button>
              )}
              {d.verification_status === 'PENDING' && (
                <Button size="sm" variant="danger" onClick={() => verifyMut.mutate({ id: d.id, decision: 'REJECTED' })}>Reject</Button>
              )}
              {d.account_status === 'ACTIVE' ? (
                <Button size="sm" variant="secondary" onClick={() => suspendMut.mutate({ id: d.id, account_status: 'SUSPENDED' })}>Suspend</Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => suspendMut.mutate({ id: d.id, account_status: 'ACTIVE' })}>Reactivate</Button>
              )}
            </div>
          )
        },
      },
    ],
    [suspendMut, verifyMut]
  )

  const auditColumns = useMemo<ColumnDef<AuditLogItem, unknown>[]>(
    () => [
      { accessorKey: 'timestamp', header: 'Timestamp', cell: ({ row }) => <span className="text-xs text-muted-foreground">{new Date(row.original.timestamp).toLocaleString()}</span> },
      { accessorKey: 'action', header: 'Action', cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.action}</span> },
      { id: 'entity', header: 'Entity', cell: ({ row }) => `${row.original.entity_type} #${row.original.entity_id ?? '—'}` },
      { accessorKey: 'actor_id', header: 'Actor ID', cell: ({ row }) => <span className="font-mono text-xs">{row.original.actor_id ?? 'SYSTEM'}</span> },
    ],
    []
  )

  const allDealers = allQuery.data?.dealers ?? []
  const verifiedCount = allDealers.filter((d) => d.verification_status === 'VERIFIED').length
  const suspendedCount = allDealers.filter((d) => d.account_status === 'SUSPENDED').length

  return (
    <div className="space-y-5">
      <PageHeader title="Administration" description="Single Super Admin governance for dealership verification, suspensions, and audit logs." />

      <Tabs value={tab} onValueChange={(v) => handleTabChange(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="overview">System Overview</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingQuery.data?.dealers.length ?? 0})</TabsTrigger>
          <TabsTrigger value="all">All Dealerships</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Card className="p-4"><p className="text-xs text-muted-foreground">Total Dealers</p><p className="mt-1 text-2xl font-semibold">{allDealers.length}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Pending</p><p className="mt-1 text-2xl font-semibold">{pendingQuery.data?.dealers.length ?? 0}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Verified</p><p className="mt-1 text-2xl font-semibold">{verifiedCount}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Suspended</p><p className="mt-1 text-2xl font-semibold">{suspendedCount}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Network Bikes</p><p className="mt-1 text-2xl font-semibold">{dashQuery.data?.network?.total_inventory ?? 0}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Completed Transfers</p><p className="mt-1 text-2xl font-semibold">{dashQuery.data?.network?.completed_transfers ?? 0}</p></Card>
        </div>
      )}

      {tab === 'pending' && (
        pendingQuery.isLoading ? <LoadingState /> : pendingQuery.error ? <ErrorBanner message={(pendingQuery.error as Error).message} /> : (
          <DataTable
            columns={dealerColumns}
            data={pendingQuery.data?.dealers ?? []}
            renderMobileCard={(d) => (
              <Card className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{d.dealership_name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{d.dealer_id}</p>
                  </div>
                  <Badge variant={statusVariant(d.verification_status)}>{d.verification_status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{d.city}, {d.state} • {d.email}</p>
                <div className="flex gap-2 border-t pt-2.5">
                  <Button size="sm" onClick={() => verifyMut.mutate({ id: d.id, decision: 'VERIFIED' })}>Verify</Button>
                  <Button size="sm" variant="danger" onClick={() => verifyMut.mutate({ id: d.id, decision: 'REJECTED' })}>Reject</Button>
                </div>
              </Card>
            )}
          />
        )
      )}

      {tab === 'all' && (
        <div className="space-y-4">
          <Card className="p-3">
            <Input placeholder="Search dealership name, DLR-ID, or city..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </Card>
          {allQuery.isLoading ? <LoadingState /> : allQuery.error ? <ErrorBanner message={(allQuery.error as Error).message} /> : (
            <DataTable
              columns={dealerColumns}
              data={allDealers}
              renderMobileCard={(d) => (
                <Card className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{d.dealership_name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{d.dealer_id}</p>
                    </div>
                    <Badge variant={statusVariant(d.account_status || 'ACTIVE')}>{d.account_status || 'ACTIVE'}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{d.city}, {d.state} • {d.verification_status}</p>
                  <div className="flex flex-wrap gap-2 border-t pt-2.5">
                    {d.verification_status !== 'VERIFIED' && (
                      <Button size="sm" onClick={() => verifyMut.mutate({ id: d.id, decision: 'VERIFIED' })}>Verify</Button>
                    )}
                    {d.account_status === 'ACTIVE' ? (
                      <Button size="sm" variant="secondary" onClick={() => suspendMut.mutate({ id: d.id, account_status: 'SUSPENDED' })}>Suspend</Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => suspendMut.mutate({ id: d.id, account_status: 'ACTIVE' })}>Reactivate</Button>
                    )}
                  </div>
                </Card>
              )}
            />
          )}
        </div>
      )}

      {tab === 'audit' && (
        auditQuery.isLoading ? <LoadingState /> : auditQuery.error ? <ErrorBanner message={(auditQuery.error as Error).message} /> : (
          <DataTable
            columns={auditColumns}
            data={auditQuery.data?.audit_logs ?? []}
            renderMobileCard={(log) => (
              <Card className="p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold">{log.action}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">Actor #{log.actor_id ?? 'SYS'}</span>
                </div>
                <p className="text-xs text-muted-foreground">{log.entity_type} #{log.entity_id ?? '—'}</p>
                <p className="text-[11px] text-muted-foreground">{new Date(log.timestamp).toLocaleString()}</p>
              </Card>
            )}
          />
        )
      )}
    </div>
  )
}
