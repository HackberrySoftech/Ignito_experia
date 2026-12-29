import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Printer,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiRequest } from '@/services/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator } from '@/components/ui/input-otp'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface RecoveryStatus {
  totpEnabled: boolean
  totpEnabledAt: string | null
  unusedCodesCount: number
  codesSummary: { hint: string; used: boolean }[]
}

export function AccountRecoveryCard() {
  const [status, setStatus] = useState<RecoveryStatus | null>(null)
  const [loading, setLoading] = useState(true)

  // TOTP Setup
  const [totpOpen, setTotpOpen] = useState(false)
  const [totpSecret, setTotpSecret] = useState('')
  const [totpUri, setTotpUri] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [totpBusy, setTotpBusy] = useState(false)

  // Disable TOTP
  const [disableOpen, setDisableOpen] = useState(false)
  const [disablePassword, setDisablePassword] = useState('')

  // Recovery Codes
  const [regenOpen, setRegenOpen] = useState(false)
  const [regenPassword, setRegenPassword] = useState('')
  const [regenBusy, setRegenBusy] = useState(false)
  const [newCodes, setNewCodes] = useState<string[]>([])
  const [codesModalOpen, setCodesModalOpen] = useState(false)
  const [savedConfirmed, setSavedConfirmed] = useState(false)

  const loadStatus = async () => {
    try {
      setLoading(true)
      const res = await apiRequest<{ success: boolean } & RecoveryStatus>('/admin/recovery/status')
      if (res?.success) {
        setStatus({
          totpEnabled: Boolean(res.totpEnabled),
          totpEnabledAt: res.totpEnabledAt || null,
          unusedCodesCount: Number(res.unusedCodesCount || 0),
          codesSummary: res.codesSummary || [],
        })
      }
    } catch {
      // silent if unauthorized or backend not restarted yet
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStatus()
  }, [])

  const startTotpSetup = async () => {
    setTotpBusy(true)
    try {
      const res = await apiRequest<{ success: boolean; secret: string; otpauthUri: string }>(
        '/admin/recovery/totp/setup',
        { method: 'POST' }
      )
      setTotpSecret(res.secret)
      setTotpUri(res.otpauthUri)
      setTotpCode('')
      setTotpOpen(true)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to start authenticator setup.')
    } finally {
      setTotpBusy(false)
    }
  }

  const confirmTotp = async () => {
    if (totpCode.length < 6) return
    setTotpBusy(true)
    try {
      await apiRequest('/admin/recovery/totp/confirm', {
        method: 'POST',
        body: JSON.stringify({ code: totpCode }),
      })
      toast.success('Authenticator App enabled for password recovery!')
      setTotpOpen(false)
      loadStatus()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Invalid 6-digit code.')
    } finally {
      setTotpBusy(false)
    }
  }

  const disableTotp = async () => {
    setTotpBusy(true)
    try {
      await apiRequest('/admin/recovery/totp/disable', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: disablePassword }),
      })
      toast.success('Authenticator App disabled.')
      setDisableOpen(false)
      setDisablePassword('')
      loadStatus()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not disable Authenticator App.')
    } finally {
      setTotpBusy(false)
    }
  }

  const regenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!regenPassword) {
      toast.error('Please enter your current password.')
      return
    }
    setRegenBusy(true)
    try {
      const res = await apiRequest<{ success: boolean; codes: string[] }>(
        '/admin/recovery/codes/regenerate',
        { method: 'POST', body: JSON.stringify({ currentPassword: regenPassword }) }
      )
      setRegenOpen(false)
      setRegenPassword('')
      setNewCodes(res.codes || [])
      setSavedConfirmed(false)
      setCodesModalOpen(true)
      loadStatus()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not generate recovery codes.')
    } finally {
      setRegenBusy(false)
    }
  }

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied!`))
  }

  const downloadCodes = () => {
    const body = [
      'Ignito Experia — Owner One-Time Recovery Codes',
      'Keep these offline in a safe place. Each code works only once.',
      '',
      ...newCodes,
    ].join('\n')
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ignito-owner-recovery-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const printCodes = () => {
    const win = window.open('', '_blank', 'width=520,height=600')
    if (!win) return
    win.document.write(
      `<html><head><title>Recovery Codes</title></head><body style="font-family:sans-serif;padding:24px;"><h2>Ignito Experia — Owner Recovery Codes</h2><p>Each code works once for Forgot Password recovery.</p><pre style="font-size:16px;line-height:2;background:#f8fafc;padding:16px;border-radius:8px;">${newCodes.join('\n')}</pre></body></html>`
    )
    win.document.close()
    win.print()
  }

  return (
    <>
      <Card className="border-border shadow-sm max-w-4xl">
        <CardHeader className="border-b border-border/50 pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Account Recovery (No Email / SMS Required)
          </CardTitle>
          <CardDescription>
            Configure offline recovery methods so you can reset your Owner password securely from the login page if you ever forget it.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading recovery status...
            </div>
          ) : (
            <>
              {/* Authenticator App (TOTP) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-secondary/30 p-4">
                <div className="flex items-start gap-3">
                  <Smartphone className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">Authenticator App (TOTP)</p>
                      <Badge
                        variant="outline"
                        className={
                          status?.totpEnabled
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]'
                        }
                      >
                        {status?.totpEnabled ? (
                          <><CheckCircle2 className="h-3 w-3 mr-1" /> Enabled</>
                        ) : (
                          'Not Configured'
                        )}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Use Google Authenticator, Microsoft Authenticator, or Authy to generate offline 6-digit recovery codes.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {status?.totpEnabled ? (
                    <>
                      <Button type="button" variant="outline" size="sm" onClick={startTotpSetup} disabled={totpBusy}>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Reset App
                      </Button>
                      <Button type="button" variant="destructive" size="sm" onClick={() => setDisableOpen(true)}>
                        Disable
                      </Button>
                    </>
                  ) : (
                    <Button type="button" size="sm" onClick={startTotpSetup} disabled={totpBusy}>
                      {totpBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Smartphone className="mr-1.5 h-3.5 w-3.5" />}
                      Set Up Authenticator
                    </Button>
                  )}
                </div>
              </div>

              {/* One-Time Recovery Codes */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-secondary/30 p-4">
                <div className="flex items-start gap-3">
                  <KeyRound className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">One-Time Recovery Codes</p>
                      <Badge
                        variant="outline"
                        className={
                          (status?.unusedCodesCount || 0) > 0
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]'
                        }
                      >
                        {status?.unusedCodesCount || 0} Remaining
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Generate 10 hashed single-use backup codes (<span className="font-mono">IGN-XXXX-XXXX</span>). Save or print them offline.
                    </p>
                  </div>
                </div>
                <Button type="button" size="sm" variant={status?.unusedCodesCount ? 'outline' : 'default'} onClick={() => setRegenOpen(true)} className="shrink-0">
                  <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                  {status?.unusedCodesCount ? 'Regenerate Codes' : 'Generate 10 Codes'}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* TOTP Setup Modal */}
      <Dialog open={totpOpen} onOpenChange={setTotpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set Up Authenticator App</DialogTitle>
            <DialogDescription>
              Scan this QR code with Google Authenticator or Microsoft Authenticator, then enter the 6-digit code below.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex justify-center rounded-xl border border-border bg-white p-4">
              {totpUri && <QRCodeSVG value={totpUri} size={172} level="M" />}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Manual Setup Key</Label>
              <div className="flex items-center gap-2">
                <Input value={totpSecret} readOnly className="font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" onClick={() => copyText(totpSecret, 'Setup key')}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Enter 6-Digit Verification Code</Label>
              <InputOTP maxLength={6} value={totpCode} onChange={setTotpCode} containerClassName="justify-center gap-2">
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                </InputOTPGroup>
                <InputOTPSeparator />
                <InputOTPGroup>
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTotpOpen(false)}>Cancel</Button>
            <Button type="button" onClick={confirmTotp} disabled={totpCode.length < 6 || totpBusy}>
              {totpBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Verify & Enable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disable TOTP Password Confirm */}
      <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Disable Authenticator App</DialogTitle>
            <DialogDescription>Enter your current Owner password to confirm.</DialogDescription>
          </DialogHeader>
          <Input
            type="password"
            placeholder="Current password"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDisableOpen(false)}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={disableTotp} disabled={!disablePassword || totpBusy}>
              Disable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Regenerate Codes Password Confirm */}
      <Dialog open={regenOpen} onOpenChange={setRegenOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Generate One-Time Recovery Codes</DialogTitle>
            <DialogDescription>
              Any previous unused codes will be invalidated. Enter your current Owner password to continue.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={regenerateCodes} className="space-y-4">
            <Input
              type="password"
              placeholder="Current password"
              value={regenPassword}
              onChange={(e) => setRegenPassword(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRegenOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!regenPassword || regenBusy}>
                {regenBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Generate Codes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-Time Recovery Codes Display Modal */}
      <Dialog open={codesModalOpen} onOpenChange={(o) => { if (!o && savedConfirmed) setCodesModalOpen(false) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Your Recovery Codes Now</DialogTitle>
            <DialogDescription>
              These codes are shown <strong>only once</strong>. Each code can reset your password one time on the Forgot Password screen.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/50 p-4 font-mono text-sm font-semibold text-foreground">
            {newCodes.map((c) => (
              <div key={c} className="rounded bg-background border border-border px-2.5 py-1.5 text-center">{c}</div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => copyText(newCodes.join('\n'), 'Recovery codes')}>
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy All
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={downloadCodes}>
              <Download className="mr-1.5 h-3.5 w-3.5" /> Download .txt
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={printCodes}>
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Print
            </Button>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={savedConfirmed}
              onChange={(e) => setSavedConfirmed(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            I have safely saved these recovery codes offline.
          </label>
          <DialogFooter>
            <Button type="button" disabled={!savedConfirmed} onClick={() => setCodesModalOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
