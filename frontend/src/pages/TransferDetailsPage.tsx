import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { adminApi, transferApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'

const STAGES = ['REQUESTED', 'APPROVED', 'IN_TRANSIT', 'COMPLETED'] as const

export function TransferDetailsPage() {
  const { id } = useParams()
  const { dealer } = useAuth()
  const qc = useQueryClient()
  const [notes, setNotes] = useState('')

  const { data, isLoading, error } = useQuery({
    queryKey: ['transfer', id],
    queryFn: () => transferApi.get(id!),
  })

  const actionMut = useMutation({
    mutationFn: (action: 'approve' | 'reject' | 'dispatch' | 'receive' | 'cancel' | 'dispute') =>
      transferApi.action(id!, action, notes || null),
    onSuccess: (_, action) => {
      setNotes('')
      toast.success(`Transfer ${action} completed`)
      qc.invalidateQueries({ queryKey: ['transfer', id] })
      qc.invalidateQueries({ queryKey: ['transfers'] })
      qc.invalidateQueries({ queryKey: ['bikes'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Action failed'),
  })

  const resolveMut = useMutation({
    mutationFn: (resolution: 'COMPLETE' | 'REVERT') => adminApi.resolveDispute(id!, resolution, notes || null),
    onSuccess: (_, resolution) => {
      setNotes('')
      toast.success(`Dispute resolved (${resolution})`)
      qc.invalidateQueries({ queryKey: ['transfer', id] })
      qc.invalidateQueries({ queryKey: ['transfers'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError ? e.message : 'Resolution failed'),
  })

  if (isLoading) return <LoadingState text="Loading transfer details..." />
  if (error) return <ErrorBanner message={(error as Error).message} />

  const tr = data!.transfer
  const isSource = dealer?.id === tr.source_dealer_id
  const isDest = dealer?.id === tr.destination_dealer_id
  const isAdmin = dealer?.role === 'SUPER_ADMIN'
  const stageIdx = STAGES.indexOf(tr.status as (typeof STAGES)[number])

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Transfer #${tr.id}`}
        description={`${tr.source_dealer?.dealership_name} (${tr.source_dealer?.dealer_id}) → ${tr.destination_dealer?.dealership_name} (${tr.destination_dealer?.dealer_id})`}
        actions={<Badge variant={statusVariant(tr.status)}>{tr.status}</Badge>}
      />

      {/* Visual Lifecycle Stepper */}
      <Card className="p-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STAGES.map((st, idx) => {
            const reached = stageIdx >= idx
            return (
              <div
                key={st}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                  reached ? 'border-primary/40 bg-primary/5 text-foreground' : 'text-muted-foreground'
                }`}
              >
                <CheckCircle2 className={`h-4 w-4 shrink-0 ${reached ? 'text-emerald-600' : 'opacity-30'}`} />
                <span>{st.replace('_', ' ')}</span>
              </div>
            )
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2 space-y-5">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-xs text-muted-foreground">Vehicle</span>
              <span className="font-medium">
                {tr.bike ? `${tr.bike.model.manufacturer} ${tr.bike.model.model_name} (${tr.bike.variant})` : `Bike #${tr.bike_id}`}
              </span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Proposed Price</span>
              <span className="font-mono font-semibold">₹{tr.proposed_price}</span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Request Notes</span>
              <span>{tr.request_notes || '—'}</span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Approval Notes</span>
              <span>{tr.approval_notes || '—'}</span>
            </div>
          </div>

          <div className="border-t pt-4">
            <h2 className="mb-3 text-sm font-semibold">Transition History</h2>
            <div className="space-y-2">
              {tr.history?.map((h) => (
                <div key={h.id} className="flex items-start justify-between rounded-md border bg-muted/40 px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold">
                      {h.previous_status || 'NEW'} → {h.new_status}
                    </span>
                    {h.notes && <p className="mt-0.5 text-muted-foreground">{h.notes}</p>}
                  </div>
                  <span className="text-muted-foreground">{new Date(h.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-4 space-y-3 h-fit">
          <h2 className="text-sm font-semibold">Workflow Actions</h2>
          <Input label="Action Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="space-y-2 pt-1">
            {isSource && tr.status === 'REQUESTED' && (
              <>
                <Button className="w-full" onClick={() => actionMut.mutate('approve')} disabled={actionMut.isPending}>Approve &amp; Reserve</Button>
                <Button className="w-full" variant="danger" onClick={() => actionMut.mutate('reject')} disabled={actionMut.isPending}>Reject Request</Button>
              </>
            )}
            {isDest && tr.status === 'REQUESTED' && (
              <Button className="w-full" variant="secondary" onClick={() => actionMut.mutate('cancel')} disabled={actionMut.isPending}>Cancel Request</Button>
            )}
            {isSource && tr.status === 'APPROVED' && (
              <Button className="w-full" onClick={() => actionMut.mutate('dispatch')} disabled={actionMut.isPending}>Mark Dispatched</Button>
            )}
            {(isSource || isDest) && tr.status === 'APPROVED' && (
              <Button className="w-full" variant="secondary" onClick={() => actionMut.mutate('cancel')} disabled={actionMut.isPending}>Cancel &amp; Release</Button>
            )}
            {isDest && tr.status === 'IN_TRANSIT' && (
              <Button className="w-full" onClick={() => actionMut.mutate('receive')} disabled={actionMut.isPending}>Confirm Receipt &amp; Transfer Ownership</Button>
            )}
            {(isSource || isDest) && tr.status === 'IN_TRANSIT' && (
              <Button className="w-full" variant="danger" onClick={() => actionMut.mutate('dispute')} disabled={actionMut.isPending}>Raise Dispute</Button>
            )}
            {isAdmin && tr.status === 'DISPUTED' && (
              <>
                <Button className="w-full" onClick={() => resolveMut.mutate('COMPLETE')} disabled={resolveMut.isPending}>
                  Admin: Complete to Destination
                </Button>
                <Button className="w-full" variant="danger" onClick={() => resolveMut.mutate('REVERT')} disabled={resolveMut.isPending}>
                  Admin: Revert to Source
                </Button>
              </>
            )}
            {(['COMPLETED', 'REJECTED', 'CANCELLED'].includes(tr.status) || (!isAdmin && tr.status === 'DISPUTED')) && (
              <p className="text-xs text-muted-foreground">
                {tr.status === 'DISPUTED'
                  ? 'Disputed transfers require Super Admin resolution.'
                  : `No further transitions available in status ${tr.status}.`}
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
