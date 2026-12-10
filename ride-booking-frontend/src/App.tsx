import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { GlobalLoadingOverlay } from "@/components/common/GlobalLoadingOverlay";
import { HelpChatbot } from "@/components/common/HelpChatbot";
import { ToastContainer } from "@/components/common/ToastContainer";
import { CustomerLayout } from "@/layouts/CustomerLayout";
import { AdminLayout } from "@/layouts/AdminLayout";
import { GuestBookingLayout } from "@/layouts/GuestBookingLayout";
import { RiderLayout } from "@/layouts/RiderLayout";
import { AdminLoginPage } from "@/pages/auth/AdminLoginPage";
import { CustomerLoginPage } from "@/pages/auth/CustomerLoginPage";
import { CustomerSignupPage } from "@/pages/auth/CustomerSignupPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { LegalPage } from "@/pages/auth/LegalPage";
import { NotFoundPage } from "@/pages/auth/NotFoundPage";
import { RiderLoginPage } from "@/pages/auth/RiderLoginPage";
import { RiderSignupPage } from "@/pages/auth/RiderSignupPage";
import { BookRidePage } from "@/pages/customer/BookRidePage";
import { CustomerDashboardPage } from "@/pages/customer/CustomerDashboardPage";
import { CustomerNotificationsPage } from "@/pages/customer/CustomerNotificationsPage";
import { CustomerPaymentsPage } from "@/pages/customer/CustomerPaymentsPage";
import { CustomerProfilePage } from "@/pages/customer/CustomerProfilePage";
import { CustomerSupportPage } from "@/pages/customer/CustomerSupportPage";
import { CustomerFamilySafetyPage } from "@/pages/customer/CustomerFamilySafetyPage";
import { LandingPage } from "@/pages/customer/LandingPage";
import { MyRidesPage } from "@/pages/customer/MyRidesPage";
import { RideDetailPage } from "@/pages/customer/RideDetailPage";
import { AdminBookingsPage } from "@/pages/admin/AdminBookingsPage";
import { AdminCouponsPage } from "@/pages/admin/AdminCouponsPage";
import { AdminCustomersPage } from "@/pages/admin/AdminCustomersPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { AdminDriverDetailPage } from "@/pages/admin/AdminDriverDetailPage";
import { AdminDriversPage } from "@/pages/admin/AdminDriversPage";
import { AdminPaymentsPage } from "@/pages/admin/AdminPaymentsPage";
import { AdminReportsPage } from "@/pages/admin/AdminReportsPage";
import { AdminReviewsPage } from "@/pages/admin/AdminReviewsPage";
import { AdminSettingsPage } from "@/pages/admin/AdminSettingsPage";
import { AdminSupportPage } from "@/pages/admin/AdminSupportPage";
import { AdminVehiclesPage } from "@/pages/admin/AdminVehiclesPage";
import { RiderActiveRidePage } from "@/pages/rider/RiderActiveRidePage";
import { RiderDashboardPage } from "@/pages/rider/RiderDashboardPage";
import { RiderDocumentsPage } from "@/pages/rider/RiderDocumentsPage";
import { RiderEarningsPage } from "@/pages/rider/RiderEarningsPage";
import { RiderHistoryPage } from "@/pages/rider/RiderHistoryPage";
import { RiderLoyaltyPage } from "@/pages/rider/RiderLoyaltyPage";
import { RiderNotificationsPage } from "@/pages/rider/RiderNotificationsPage";
import { RiderProfilePage } from "@/pages/rider/RiderProfilePage";
import { RiderRequestsPage } from "@/pages/rider/RiderRequestsPage";
import { RiderVehiclesPage } from "@/pages/rider/RiderVehiclesPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { PublicRoute } from "@/routes/PublicRoute";
import { RoleBasedRoute } from "@/routes/RoleBasedRoute";

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          {/* Public Landing & Guest Fare Explorer */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/terms" element={<LegalPage kind="terms" />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/contact" element={<LegalPage kind="contact" />} />
          <Route element={<GuestBookingLayout />}>
            <Route path="/book-ride" element={<BookRidePage />} />
          </Route>

          {/* Customer Auth & Protected Routes */}
          <Route element={<PublicRoute portalRole="customer" />}>
            <Route path="/customer/login" element={<CustomerLoginPage />} />
            <Route path="/customer/signup" element={<CustomerSignupPage />} />
            <Route path="/customer/forgot-password" element={<ForgotPasswordPage />} />
          </Route>

          <Route path="/customer" element={<Navigate to="/customer/dashboard" replace />} />
          <Route element={<ProtectedRoute loginPath="/customer/login" portalRole="customer" />}>
            <Route element={<RoleBasedRoute allowedRoles={["customer"]} fallbackPath="/customer/login" />}>
              <Route element={<CustomerLayout />}>
                <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
                <Route path="/customer/book-ride" element={<BookRidePage />} />
                <Route path="/customer/my-rides" element={<MyRidesPage />} />
                <Route path="/customer/ride/:id" element={<RideDetailPage />} />
                <Route path="/customer/payments" element={<CustomerPaymentsPage />} />
                <Route path="/customer/profile" element={<CustomerProfilePage />} />
                <Route path="/customer/notifications" element={<CustomerNotificationsPage />} />
                <Route path="/customer/family-safety" element={<CustomerFamilySafetyPage />} />
                <Route path="/customer/support" element={<CustomerSupportPage />} />
              </Route>
            </Route>
          </Route>

          {/* Driver / Rider Auth & Protected Routes */}
          <Route element={<PublicRoute portalRole="rider" />}>
            <Route path="/rider/login" element={<RiderLoginPage />} />
            <Route path="/rider/signup" element={<RiderSignupPage />} />
            <Route path="/rider/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/driver/login" element={<RiderLoginPage />} />
            <Route path="/driver/signup" element={<RiderSignupPage />} />
            <Route path="/driver/forgot-password" element={<ForgotPasswordPage />} />
          </Route>

          <Route path="/rider" element={<Navigate to="/rider/dashboard" replace />} />
          <Route path="/driver" element={<Navigate to="/rider/dashboard" replace />} />
          <Route path="/driver/dashboard" element={<Navigate to="/rider/dashboard" replace />} />
          <Route path="/driver/requests" element={<Navigate to="/rider/requests" replace />} />
          <Route path="/driver/active-ride" element={<Navigate to="/rider/active-ride" replace />} />
          <Route path="/driver/earnings" element={<Navigate to="/rider/earnings" replace />} />
          <Route path="/driver/history" element={<Navigate to="/rider/history" replace />} />
          <Route path="/driver/vehicles" element={<Navigate to="/rider/vehicles" replace />} />
          <Route path="/driver/documents" element={<Navigate to="/rider/documents" replace />} />
          <Route path="/driver/profile" element={<Navigate to="/rider/profile" replace />} />
          <Route path="/driver/notifications" element={<Navigate to="/rider/notifications" replace />} />

          <Route element={<ProtectedRoute loginPath="/rider/login" portalRole="rider" />}>
            <Route
              element={<RoleBasedRoute allowedRoles={["rider"]} fallbackPath="/rider/login" />}
            >
              <Route element={<RiderLayout />}>
                <Route path="/rider/dashboard" element={<RiderDashboardPage />} />
                <Route path="/rider/requests" element={<RiderRequestsPage />} />
                <Route path="/rider/active-ride" element={<RiderActiveRidePage />} />
                <Route path="/rider/earnings" element={<RiderEarningsPage />} />
                <Route path="/rider/rewards" element={<RiderLoyaltyPage />} />
                <Route path="/rider/history" element={<RiderHistoryPage />} />
                <Route path="/rider/vehicles" element={<RiderVehiclesPage />} />
                <Route path="/rider/documents" element={<RiderDocumentsPage />} />
                <Route path="/rider/profile" element={<RiderProfilePage />} />
                <Route path="/rider/notifications" element={<RiderNotificationsPage />} />
              </Route>
            </Route>
          </Route>

          {/* Admin Auth & Protected Routes (No public signup) */}
          <Route element={<PublicRoute portalRole="admin" />}>
            <Route path="/admin/login" element={<AdminLoginPage />} />
          </Route>

          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route element={<ProtectedRoute loginPath="/admin/login" portalRole="admin" />}>
            <Route
              element={<RoleBasedRoute allowedRoles={["admin"]} fallbackPath="/admin/login" />}
            >
              <Route element={<AdminLayout />}>
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/customers" element={<AdminCustomersPage />} />
                <Route path="/admin/drivers" element={<AdminDriversPage />} />
                <Route path="/admin/drivers/:id" element={<AdminDriverDetailPage />} />
                <Route path="/admin/bookings" element={<AdminBookingsPage />} />
                <Route path="/admin/vehicles" element={<AdminVehiclesPage />} />
                <Route path="/admin/payments" element={<AdminPaymentsPage />} />
                <Route path="/admin/reports" element={<AdminReportsPage />} />
                <Route path="/admin/coupons" element={<AdminCouponsPage />} />
                <Route path="/admin/reviews" element={<AdminReviewsPage />} />
                <Route path="/admin/support" element={<AdminSupportPage />} />
                <Route path="/admin/settings" element={<AdminSettingsPage />} />
                <Route path="/admin/notifications" element={<CustomerNotificationsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <HelpChatbot />
        <GlobalLoadingOverlay />
        <ToastContainer />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
