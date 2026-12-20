import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/RootLayout'
import { FullPageSpinner } from './components/ui/Spinner'
import type { RouteHandle } from './lib/page-meta'
import { EquipmentPage } from './pages/EquipmentPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductDetailsPage } from './pages/ProductDetailsPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { GuestRoute, ProtectedRoute } from './routes/ProtectedRoute'

/**
 * Code splitting: the pages most visits start on (home, catalogue, product) are in
 * the main bundle. Every other page is downloaded the first time it's opened, so
 * the first visit loads less JavaScript. Admin pages (and Recharts) are never
 * downloaded by customers.
 */
const page = <M,>(load: () => Promise<M>, pick: (module: M) => ComponentType) => () =>
  load().then((module) => ({ Component: pick(module) }))

const pages = {
  login: page(() => import('./pages/LoginPage'), (m) => m.LoginPage),
  register: page(() => import('./pages/RegisterPage'), (m) => m.RegisterPage),
  account: page(() => import('./pages/AccountPage'), (m) => m.AccountPage),
  cart: page(() => import('./pages/orders/CartPage'), (m) => m.CartPage),
  checkout: page(() => import('./pages/orders/CheckoutPage'), (m) => m.CheckoutPage),
  myOrders: page(() => import('./pages/orders/MyOrdersPage'), (m) => m.MyOrdersPage),
  orderDetails: page(() => import('./pages/orders/OrderDetailsPage'), (m) => m.OrderDetailsPage),
  myBookings: page(() => import('./pages/bookings/MyBookingsPage'), (m) => m.MyBookingsPage),
  bookingDetails: page(() => import('./pages/bookings/BookingDetailsPage'), (m) => m.BookingDetailsPage),
  bookingConfirmed: page(() => import('./pages/bookings/BookingConfirmationPage'), (m) => m.BookingConfirmationPage),
  paymentHistory: page(() => import('./pages/payments/PaymentHistoryPage'), (m) => m.PaymentHistoryPage),
  paymentDetails: page(() => import('./pages/payments/PaymentPages'), (m) => m.PaymentDetailsPage),
  paymentSuccess: page(() => import('./pages/payments/PaymentPages'), (m) => m.PaymentSuccessPage),
}

const admin = {
  layout: page(() => import('./pages/admin/AdminLayout'), (m) => m.AdminLayout),
  dashboard: page(() => import('./pages/admin/DashboardPage'), (m) => m.DashboardPage),
  products: page(() => import('./pages/admin/AdminProductsPage'), (m) => m.AdminProductsPage),
  productForm: page(() => import('./pages/admin/AdminProductFormPage'), (m) => m.AdminProductFormPage),
  categories: page(() => import('./pages/admin/AdminCategoriesPage'), (m) => m.AdminCategoriesPage),
  bookings: page(() => import('./pages/admin/AdminBookingsPage'), (m) => m.AdminBookingsPage),
  bookingDetails: page(() => import('./pages/admin/AdminBookingDetailsPage'), (m) => m.AdminBookingDetailsPage),
  orders: page(() => import('./pages/admin/AdminOrdersPage'), (m) => m.AdminOrdersPage),
  orderDetails: page(() => import('./pages/admin/AdminOrderDetailsPage'), (m) => m.AdminOrderDetailsPage),
  delivery: page(() => import('./pages/admin/AdminDeliverySettingsPage'), (m) => m.AdminDeliverySettingsPage),
}

/** Page title; such pages are kept out of search engines (only public pages set `index`). */
const title = (text: string): RouteHandle => ({ meta: { title: text } })

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    // Any error thrown while rendering or loading a page lands here.
    errorElement: <RouteErrorPage />,
    // Shown when the very first page opened is one that loads on demand.
    hydrateFallbackElement: <FullPageSpinner label="Loading…" />,
    children: [
      { path: '/', handle: { meta: { index: true } } satisfies RouteHandle, element: <HomePage /> },
      {
        path: '/equipment',
        handle: {
          meta: {
            title: 'Rental equipment',
            description: 'Browse rental equipment by category, brand or model, with clear daily rates and live availability.',
            index: true,
          },
        } satisfies RouteHandle,
        element: <EquipmentPage />,
      },
      // Sets its own title from the product.
      { path: '/equipment/:id', element: <ProductDetailsPage /> },
      // The delivery cart works signed out; checkout asks to sign in.
      { path: '/cart', handle: title('Delivery cart'), lazy: pages.cart },
      {
        // Only for signed-out visitors; signed-in users are sent on to their account.
        element: <GuestRoute />,
        children: [
          { path: '/login', handle: title('Sign in'), lazy: pages.login },
          { path: '/register', handle: title('Create an account'), lazy: pages.register },
        ],
      },
      {
        // Requires a valid session (checked with GET /api/v1/auth/session).
        element: <ProtectedRoute />,
        children: [
          { path: '/account', handle: title('Account'), lazy: pages.account },
          { path: '/bookings', handle: title('My bookings'), lazy: pages.myBookings },
          { path: '/bookings/:id', handle: title('Booking details'), lazy: pages.bookingDetails },
          { path: '/bookings/:id/confirmed', handle: title('Booking request received'), lazy: pages.bookingConfirmed },
          { path: '/account/payments', handle: title('Payment history'), lazy: pages.paymentHistory },
          { path: '/payments/:id', handle: title('Payment details'), lazy: pages.paymentDetails },
          { path: '/payments/:id/success', handle: title('Payment result'), lazy: pages.paymentSuccess },
          { path: '/checkout', handle: title('Checkout'), lazy: pages.checkout },
          { path: '/orders', handle: title('My orders'), lazy: pages.myOrders },
          { path: '/orders/:id', handle: title('Order details'), lazy: pages.orderDetails },
        ],
      },
      {
        // Admins only. The API enforces the same rule on every admin endpoint.
        element: <ProtectedRoute roles={['ADMIN']} />,
        children: [
          {
            path: '/admin',
            lazy: admin.layout,
            children: [
              { index: true, handle: title('Admin dashboard'), lazy: admin.dashboard },
              { path: 'products', handle: title('Products (admin)'), lazy: admin.products },
              { path: 'products/new', handle: title('New product'), lazy: admin.productForm },
              { path: 'products/:id/edit', handle: title('Edit product'), lazy: admin.productForm },
              { path: 'categories', handle: title('Categories (admin)'), lazy: admin.categories },
              { path: 'bookings', handle: title('Bookings (admin)'), lazy: admin.bookings },
              { path: 'bookings/:id', handle: title('Booking (admin)'), lazy: admin.bookingDetails },
              { path: 'orders', handle: title('Delivery orders (admin)'), lazy: admin.orders },
              { path: 'orders/:id', handle: title('Order (admin)'), lazy: admin.orderDetails },
              { path: 'delivery', handle: title('Delivery settings'), lazy: admin.delivery },
            ],
          },
        ],
      },
      { path: '*', handle: title('Page not found'), element: <NotFoundPage /> },
    ],
  },
])
