import { lazy, Suspense } from 'react'
import { Skeleton } from '../../components/ui/States'
import { formatAddress } from '../delivery-validation'
import { openStreetMapSearchUrl, openStreetMapUrl } from '../map-config'
import type { DeliveryDetails } from '../types'

const DeliveryMap = lazy(() => import('./DeliveryMap'))

/** Delivery contact, address and (if set) the map pin, with a link to open it on a map. */
export function DeliveryAddressCard({
  delivery,
  showMap = false,
  title = 'Delivery address',
}: {
  delivery: DeliveryDetails
  showMap?: boolean
  title?: string
}) {
  const pin =
    delivery.latitude !== null && delivery.longitude !== null
      ? { latitude: delivery.latitude, longitude: delivery.longitude }
      : null

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      <address className="mt-3 space-y-0.5 text-sm text-navy-700 not-italic">
        <p className="font-medium text-navy-900">
          {delivery.firstName} {delivery.lastName}
        </p>
        <p>
          {delivery.street} {delivery.houseNumber}
          {delivery.apartment ? `, Apt ${delivery.apartment}` : ''}
        </p>
        <p>{delivery.city}</p>
        <p className="pt-1">
          <a href={`tel:${delivery.phone.replace(/[^\d+]/g, '')}`} className="text-forest-700 hover:text-forest-600">
            {delivery.phone}
          </a>
        </p>
      </address>
      {delivery.instructions && (
        <div className="mt-4 rounded-xl bg-sand-100 px-4 py-3">
          <p className="text-xs font-medium text-navy-500">Delivery instructions</p>
          <p className="mt-1 text-sm whitespace-pre-line text-navy-800">{delivery.instructions}</p>
        </div>
      )}

      {showMap && pin && (
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-56 rounded-xl" />}>
            <DeliveryMap position={pin} readOnly label={`Delivery location: ${formatAddress(delivery)}`} className="h-56" />
          </Suspense>
        </div>
      )}
      <p className="mt-3 text-sm">
        {pin ? (
          <a
            href={openStreetMapUrl(pin)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-forest-700 hover:text-forest-600"
          >
            Open location in OpenStreetMap ↗
          </a>
        ) : (
          <>
            <span className="text-navy-500">No map pin was set. </span>
            <a
              href={openStreetMapSearchUrl(delivery)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-forest-700 hover:text-forest-600"
            >
              Find the address in OpenStreetMap ↗
            </a>
          </>
        )}
      </p>
    </section>
  )
}
