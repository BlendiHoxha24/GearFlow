import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import {
  passwordRules,
  safeRedirectPath,
  validateEmail,
  validateNewPassword,
  validatePhone,
  validateRequired,
} from '../auth/validation'
import { AuthLayout } from '../components/AuthLayout'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { ApiError } from '../lib/api'
import { focusFirstInvalid } from '../lib/focus'

type Field = 'firstName' | 'lastName' | 'email' | 'phone' | 'password' | 'confirmPassword'
type Errors = Partial<Record<Field, string>>

const initialValues: Record<Field, string> = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

function validate(values: Record<Field, string>): Errors {
  return {
    firstName: validateRequired(values.firstName, 'First name'),
    lastName: validateRequired(values.lastName, 'Last name'),
    email: validateEmail(values.email),
    phone: validatePhone(values.phone),
    password: validateNewPassword(values.password),
    confirmPassword: !values.confirmPassword
      ? 'Please confirm your password'
      : values.confirmPassword !== values.password
        ? 'Passwords do not match'
        : undefined,
  }
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = safeRedirectPath((location.state as { from?: unknown } | null)?.from)

  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const field = (name: Field) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value
      setValues((v) => ({ ...v, [name]: value }))
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }))
    },
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const nextErrors = validate(values)
    setErrors(nextErrors)
    setFormError(undefined)
    if (Object.values(nextErrors).some(Boolean)) {
      focusFirstInvalid(event.currentTarget)
      return
    }

    setSubmitting(true)
    try {
      await register({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
        ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
      })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const serverErrors: Errors = {}
        for (const [key, messages] of Object.entries(error.fieldErrors)) {
          if (key in initialValues) serverErrors[key as Field] = messages[0]
        }
        if (error.status === 409) {
          serverErrors.email = error.message
          setFormError(undefined)
        } else {
          setFormError(
            error.message === 'Validation failed'
              ? 'Please correct the highlighted fields.'
              : error.message,
          )
        }
        setErrors(serverErrors)
      } else {
        setFormError('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle={
        <>
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="font-semibold text-forest-700 hover:text-forest-600">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

        <div className="grid grid-cols-2 gap-4">
          <TextField label="First name" autoComplete="given-name" autoFocus maxLength={100} {...field('firstName')} />
          <TextField label="Last name" autoComplete="family-name" maxLength={100} {...field('lastName')} />
        </div>

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
          {...field('email')}
        />

        <TextField
          label="Phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="Optional"
          {...field('phone')}
        />

        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          revealable
          maxLength={128}
          {...field('password')}
          hint={
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {passwordRules.map((rule) => {
                const met = rule.test(values.password)
                return (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-1.5 whitespace-nowrap ${met ? 'text-forest-700' : 'text-navy-400'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rounded-full ${met ? 'bg-forest-500' : 'bg-navy-200'}`}
                    />
                    {rule.label}
                    <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
                  </li>
                )
              })}
            </ul>
          }
        />

        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          revealable
          maxLength={128}
          {...field('confirmPassword')}
        />

        <Button type="submit" loading={submitting} loadingText="Creating account…" className="w-full">
          Create account
        </Button>

        <p className="text-center text-xs text-navy-400">
          New accounts are created with the customer role.
        </p>
      </form>
    </AuthLayout>
  )
}
