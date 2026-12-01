import { useState } from 'react'
import { useDebouncedCallback } from '../../hooks/useDebouncedCallback'

/**
 * Search box that reports its value after typing pauses. It re-mounts (via `key`)
 * when the outside value changes, e.g. after "Clear filters".
 */
export function SearchInput({
  value,
  onSearch,
  placeholder,
  label = 'Search',
  className = '',
}: {
  value: string
  onSearch: (value: string) => void
  placeholder: string
  label?: string
  className?: string
}) {
  const [text, setText] = useState(value)
  const debounced = useDebouncedCallback((next: string) => onSearch(next.trim()), 350)

  return (
    <div className={`relative ${className}`}>
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400"
        aria-hidden="true"
      >
        <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.45 4.39l3.08 3.08a.75.75 0 1 1-1.06 1.06l-3.08-3.08A7 7 0 0 1 2 9Z" clipRule="evenodd" />
      </svg>
      <input
        type="search"
        aria-label={label}
        value={text}
        maxLength={100}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value)
          debounced(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSearch(text.trim())
        }}
        className="h-10 w-full rounded-xl border border-navy-200 bg-white pr-3 pl-10 text-sm text-navy-900 transition outline-none placeholder:text-navy-400 hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100"
      />
    </div>
  )
}
