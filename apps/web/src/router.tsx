import { createBrowserRouter } from 'react-router'
import { FullPageSpinner } from './components/ui/Spinner'
import { AccountPage } from './pages/AccountPage'
import { BookingConfirmationPage } from './pages/bookings/BookingConfirmationPage'
import { BookingDetailsPage } from './pages/bookings/BookingDetailsPage'
import { MyBookingsPage } from './pages/bookings/MyBookingsPage'
import { CartPage } from './pages/orders/CartPage'
import { CheckoutPage } from './pages/orders/CheckoutPage'
import { MyOrdersPage } from './pages/orders/MyOrdersPage'
import { OrderDetailsPage } from './pages/orders/OrderDetailsPage'
import { EquipmentPage } from './pages/EquipmentPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PaymentHistoryPage } from './pages/payments/PaymentHistoryPage'
import { PaymentDetailsPage, PaymentSuccessPage } from './pages/payments/PaymentPages'
import { ProductDetailsPage } from './pages/ProductDetailsPage'
import { RegisterPage } from './pages/RegisterPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { GuestRoute, ProtectedRoute } from './routes/ProtectedRoute'

// Admin pages (and Recharts) are code-split: customers never download them.
const admin = {
  layout: () =>
    import('./pages/admin/AdminLayout').then((m) => ({
      Component: m.AdminLayout,
    })),
  dashboard: () =>
    import('./pages/admin/DashboardPage').then((m) => ({
      Component: m.DashboardPage,
    })),
  products: () =>
    import('./pages/admin/AdminProductsPage').then((m) => ({
      Component: m.AdminProductsPage,
    })),
  productForm: () =>
    import('./pages/admin/AdminProductFormPage').then((m) => ({
      Component: m.AdminProductFormPage,
    })),
  categories: () =>
    import('./pages/admin/AdminCategoriesPage').then((m) => ({
      Component: m.AdminCategoriesPage,
    })),
  bookings: () =>
    import('./pages/admin/AdminBookingsPage').then((m) => ({
      Component: m.AdminBookingsPage,
    })),
  bookingDetails: () =>
    import('./pages/admin/AdminBookingDetailsPage').then((m) => ({
      Component: m.AdminBookingDetailsPage,
    })),
  orders: () =>
    import('./pages/admin/AdminOrdersPage').then((m) => ({
      Component: m.AdminOrdersPage,
    })),
  orderDetails: () =>
    import('./pages/admin/AdminOrderDetailsPage').then((m) => ({
      Component: m.AdminOrderDetailsPage,
    })),
  delivery: () =>
    import('./pages/admin/AdminDeliverySettingsPage').then((m) => ({
      Component: m.AdminDeliverySettingsPage,
    })),
}

export const router = createBrowserRouter([
  {
    // Any error thrown while rendering or loading a page lands here.
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/equipment', element: <EquipmentPage /> },
      { path: '/equipment/:id', element: <ProductDetailsPage /> },
      // The delivery cart works signed out; checkout asks to sign in.
      { path: '/cart', element: <CartPage /> },
      {
        // Only for signed-out visitors; signed-in users are sent on to their account.
        element: <GuestRoute />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
      {
        // Requires a valid session (checked with GET /api/v1/auth/me).
        element: <ProtectedRoute />,
        children: [
          { path: '/account', element: <AccountPage /> },
          { path: '/bookings', element: <MyBookingsPage /> },
          { path: '/bookings/:id', element: <BookingDetailsPage /> },
          {
            path: '/bookings/:id/confirmed',
            element: <BookingConfirmationPage />,
          },
          { path: '/account/payments', element: <PaymentHistoryPage /> },
          { path: '/payments/:id', element: <PaymentDetailsPage /> },
          { path: '/payments/:id/success', element: <PaymentSuccessPage /> },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders', element: <MyOrdersPage /> },
          { path: '/orders/:id', element: <OrderDetailsPage /> },
        ],
      },
      {
        // Admins only. The API enforces the same rule on every admin endpoint.
        element: <ProtectedRoute roles={['ADMIN']} />,
        hydrateFallbackElement: <FullPageSpinner label="Loading…" />,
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
