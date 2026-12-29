import { createFileRoute, redirect, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  Terminal,
  UserCheck,
  Network,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator } from '@/components/ui/input-otp'

export const Route = createFileRoute('/forgot-password')({
  beforeLoad: () => {
    const { accessToken } = useAuthStore.getState()
    if (accessToken) throw redirect({ to: '/' })
  },
  component: ForgotPasswordPage,
})

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'code' | 'totp' | 'approval'>('code')
  const [approvalMode, setApprovalMode] = useState<'request' | 'redeem'>('request')

  const [email, setEmail] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [approvalCode, setApprovalCode] = useState('')
  const [reason, setReason] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [requestRef, setRequestRef] = useState('')

  const clearFeedback = () => {
    setSuccessMsg('')
    setRequestRef('')
  }

  const handleVerifyReset = async (e: React.FormEvent, mode: 'code' | 'totp' | 'approval') => {
    e.preventDefault()
    clearFeedback()

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      toast.error('Please enter your email address.')
      return
    }
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    const endpoint =
      mode === 'code'
        ? '/auth/recovery/reset-with-code'
        : mode === 'totp'
          ? '/auth/recovery/reset-with-totp'
          : '/auth/recovery/reset-with-approval'
    const code = mode === 'code' ? recoveryCode.trim() : mode === 'totp' ? totpCode.trim() : approvalCode.trim()
    if (!code) {
      toast.error('Please enter your verification code.')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post(endpoint, {
        email: cleanEmail,
        code,
        newPassword,
        confirmPassword,
      })
      const msg = res.data?.message || 'Password reset successfully! Please sign in.'
      toast.success(msg)
      setSuccessMsg(msg)
      setTimeout(() => navigate({ to: '/sign-in' }), 1400)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not reset password. Please check your details.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    clearFeedback()

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      toast.error('Please enter your email address.')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post('/auth/recovery/request-reset', {
        email: cleanEmail,
        reason: reason.trim(),
      })
      setSuccessMsg(res.data?.message || 'Reset request submitted.')
      if (res.data?.requestRef) setRequestRef(res.data.requestRef)
      toast.success('Reset request submitted.')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit reset request.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="flex min-h-screen items-center justify-center p-4 md:p-8 bg-slate-50 text-slate-900 selection:bg-primary/30 relative overflow-hidden bg-cover bg-center font-sans"
      style={{ backgroundImage: 'url(https://i.pinimg.com/originals/96/d1/cc/96d1cc416bfc7a2a0a16feb235f1defa.jpg?nii=t)' }}
    >
      <div className="absolute inset-0 bg-white/55 backdrop-blur-sm" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#cbd5e1_1px,transparent_1px),linear-gradient(to_bottom,#cbd5e1_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30" />
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-[#BE2126]/10 rounded-full mix-blend-multiply filter blur-[100px]" />

      <div className="relative z-10 w-full max-w-[1060px] bg-white/85 backdrop-blur-2xl border border-slate-200/70 rounded-3xl shadow-2xl overflow-hidden flex flex-col lg:flex-row">
        {/* Left info column */}
        <div className="lg:w-[44%] flex flex-col justify-between p-8 md:p-10 border-b lg:border-b-0 lg:border-r border-slate-200/60 bg-white/50">
          <div className="space-y-8">
            <img src="/images/logo.png" alt="IgnitoLearn" className="h-10 sm:h-12 w-auto object-contain" />
            <div className="space-y-3">
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight leading-tight text-slate-900">
                Secure Account <span className="text-[#BE2126]">Recovery</span>
              </h1>
              <p className="text-sm text-slate-600 font-medium leading-relaxed">
                Reset your Owner or University Admin password without email or phone OTP using any of three cryptographic recovery options.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3 rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
                <KeyRound className="h-4 w-4 text-[#BE2126] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">One-Time Recovery Code</p>
                  <p className="text-slate-500 mt-0.5">Use one of your saved <span className="font-mono">IGN-XXXX-XXXX</span> backup codes.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
                <Smartphone className="h-4 w-4 text-[#BE2126] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Authenticator App (TOTP)</p>
                  <p className="text-slate-500 mt-0.5">Enter a live 6-digit code from Google or Microsoft Authenticator.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
                <UserCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Owner-Approved Reset</p>
                  <p className="text-slate-500 mt-0.5">University Admins can request a 15-minute single-use code from the Platform Owner.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-xl bg-slate-900 text-slate-200 p-4 text-[11px] space-y-1.5 border border-slate-800">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
              <Terminal className="h-3.5 w-3.5" /> Platform Owner Emergency CLI
            </div>
            <p className="text-slate-400 leading-relaxed">
              Lost both your authenticator app and backup codes? Run from the server terminal:
            </p>
            <code className="block rounded bg-black/50 px-2.5 py-1.5 font-mono text-[10px] text-emerald-300 break-all">
              node scripts/owner-reset-password.mjs
            </code>
          </div>
        </div>

        {/* Right recovery form */}
        <div className="lg:w-[56%] flex flex-col justify-center p-6 sm:p-8 md:p-10 bg-slate-50/50">
          <div className="mx-auto w-full max-w-[460px]">
            <Link
              to="/sign-in"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#BE2126] transition-colors mb-5"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
            </Link>

            <div className="mb-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Forgot Password</h2>
              <p className="text-sm text-slate-500 mt-1">
                No email or SMS required. Rate-limited with 15-minute lockout after 5 failed attempts.
              </p>
            </div>

            {successMsg && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium leading-relaxed">{successMsg}</p>
                  {requestRef && (
                    <p className="font-mono text-[11px] font-bold text-emerald-900">
                      Reference: {requestRef}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
              <Tabs
                value={activeTab}
                onValueChange={(v) => {
                  setActiveTab(v as 'code' | 'totp' | 'approval')
                  clearFeedback()
                }}
              >
                <TabsList className="grid w-full grid-cols-3 mb-5">
                  <TabsTrigger value="code" className="text-xs gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" /> Code
                  </TabsTrigger>
                  <TabsTrigger value="totp" className="text-xs gap-1.5">
                    <Smartphone className="h-3.5 w-3.5" /> Authenticator
                  </TabsTrigger>
                  <TabsTrigger value="approval" className="text-xs gap-1.5">
                    <UserCheck className="h-3.5 w-3.5" /> Approval
                  </TabsTrigger>
                </TabsList>

                {/* Shared email field */}
                <div className="space-y-1 mb-4">
                  <label className="text-xs font-semibold text-slate-700">Account Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@ignito.com or admin@university.edu"
                      className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
                    />
                  </div>
                </div>

                {/* Tab 1: One-Time Recovery Code */}
                <TabsContent value="code" className="mt-0">
                  <form onSubmit={(e) => handleVerifyReset(e, 'code')} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">One-Time Recovery Code</label>
                      <input
                        type="text"
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                        placeholder="IGN-XXXX-XXXX"
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 font-mono text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
                      />
                    </div>
                    <PasswordFields
                      newPassword={newPassword}
                      confirmPassword={confirmPassword}
                      onNewChange={setNewPassword}
                      onConfirmChange={setConfirmPassword}
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 mt-2 rounded-xl bg-[#BE2126] hover:bg-[#BE2126]/90 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                      {submitting ? 'Verifying...' : 'Verify Code & Reset Password'}
                    </button>
                  </form>
                </TabsContent>

                {/* Tab 2: Authenticator App (TOTP) */}
                <TabsContent value="totp" className="mt-0">
                  <form onSubmit={(e) => handleVerifyReset(e, 'totp')} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700 block">6-Digit Authenticator Code</label>
                      <InputOTP maxLength={6} value={totpCode} onChange={setTotpCode} containerClassName="justify-between">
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
                    <PasswordFields
                      newPassword={newPassword}
                      confirmPassword={confirmPassword}
                      onNewChange={setNewPassword}
                      onConfirmChange={setConfirmPassword}
                    />
                    <button
                      type="submit"
                      disabled={submitting || totpCode.length < 6}
                      className="w-full py-2.5 mt-2 rounded-xl bg-[#BE2126] hover:bg-[#BE2126]/90 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
                      {submitting ? 'Verifying...' : 'Verify & Reset Password'}
                    </button>
                  </form>
                </TabsContent>

                {/* Tab 3: Admin Approval Request / Redeem */}
                <TabsContent value="approval" className="mt-0 space-y-3.5">
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => { setApprovalMode('request'); clearFeedback() }}
                      className={cn(
                        'py-1.5 rounded-md text-xs font-semibold transition',
                        approvalMode === 'request' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                      )}
                    >
                      Request Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => { setApprovalMode('redeem'); clearFeedback() }}
                      className={cn(
                        'py-1.5 rounded-md text-xs font-semibold transition',
                        approvalMode === 'redeem' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                      )}
                    >
                      Use Approval Code
                    </button>
                  </div>

                  {approvalMode === 'request' ? (
                    <form onSubmit={handleRequestReset} className="space-y-3.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">Reason (Optional)</label>
                        <textarea
                          rows={3}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="e.g. Lost phone with Authenticator App and backup codes"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 rounded-xl bg-[#BE2126] hover:bg-[#BE2126]/90 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                      >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                        {submitting ? 'Submitting...' : 'Submit Reset Request'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={(e) => handleVerifyReset(e, 'approval')} className="space-y-3.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">15-Minute Approval Code</label>
                        <input
                          type="text"
                          value={approvalCode}
                          onChange={(e) => setApprovalCode(e.target.value.toUpperCase())}
                          placeholder="RST-XXXX-XXXX"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 font-mono text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
                        />
                      </div>
                      <PasswordFields
                        newPassword={newPassword}
                        confirmPassword={confirmPassword}
                        onNewChange={setNewPassword}
                        onConfirmChange={setConfirmPassword}
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 rounded-xl bg-[#BE2126] hover:bg-[#BE2126]/90 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                      >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                        {submitting ? 'Resetting...' : 'Reset Password'}
                      </button>
                    </form>
                  )}
                </TabsContent>
              </Tabs>
            </div>

            <div className="flex items-center justify-center gap-4 mt-6 text-[11px] text-slate-400 font-medium">
              <span className="inline-flex items-center gap-1"><Network className="h-3.5 w-3.5" /> Zero-Trust Recovery</span>
              <span>•</span>
              <span>Secured by IgnitoExperia</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PasswordFields({
  newPassword,
  confirmPassword,
  onNewChange,
  onConfirmChange,
}: {
  newPassword: string
  confirmPassword: string
  onNewChange: (v: string) => void
  onConfirmChange: (v: string) => void
}) {
  return (
    <>
      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">New Password (min 8 chars)</label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => onNewChange(e.target.value)}
            placeholder="Enter new strong password"
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
          />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => onConfirmChange(e.target.value)}
            placeholder="Re-enter new password"
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#BE2126]/30 focus:border-[#BE2126]"
          />
        </div>
      </div>
    </>
  )
}
