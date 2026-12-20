interface LogoProps {
  className?: string
  inverted?: boolean
  /** e.g. to hide the name on narrow phones. The link around it then needs its own label. */
  wordmarkClassName?: string
}

export function Logo({ className = '', inverted = false, wordmarkClassName = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 32 32"
        className="size-8 shrink-0"
        aria-hidden="true"
        fill="none"
      >
        <rect width="32" height="32" rx="8" className={inverted ? 'fill-sand-50' : 'fill-navy-900'} />
        <path
          d="M9 20.5c0-4.7 3.4-8.5 7.6-8.5 2.1 0 4 .9 5.4 2.4"
          className="stroke-forest-400"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M23 13.5c0 4.7-3.4 8.5-7.6 8.5-2.1 0-4-.9-5.4-2.4"
          className={inverted ? 'stroke-navy-900' : 'stroke-sand-100'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`text-[1.075rem] font-semibold tracking-tight ${
          inverted ? 'text-sand-50' : 'text-navy-900'
        } ${wordmarkClassName}`}
      >
        GearFlow
      </span>
    </span>
  )
}
