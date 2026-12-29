import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { CheckCircle2, Copy, KeyRound, Loader2, RefreshCw, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { apiRequest } from '@/services/api'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export const Route = createFileRoute('/_authenticated/reset-requests')({
  component: ResetRequestsPage,
})

interface ResetRequestRow {
  id: number
  requestCode: string
  principalType: string
  email: string
  name: string | null
  tenantId: string | null
  reason: string
  status: string
  expiresAt: string | null
  createdAt: string
  usedAt: string | null
}

function ResetRequestsPage() {
  const [rows, setRows] = useState<ResetRequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [issuedCode, setIssuedCode] = useState<{ code: string; email: string; ttl: number } | null>(null)

  const load = async () => {
    try {
      setLoading(true)
      const res = await apiRequest<{ success: boolean; requests: ResetRequestRow[] }>(
        '/admin/password-reset-requests'
      )
      setRows(res.requests || [])
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load reset requests.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleApprove = async (row: ResetRequestRow) => {
    setBusyId(row.id)
    try {
      const res = await apiRequest<{ success: boolean; resetCode: string; expiresInMinutes: number }>(
        `/admin/password-reset-requests/${row.id}/approve`,
        { method: 'POST' }
      )
      setIssuedCode({ code: res.resetCode, email: row.email, ttl: res.expiresInMinutes })
      toast.success(`Approval code generated for ${row.email}`)
      load()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to approve request.')
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async (row: ResetRequestRow) => {
    setBusyId(row.id)
    try {
      await apiRequest(`/admin/password-reset-requests/${row.id}/reject`, { method: 'POST' })
      toast.success('Request rejected.')
      load()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to reject request.')
    } finally {
      setBusyId(null)
    }
  }

  const statusBadge = (status: string) => {
    if (status === 'PENDING') return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
    if (status === 'APPROVED') return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    if (status === 'USED') return 'border-border bg-secondary text-muted-foreground'
    return 'border-destructive/30 bg-destructive/10 text-destructive'
  }

  return (
    <>
      <Header>
        <Search />
        <div className="ml-auto flex items-center space-x-4">
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
                <KeyRound className="h-7 w-7 text-primary" /> Password Reset Requests
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Approve University Admin password reset requests and share a single-use 15-minute reset code securely.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          <Card className="border-border overflow-hidden">
            {loading ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading requests...
              </div>
            ) : rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No password reset requests at the moment.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-secondary/60 border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="p-3.5">Ref</th>
                      <th className="p-3.5">Account</th>
                      <th className="p-3.5">Reason</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5">Requested</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t border-border">
                        <td className="p-3.5 font-mono text-xs font-semibold">{r.requestCode}</td>
                        <td className="p-3.5">
                          <div className="font-semibold text-foreground">{r.name || r.email}</div>
                          <div className="text-xs text-muted-foreground">{r.email}</div>
                        </td>
                        <td className="p-3.5 text-xs text-muted-foreground max-w-xs truncate">
                          {r.reason || '—'}
                        </td>
                        <td className="p-3.5">
                          <Badge variant="outline" className={`text-[10px] font-semibold ${statusBadge(r.status)}`}>
                            {r.status}
                          </Badge>
                        </td>
                        <td className="p-3.5 text-xs text-muted-foreground">
                          {new Date(r.createdAt).toLocaleString()}
                        </td>
                        <td className="p-3.5 text-right">
                          {r.status === 'PENDING' || r.status === 'APPROVED' ? (
                            <div className="inline-flex gap-2">
                              <Button
                                size="sm"
                                className="h-7 text-xs"
                                disabled={busyId === r.id}
                                onClick={() => handleApprove(r)}
                              >
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                {r.status === 'APPROVED' ? 'Reissue Code' : 'Approve'}
                              </Button>
                              {r.status === 'PENDING' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs text-destructive"
                                  disabled={busyId === r.id}
                                  onClick={() => handleReject(r)}
                                >
                                  <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                                </Button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </Main>

      <Dialog open={Boolean(issuedCode)} onOpenChange={(o) => { if (!o) setIssuedCode(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>One-Time Approval Reset Code</DialogTitle>
            <DialogDescription>
              Share this code directly with <strong>{issuedCode?.email}</strong>. It expires in {issuedCode?.ttl} minutes and can be used only once on the Forgot Password screen under <strong>Approval → Use Approval Code</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <span className="font-mono text-2xl font-bold tracking-wider text-primary">
              {issuedCode?.code}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                if (!issuedCode) return
                navigator.clipboard.writeText(issuedCode.code).then(() => toast.success('Reset code copied!'))
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setIssuedCode(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
