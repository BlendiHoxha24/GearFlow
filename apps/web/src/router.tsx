import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/RootLayout'
import { FullPageSpinner } from './components/ui/Spinner'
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

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    // Any error thrown while rendering or loading a page lands here.
    errorElement: <RouteErrorPage />,
    // Shown when the very first page opened is one that loads on demand.
    hydrateFallbackElement: <FullPageSpinner label="Loading…" />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/equipment', element: <EquipmentPage /> },
      { path: '/equipment/:id', element: <ProductDetailsPage /> },
      // The delivery cart works signed out; checkout asks to sign in.
      { path: '/cart', lazy: pages.cart },
      {
        // Only for signed-out visitors; signed-in users are sent on to their account.
        element: <GuestRoute />,
        children: [
          { path: '/login', lazy: pages.login },
          { path: '/register', lazy: pages.register },
        ],
      },
      {
        // Requires a valid session (checked with GET /api/v1/auth/session).
        element: <ProtectedRoute />,
        children: [
          { path: '/account', lazy: pages.account },
          { path: '/bookings', lazy: pages.myBookings },
          { path: '/bookings/:id', lazy: pages.bookingDetails },
          { path: '/bookings/:id/confirmed', lazy: pages.bookingConfirmed },
          { path: '/account/payments', lazy: pages.paymentHistory },
          { path: '/payments/:id', lazy: pages.paymentDetails },
          { path: '/payments/:id/success', lazy: pages.paymentSuccess },
          { path: '/checkout', lazy: pages.checkout },
          { path: '/orders', lazy: pages.myOrders },
          { path: '/orders/:id', lazy: pages.orderDetails },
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
              { index: true, lazy: admin.dashboard },
              { path: 'products', lazy: admin.products },
              { path: 'products/new', lazy: admin.productForm },
              { path: 'products/:id/edit', lazy: admin.productForm },
              { path: 'categories', lazy: admin.categories },
              { path: 'bookings', lazy: admin.bookings },
              { path: 'bookings/:id', lazy: admin.bookingDetails },
              { path: 'orders', lazy: admin.orders },
              { path: 'orders/:id', lazy: admin.orderDetails },
              { path: 'delivery', lazy: admin.delivery },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
