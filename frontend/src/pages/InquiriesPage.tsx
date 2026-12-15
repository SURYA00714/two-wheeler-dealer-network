import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { inquiryApi } from '@/lib/services'
import { ApiClientError } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable } from '@/components/data-table/DataTable'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge, Button, Card, ErrorBanner, Input, LoadingState, statusVariant } from '@/components/ui/Primitives'
import type { Inquiry } from '@/types/api'

export function InquiriesPage() {
  const { dealer } = useAuth()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'received' | 'sent' | 'REPLIED' | 'CLOSED'>('received')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Inquiry | null>(null)
  const [replyText, setReplyText] = useState('')

  const qs = new URLSearchParams({
    page: String(page),
    per_page: '15',
    ...(tab === 'received' || tab === 'sent' ? { direction: tab } : { direction: 'all', status: tab }),
  }).toString()

  const { data, isLoading, error } = useQuery({
    queryKey: ['inquiries', qs],
    queryFn: () => inquiryApi.list(qs),
  })

  const respondMut = useMutation({
    mutationFn: ({ id, action, reply_message }: { id: number; action: string; reply_message?: string }) => {
      if (action === 'REPLY' && (!reply_message || !reply_message.trim())) {
        throw new Error('Reply message is required.')
      }
      return inquiryApi.respond(id, action, reply_message)
    },
    onSuccess: () => {
      toast.success('Inquiry updated')
      setSelected(null)
      setReplyText('')
      qc.invalidateQueries({ queryKey: ['inquiries'] })
    },
    onError: (e) => toast.error(e instanceof ApiClientError || e instanceof Error ? e.message : 'Action failed'),
  })

  const columns = useMemo<ColumnDef<Inquiry, unknown>[]>(
    () => [
      { accessorKey: 'id', header: 'ID', cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span> },
      {
        accessorKey: 'bike_id',
        header: 'Vehicle',
        cell: ({ row }) => (
          <Link to={`/inventory/${row.original.bike_id}`} className="font-medium text-accent hover:underline">
            Vehicle #{row.original.bike_id}
          </Link>
        ),
      },
      {
        id: 'other_dealer',
        header: 'Counterparty',
        cell: ({ row }) => {
          const inq = row.original
          const isIncoming = inq.supplying_dealer_id === dealer?.id
          return isIncoming ? inq.requesting_dealer?.dealership_name : inq.supplying_dealer?.dealership_name
        },
      },
      {
        accessorKey: 'message',
        header: 'Message',
        cell: ({ row }) => <span className="line-clamp-1 max-w-xs text-xs text-muted-foreground">{row.original.message}</span>,
      },
      {
        accessorKey: 'created_at',
        header: 'Created',
        cell: ({ row }) => <span className="text-xs text-muted-foreground">{new Date(row.original.created_at).toLocaleDateString()}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge variant={statusVariant(row.original.status)}>{row.original.status}</Badge>,
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => (
          <Button size="sm" variant="secondary" onClick={() => { setSelected(row.original); setReplyText('') }}>
            Manage
          </Button>
        ),
      },
    ],
    [dealer?.id]
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Inquiries" description="Communicate with partner dealerships regarding available vehicles." />

      <Tabs value={tab} onValueChange={(v) => { setTab(v as typeof tab); setPage(1) }}>
        <TabsList>
          <TabsTrigger value="received">Received</TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
          <TabsTrigger value="REPLIED">Responded</TabsTrigger>
          <TabsTrigger value="CLOSED">Closed</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <LoadingState text="Loading inquiries..." />
      ) : error ? (
        <ErrorBanner message={(error as Error).message} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.inquiries ?? []}
          pagination={data?.pagination}
          onPageChange={setPage}
          renderMobileCard={(inq) => {
            const isIncoming = inq.supplying_dealer_id === dealer?.id
            const other = isIncoming ? inq.requesting_dealer?.dealership_name : inq.supplying_dealer?.dealership_name
            return (
              <Card className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold">Inquiry #{inq.id}</span>
                  <Badge variant={statusVariant(inq.status)}>{inq.status}</Badge>
                </div>
                <p className="text-xs font-medium">{other || 'Partner Dealer'} • Vehicle #{inq.bike_id}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{inq.message}</p>
                <div className="flex justify-end border-t pt-2">
                  <Button size="sm" variant="secondary" onClick={() => { setSelected(inq); setReplyText('') }}>
                    Manage
                  </Button>
                </div>
              </Card>
            )
          }}
        />
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inquiry #{selected?.id}</DialogTitle>
            <DialogDescription>
              Vehicle #{selected?.bike_id} • Status: {selected?.status}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-3 text-sm">
              <div className="rounded-md border bg-muted/40 p-3">
                <p className="text-xs font-medium text-muted-foreground">Message</p>
                <p className="mt-1">{selected.message}</p>
              </div>
              {selected.reply_message && (
                <div className="rounded-md border bg-muted/40 p-3">
                  <p className="text-xs font-medium text-muted-foreground">Reply</p>
                  <p className="mt-1">{selected.reply_message}</p>
                </div>
              )}
              {selected.status !== 'CLOSED' && selected.supplying_dealer_id === dealer?.id && (
                <Input
                  label="Reply / Notes"
                  placeholder="Enter response to requesting dealer..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
              )}
            </div>
          )}

          <DialogFooter>
            {selected && selected.status !== 'CLOSED' && (
              <>
                {selected.supplying_dealer_id === dealer?.id && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={respondMut.isPending}
                      onClick={() => respondMut.mutate({ id: selected.id, action: 'REPLY', reply_message: replyText })}
                    >
                      Reply
                    </Button>
                    <Button
                      size="sm"
                      disabled={respondMut.isPending}
                      onClick={() => respondMut.mutate({ id: selected.id, action: 'ACCEPT', reply_message: replyText || 'Accepted' })}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={respondMut.isPending}
                      onClick={() => respondMut.mutate({ id: selected.id, action: 'REJECT', reply_message: replyText || 'Rejected' })}
                    >
                      Reject
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={respondMut.isPending}
                  onClick={() => respondMut.mutate({ id: selected.id, action: 'CLOSE' })}
                >
                  Close
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
