import { useState, type FormEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/ui/States'
import { TextField } from '../../components/ui/TextField'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { formatDateTime } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { getDeliverySettings, updateDeliverySettings } from '../../orders/orders-api'
import type { DeliverySettings } from '../../orders/types'

const FEE_PATTERN = /^\d{1,5}(\.\d{1,2})?$/

export function AdminDeliverySettingsPage() {
  const settings = useApiQuery('delivery-settings', (signal) => getDeliverySettings(signal))

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Delivery</h1>
      <p className="mt-1 text-sm text-navy-500">Turn home delivery on or off and set the delivery fee per order.</p>
      <div className="mt-8">
        {settings.error ? (
          <ErrorState message={settings.error.message} onRetry={settings.reload} />
        ) : !settings.data ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : (
          <SettingsForm initial={settings.data} />
        )}
      </div>
    </div>
  )
}

function SettingsForm({ initial }: { initial: DeliverySettings }) {
  const [saved, setSaved] = useState(initial)
  const [enabled, setEnabled] = useState(initial.enabled)
  const [fee, setFee] = useState(initial.fixedFee)
  const [error, setError] = useState<string>()
  const [feeError, setFeeError] = useState<string>()
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    setSuccess(false)
    setError(undefined)
    const value = fee.trim().replace(',', '.')
    if (!FEE_PATTERN.test(value) || Number(value) > 10_000) {
      setFeeError('Enter an amount between 0 and 10,000 with at most 2 decimals, e.g. 15.00')
      return
    }
    setFeeError(undefined)
    setSaving(true)
    try {
      const next = await updateDeliverySettings({ enabled, fixedFee: value })
      setSaved(next)
      setFee(next.fixedFee)
      setSuccess(true)
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.fixedFee) setFeeError(err.fieldErrors.fixedFee[0])
      else setError(err instanceof ApiError ? err.message : 'The settings could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={save}
      noValidate
      className="space-y-6 rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]"
    >
      {error && <Alert>{error}</Alert>}
      {success && <Alert tone="success">Delivery settings saved.</Alert>}

      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="mt-0.5 size-5 rounded border-navy-300 text-forest-600 focus:ring-forest-500"
        />
        <span>
          <span className="block text-sm font-medium text-navy-900">Offer home delivery</span>
          <span className="block text-sm text-navy-500">
            When off, customers can still book for pick-up, but can’t place delivery orders.
          </span>
        </span>
      </label>

      <fieldset>
        <legend className="text-sm font-medium text-navy-800">Pricing</legend>
        <p className="mt-1 text-sm text-navy-500">
          A fixed fee per order. Distance-based pricing can be added later without changing orders.
        </p>
        <TextField
          label="Delivery fee per order (EUR)"
          inputMode="decimal"
          value={fee}
          onChange={(e) => {
            setFee(e.target.value)
            setFeeError(undefined)
          }}
          error={feeError}
          hint="0 means free delivery."
          className="mt-4 max-w-56"
        />
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-50 pt-5">
        <p className="text-xs text-navy-500">
          {saved.updatedAt
            ? `Currently ${saved.enabled ? 'on' : 'off'}, ${formatPrice(saved.fixedFee, saved.currency)} per order. Last saved ${formatDateTime(saved.updatedAt)}.`
            : 'Not set up yet: home delivery is off until you save.'}
        </p>
        <Button type="submit" loading={saving} loadingText="Saving…">
          Save settings
        </Button>
      </div>
    </form>
  )
}
