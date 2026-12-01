import { useId, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const controlBase =
  'block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-navy-900 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition outline-none placeholder:text-navy-300 focus:ring-4'
const controlState = (error?: string) =>
  error
    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
    : 'border-navy-200 hover:border-navy-300 focus:border-forest-500 focus:ring-forest-100'

function FieldShell({
  id,
  label,
  error,
  hint,
  children,
  className = '',
}: {
  id: string
  label: string
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium text-navy-800">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-navy-400">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  error?: string
  hint?: ReactNode
  children: ReactNode
}

export function SelectField({ label, error, hint, className, children, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} className={className}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${controlBase} ${controlState(error)} pr-9`}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  )
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string
  error?: string
  hint?: ReactNode
}

export function TextAreaField({ label, error, hint, className, ...props }: TextAreaFieldProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${controlBase} ${controlState(error)} min-h-28 resize-y`}
        {...props}
      />
    </FieldShell>
  )
}

/** Compact select used in filter bars (no label above). */
export function FilterSelect({
  label,
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <select
      aria-label={label}
      className={`h-10 rounded-xl border border-navy-200 bg-white px-3 pr-8 text-sm text-navy-800 transition outline-none hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100 ${className}`}
      {...props}
    >
      {children}
    </select>
  )
}
