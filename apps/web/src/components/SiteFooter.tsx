import { Logo } from './Logo'

const CURRENT_YEAR = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="bg-navy-950">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-10 sm:flex-row sm:items-center">
        <Logo inverted />
        <p className="text-xs text-navy-300">
          © {CURRENT_YEAR} GearFlow. Equipment rental management.
        </p>
      </div>
    </footer>
  )
}
