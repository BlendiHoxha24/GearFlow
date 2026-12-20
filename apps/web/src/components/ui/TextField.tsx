import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  error?: string
  hint?: ReactNode
  /** Shows a show/hide toggle for password inputs. */
  revealable?: boolean
  labelAction?: ReactNode
}

export function TextField({
  label,
  error,
  hint,
  revealable = false,
  labelAction,
  type = 'text',
  className = '',
  ...props
}: TextFieldProps) {
  const id = useId()
  const [revealed, setRevealed] = useState(false)
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  // The error replaces the hint, so only one of them exists at a time.
  const describedBy = error ? errorId : hint ? hintId : undefined

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium text-navy-800">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={revealable && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-navy-900 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition outline-none placeholder:text-navy-300 focus:ring-4 ${
            revealable ? 'pr-16' : ''
          } ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
              : 'border-navy-200 hover:border-navy-300 focus:border-forest-500 focus:ring-forest-100'
          }`}
          {...props}
        />
        {revealable && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            className="absolute inset-y-1 right-1 rounded-lg px-3 text-xs font-medium text-navy-500 transition hover:bg-sand-100 hover:text-navy-800 focus-visible:outline-2 focus-visible:outline-forest-500"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <div id={hintId} className="mt-1.5 text-xs text-navy-400">
          {hint}
        </div>
      ) : null}
    </div>
  )
}
