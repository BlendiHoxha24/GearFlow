import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { safeRedirectPath, validateEmail } from '../auth/validation'
import { AuthLayout } from '../components/AuthLayout'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { ApiError } from '../lib/api'
import { focusFirstInvalid } from '../lib/focus'

type Field = 'email' | 'password'

/**
 * Optional shared demo customer for public portfolio deployments, set at build
 * time. Never use this for an admin account: the values end up in the page.
 */
const DEMO_ACCOUNT =
  import.meta.env.VITE_DEMO_EMAIL && import.meta.env.VITE_DEMO_PASSWORD
    ? { email: import.meta.env.VITE_DEMO_EMAIL, password: import.meta.env.VITE_DEMO_PASSWORD }
    : null
type Errors = Partial<Record<Field, string>>

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = safeRedirectPath((location.state as { from?: unknown } | null)?.from)

  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const update = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const nextErrors: Errors = {
      email: validateEmail(values.email),
      password: values.password ? undefined : 'Password is required',
    }
    setErrors(nextErrors)
    setFormError(undefined)
    if (nextErrors.email || nextErrors.password) {
      focusFirstInvalid(event.currentTarget)
      return
    }

    setSubmitting(true)
    try {
      await login({ email: values.email.trim(), password: values.password })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors({
          email: error.fieldErrors.email?.[0],
          password: error.fieldErrors.password?.[0],
        })
        setFormError(error.message === 'Validation failed' ? undefined : error.message)
      } else {
        setFormError('Something went wrong. Please try again.')
      }
      setValues((v) => ({ ...v, password: '' }))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={
        <>
          New to GearFlow?{' '}
          <Link to="/register" state={location.state} className="font-semibold text-forest-700 hover:text-forest-600">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

        {DEMO_ACCOUNT && (
          <div className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-3 text-sm text-forest-900">
            <p className="font-medium">Just looking around?</p>
            <p className="mt-0.5 text-forest-800">
              Sign in with the demo customer <span className="font-mono">{DEMO_ACCOUNT.email}</span>, or create your own
              account.
            </p>
            <button
              type="button"
              onClick={() => {
                setValues({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password })
                setErrors({})
              }}
              className="mt-2 font-semibold text-forest-700 underline underline-offset-2 hover:text-forest-600"
            >
              Fill in the demo account
            </button>
          </div>
        )}

        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          value={values.email}
          onChange={(e) => update('email')(e.target.value)}
          error={errors.email}
          placeholder="you@company.com"
        />

        <TextField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          revealable
          value={values.password}
          onChange={(e) => update('password')(e.target.value)}
          error={errors.password}
        />

        <Button type="submit" loading={submitting} loadingText="Signing in…" className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
