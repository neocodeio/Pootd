import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Loading03Icon, ShieldCheckIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { OtpInput } from '@/components/auth/otp-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  changeSignupEmail,
  OtpApiError,
  resendOtp,
  verifyEmailOtp,
} from '@/lib/otp-api'
import { isEmail } from '@/lib/validation'

interface OtpVerificationProps {
  email: string
  userId?: string
  /** Signed token from signup; without it the page asks for the password. */
  emailChangeToken?: string
  initialResendAfterSeconds?: number
  onVerified: (userId: string) => void | Promise<void>
  onEmailChanged?: (result: {
    email: string
    emailChangeToken: string
    resendAfterSeconds: number
  }) => void
}

export function OtpVerification({
  email,
  userId,
  emailChangeToken = '',
  initialResendAfterSeconds = 60,
  onVerified,
  onEmailChanged,
}: OtpVerificationProps) {
  const [code, setCode] = useState('')
  const [invalidCode, setInvalidCode] = useState(false)
  const [otpKey, setOtpKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendIn, setResendIn] = useState(initialResendAfterSeconds)

  const [editingEmail, setEditingEmail] = useState(false)
  const [nextEmail, setNextEmail] = useState(email)
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState('')
  const [changingEmail, setChangingEmail] = useState(false)

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn(resendIn - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setInvalidCode(false)

    if (!/^\d{4}$/.test(code)) {
      setError('أدخل الرمز المكوّن من 4 أرقام.')
      return
    }

    setPending(true)
    try {
      const result = await verifyEmailOtp({ email, code })
      await onVerified(result.userId)
    } catch (unknownError) {
      if (
        unknownError instanceof OtpApiError &&
        unknownError.code === 'OTP_INVALID' &&
        typeof unknownError.attemptsRemaining === 'number'
      ) {
        setInvalidCode(true)
        setError(`${unknownError.message} باقي ${unknownError.attemptsRemaining} محاولات.`)
      } else {
        setError(
          unknownError instanceof Error ? unknownError.message : 'حدث خطأ غير متوقع.',
        )
      }
    } finally {
      setPending(false)
    }
  }

  async function handleResend() {
    if (resendIn > 0 || resending) return

    setError('')
    setNotice('')
    setResending(true)

    try {
      const result = await resendOtp({ email, userId })
      setCode('')
      setInvalidCode(false)
      setOtpKey((current) => current + 1)
      setResendIn(result.resendAfterSeconds)
      setNotice('أرسلنا رمزًا جديدًا. تحقق من بريدك.')
    } catch (unknownError) {
      if (
        unknownError instanceof OtpApiError &&
        typeof unknownError.retryAfterSeconds === 'number'
      ) {
        setResendIn(unknownError.retryAfterSeconds)
      }
      setError(
        unknownError instanceof Error
          ? unknownError.message
          : 'تعذر إعادة إرسال الرمز.',
      )
    } finally {
      setResending(false)
    }
  }

  async function handleEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailError('')
    setError('')
    setNotice('')

    const cleanEmail = nextEmail.trim()

    if (!isEmail(cleanEmail)) {
      setEmailError('أدخل بريدًا إلكترونيًا صحيحًا.')
      return
    }

    if (cleanEmail.toLowerCase() === email.trim().toLowerCase()) {
      setEmailError('هذا نفس البريد الحالي. اكتب البريد الصحيح.')
      return
    }

    if (!emailChangeToken && !password) {
      setEmailError('اكتب كلمة المرور اللي استخدمتها بالتسجيل.')
      return
    }

    setChangingEmail(true)
    try {
      const result = await changeSignupEmail(
        emailChangeToken
          ? { email: cleanEmail, token: emailChangeToken }
          : { email: cleanEmail, currentEmail: email, password },
      )

      setCode('')
      setInvalidCode(false)
      setOtpKey((current) => current + 1)
      setResendIn(result.resendAfterSeconds)
      setPassword('')
      setEditingEmail(false)
      setNotice('حدّثنا البريد وأرسلنا رمزًا جديدًا. تحقق من صندوقك.')
      onEmailChanged?.(result)
    } catch (unknownError) {
      setEmailError(
        unknownError instanceof Error
          ? unknownError.message
          : 'تعذر تحديث البريد الإلكتروني.',
      )
    } finally {
      setChangingEmail(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <div className="mb-4 flex size-11 items-center justify-center rounded-2xl bg-secondary">
          <HugeiconsIcon icon={ShieldCheckIcon} className="size-5" />
        </div>
        <h1 className="font-heading text-xl font-semibold tracking-tight">أكّد بريدك.</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          أرسلنا رمز تحقق من 4 أرقام إلى{' '}
          <span dir="ltr" className="font-medium text-foreground">
            {email}
          </span>
        </p>

        {editingEmail ? (
          <form
            onSubmit={handleEmailChange}
            className="mt-3 space-y-3 rounded-xl border border-border bg-secondary/40 p-3"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="otp-new-email">البريد الصحيح</Label>
              <Input
                id="otp-new-email"
                type="email"
                value={nextEmail}
                onChange={(event) => setNextEmail(event.target.value)}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@example.com"
                dir="ltr"
                className="text-start"
                disabled={changingEmail}
              />
            </div>

            {emailChangeToken ? null : (
              <div className="grid gap-1.5">
                <Label htmlFor="otp-password">كلمة المرور</Label>
                <Input
                  id="otp-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="كلمة المرور اللي استخدمتها بالتسجيل"
                  disabled={changingEmail}
                />
                <p className="text-xs leading-6 text-muted-foreground">
                  نتأكد إنك صاحب الحساب قبل ما نغيّر البريد.
                </p>
              </div>
            )}

            {emailError ? (
              <p role="alert" className="text-sm text-destructive">
                {emailError}
              </p>
            ) : null}

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={changingEmail}
                className="flex-1"
              >
                {changingEmail ? (
                  <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                ) : null}
                حدّث البريد
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={changingEmail}
                onClick={() => {
                  setEditingEmail(false)
                  setEmailError('')
                  setPassword('')
                  setNextEmail(email)
                }}
              >
                إلغاء
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingEmail(true)
              setEmailError('')
              setNotice('')
              setNextEmail(email)
            }}
            className="mt-2 text-sm font-medium text-foreground underline underline-offset-4 transition-colors hover:text-foreground/80"
          >
            البريد غلط؟ عدّله
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="otp-code">رمز التحقق</Label>
          <OtpInput
            key={otpKey}
            id="otp-code"
            onChange={(next) => {
              setCode(next)
              if (invalidCode) setInvalidCode(false)
            }}
            disabled={pending}
            invalid={invalidCode}
            autoFocus
          />
          <p className="text-xs leading-6 text-muted-foreground">
            الرمز صالح لمدة 10 دقائق. لا تشاركه مع أي أحد.
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground/80"
          >
            {notice}
          </p>
        ) : null}

        <Button type="submit" disabled={pending || code.length !== 4} className="w-full">
          {pending ? (
            <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
          ) : null}
          تحقق من الرمز
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={handleResend}
          disabled={resending || resendIn > 0}
          className="w-full"
        >
          {resending ? (
            <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
          ) : null}
          {resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : 'إعادة إرسال الرمز'}
        </Button>
      </form>
    </div>
  )
}
