import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lazy, Suspense } from 'react';
import { Box, CircularProgress } from '@mui/material';

import { useAuth } from './modules/user/context/AuthContext';

// Layouts - Lazy loaded to prevent loading admin/coach code on user app
const UserLayout = lazy(() => import('./layouts/UserLayout'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const CoachLayout = lazy(() => import('./layouts/CoachLayout'));
const ArenaLayout = lazy(() => import('./layouts/ArenaLayout'));

// Route Guards
// The shell is open to guests (people who tapped "Skip" on the login screen) so
// they can browse arenas, events and coaching; anything personal still sits
// behind ProtectedUserRoute.
const UserAuthGuard = () => {
  const { isLoggedIn, isGuest, isLoading } = useAuth();
  if (isLoading) {
    return <PageLoader />;
  }
  if (!isLoggedIn && !isGuest) {
    return <Navigate to="/login" replace />;
  }
  return <UserLayout />;
};

// Checkout steps only render from the router state the previous step handed
// them, so bouncing someone back here after login would show an empty summary —
// they land on Home instead.
const FLOW_ONLY_PATHS = ['/booking-summary', '/coaching-summary', '/payment', '/booking-success'];

const ProtectedUserRoute = ({ children }) => {
  const { isLoggedIn, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) {
    return <PageLoader />;
  }
  if (!isLoggedIn) {
    const canReturn = !FLOW_ONLY_PATHS.some((p) => location.pathname.startsWith(p));
    return (
      <Navigate
        to="/login"
        replace
        state={canReturn ? { from: location.pathname + location.search } : undefined}
      />
    );
  }
  return children;
};

// Browsable without an account, but still a real page for logged-in users.
const BrowsableRoute = ({ children }) => {
  const { isLoggedIn, isGuest, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) {
    return <PageLoader />;
  }
  if (!isLoggedIn && !isGuest) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
};

const PublicOnlyRoute = ({ children }) => {
  const { isLoggedIn, isLoading } = useAuth();
  if (isLoading) {
    return <PageLoader />;
  }
  if (isLoggedIn) {
    return <Navigate to="/" replace />;
  }
  return children;
};

// Loading Fallback
const PageLoader = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
    <CircularProgress sx={{ color: '#CE2029' }} />
  </Box>
);

// Auth Pages
const Login = lazy(() => import('./modules/user/pages/Login'));
const Signup = lazy(() => import('./modules/user/pages/Signup'));
const OTPVerification = lazy(() => import('./modules/user/pages/OTPVerification'));
const ForgotPassword = lazy(() => import('./modules/user/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./modules/user/pages/ResetPassword'));
const EmailVerifiedPage = lazy(() => import('./modules/user/pages/EmailVerifiedPage'));

// User Pages
const UserHome = lazy(() => import('./modules/user/pages/Home'));
const ArenaListing = lazy(() => import('./modules/user/pages/ArenaListing'));
const ArenaDetails = lazy(() => import('./modules/user/pages/ArenaDetails'));
const SlotSelection = lazy(() => import('./modules/user/pages/SlotSelection'));
const BookingSummary = lazy(() => import('./modules/user/pages/BookingSummary'));
const Cart = lazy(() => import('./modules/user/pages/Cart'));
const Payment = lazy(() => import('./modules/user/pages/Payment'));
const BankMuscatReturn = lazy(() => import('./modules/user/pages/BankMuscatReturn'));
const BookingSuccess = lazy(() => import('./modules/user/pages/BookingSuccess'));
const BookingDetails = lazy(() => import('./modules/user/pages/BookingDetails'));
const Dashboard = lazy(() => import('./modules/user/pages/Dashboard'));
const Coaching = lazy(() => import('./modules/user/pages/Coaching'));
const Profile = lazy(() => import('./modules/user/pages/Profile'));
const EditProfile = lazy(() => import('./modules/user/pages/EditProfile'));
const Wallet = lazy(() => import('./modules/user/pages/Wallet'));
const ReferEarn = lazy(() => import('./modules/user/pages/ReferEarn'));
const Notifications = lazy(() => import('./modules/user/pages/Notifications'));
const Events = lazy(() => import('./modules/user/pages/Events'));
const EventDetail = lazy(() => import('./modules/user/pages/EventDetail'));
const Privacy = lazy(() => import('./modules/user/pages/Privacy'));
const Help = lazy(() => import('./modules/user/pages/Help'));
const Terms = lazy(() => import('./modules/user/pages/Terms'));
const PublicPrivacy = lazy(() => import('./modules/user/pages/legal/PublicPrivacy'));
const DeliveryPolicy = lazy(() => import('./modules/user/pages/legal/DeliveryPolicy'));
const RefundPolicy = lazy(() => import('./modules/user/pages/legal/RefundPolicy'));
const Disclaimer = lazy(() => import('./modules/user/pages/legal/Disclaimer'));
const ContactFaq = lazy(() => import('./modules/user/pages/legal/ContactFaq'));
const CoachingSummary = lazy(() => import('./modules/user/pages/CoachingSummary'));
const MembershipPlans = lazy(() => import('./modules/user/pages/MembershipPlans'));
const MyAttendance = lazy(() => import('./modules/user/pages/MyAttendance'));

// Admin Pages
const AdminDashboard = lazy(() => import('./modules/admin/pages/Dashboard'));
const RoleManagement = lazy(() => import('./modules/admin/pages/RoleManagement'));
const UserManagement = lazy(() => import('./modules/admin/pages/UserManagement'));
const ArenaManagement = lazy(() => import('./modules/admin/pages/ArenaManagement'));
const CourtManagement = lazy(() => import('./modules/admin/pages/CourtManagement'));
const SlotSchedule = lazy(() => import('./modules/admin/pages/SlotSchedule'));
const Bookings = lazy(() => import('./modules/admin/pages/Bookings'));
const CoachingAdmin = lazy(() => import('./modules/admin/pages/CoachingAdmin'));
const EventsAdmin = lazy(() => import('./modules/admin/pages/EventsAdmin'));
const Sponsorships = lazy(() => import('./modules/admin/pages/Sponsorships'));
const Inventory = lazy(() => import('./modules/admin/pages/Inventory'));
const RetailPOS = lazy(() => import('./modules/admin/pages/RetailPOS'));
const SalesHistory = lazy(() => import('./modules/admin/pages/SalesHistory'));
const TransactionDetails = lazy(() => import('./modules/admin/pages/TransactionDetails'));
const FinancialReports = lazy(() => import('./modules/admin/pages/FinancialReports'));
const DailyCourtBookingReport = lazy(() => import('./modules/admin/pages/DailyCourtBookingReport'));
const AccountSettings = lazy(() => import('./modules/admin/pages/AccountSettings'));
const AdminLogin = lazy(() => import('./modules/admin/pages/AdminLogin'));
const MembershipMgmt = lazy(() => import('./modules/admin/pages/MembershipMgmt'));
const ActiveMemberships = lazy(() => import('./modules/admin/pages/ActiveMemberships'));
const Placeholder = lazy(() => import('./modules/admin/pages/Placeholder'));

// Coach Pages
const CoachDashboard = lazy(() => import('./modules/coach/pages/CoachDashboard'));
const MyStudents = lazy(() => import('./modules/coach/pages/MyStudents'));
const CoachLogin = lazy(() => import('./modules/coach/pages/CoachLogin'));
const CoachSignup = lazy(() => import('./modules/coach/pages/CoachSignup'));
const AttendanceRecords = lazy(() => import('./modules/coach/pages/AttendanceRecords'));
const CoachWorkAttendance = lazy(() => import('./modules/coach/pages/CoachWorkAttendance'));
const ScheduleCalendar = lazy(() => import('./modules/coach/pages/ScheduleCalendar'));
const ProgressTracker = lazy(() => import('./modules/coach/pages/ProgressTracker'));
const CoachBatches = lazy(() => import('./modules/coach/pages/CoachBatches'));
const BatchDetails = lazy(() => import('./modules/coach/pages/BatchDetails'));
const BatchStudents = lazy(() => import('./modules/coach/pages/BatchStudents'));
const StudentPerformance = lazy(() => import('./modules/coach/pages/StudentPerformance'));
const CoachProfile = lazy(() => import('./modules/coach/pages/CoachProfile'));

// Admin Extra Pages
const EventBanners = lazy(() => import('./modules/admin/pages/EventBanners'));
const ArenaManagementPanel = lazy(() => import('./modules/admin/pages/ArenaManagementPanel'));
const FrontendHeroMgmt = lazy(() => import('./modules/admin/pages/FrontendHeroMgmt'));
const FrontendCategoryMgmt = lazy(() => import('./modules/admin/pages/FrontendCategoryMgmt'));
const ArenaListAdmin = lazy(() => import('./modules/admin/pages/ArenaListAdmin'));
const ArenaDetailsAdmin = lazy(() => import('./modules/admin/pages/ArenaDetailsAdmin'));
const CourtSlotsAdmin = lazy(() => import('./modules/admin/pages/CourtSlotsAdmin'));
const ReferralManagement = lazy(() => import('./modules/admin/pages/ReferralManagement'));
const SlotMembershipAdmin = lazy(() => import('./modules/admin/pages/SlotMembershipAdmin'));
const CouponManagement = lazy(() => import('./modules/admin/pages/CouponManagement'));
const RefundsQueue = lazy(() => import('./modules/admin/pages/RefundsQueue'));
const CustomerRefunds = lazy(() => import('./modules/admin/pages/CustomerRefunds'));
const AdminBroadcasts = lazy(() => import('./modules/admin/pages/Broadcasts'));
const ArenaBroadcastsPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.BroadcastsPage })));
const CancellationPolicySettings = lazy(() => import('./modules/admin/pages/CancellationPolicySettings'));

const PointsWalletPage = lazy(() => import('./modules/user/pages/PointsWalletPage'));
const MySlotMemberships = lazy(() => import('./modules/user/pages/MySlotMemberships'));
const SlotMembershipPurchase = lazy(() => import('./modules/user/pages/SlotMembershipPurchase'));

// Arena Panel (Standalone)
const ArenaLogin = lazy(() => import('./modules/arena/pages/ArenaLogin'));
const ArenaDashboard = lazy(() => import('./modules/arena/pages/ArenaDashboard'));

const ArenaDetailsPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.ArenaDetailsPage })));
const CourtMgmtPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.CourtMgmtPage })));
const SlotConfigPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.SlotConfigPage })));
const PricingRulesPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.PricingRulesPage })));
const AvailabilityPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.AvailabilityPage })));
const InventoryPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.InventoryPage })));
const EventsAdminPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.EventsAdminPage })));
const RetailPOSPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.RetailPOSPage })));
const AccountSettingsPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.AccountSettingsPage })));
const ArenaReservedPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.ReservedSlotsPage })));
const ArenaCoachingBatchesPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.CoachingBatchesPage })));
const ArenaWholeBookingPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.WholeArenaBookingPage })));
const ArenaStaffPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.StaffRosterPage })));
const ArenaRegisterPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.AttendanceRegisterPage })));
const ArenaWalkInPage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.WalkInPage })));
const AttendancePage = lazy(() => import('./modules/arena/pages/index.jsx').then(m => ({ default: m.AttendancePage })));


// Components
import ScrollToTop from './components/ScrollToTop';

const muiTheme = createTheme({
  typography: {
    fontFamily: '"Outfit", sans-serif',
    fontSize: 16.5,
  },
  palette: {
    text: {
      primary: '#36454F',
      secondary: '#818589',
    },
    grey: {
      400: '#818589',
      500: '#818589',
      600: '#818589',
    }
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
        },
      },
    },
  },
});

function App() {
  return (
    <MuiThemeProvider theme={muiTheme}>
      <Router>
        <ScrollToTop />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Unified Admin Login */}
            <Route path="/admin/login" element={<AdminLogin />} />

            {/* === ARENA PANEL (Standalone) === */}
            <Route path="/arena/login" element={<ArenaLogin />} />
            <Route path="/arena" element={<ArenaLayout />}>
              <Route path="sales/:saleId" element={<TransactionDetails />} />
              <Route index element={<ArenaDashboard />} />
              <Route path="details" element={<ArenaDetailsPage />} />
              <Route path="courts" element={<CourtMgmtPage />} />
              <Route path="slots" element={<SlotConfigPage />} />
              <Route path="pricing" element={<PricingRulesPage />} />
              <Route path="availability" element={<AvailabilityPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="events" element={<EventsAdminPage />} />
              <Route path="retail" element={<RetailPOSPage />} />
              <Route path="ledger" element={<Bookings />} />
              <Route path="walkin" element={<ArenaWalkInPage />} />
              <Route path="register" element={<ArenaRegisterPage />} />
              <Route path="staff" element={<ArenaStaffPage />} />
              <Route path="reserved" element={<ArenaReservedPage />} />
              <Route path="arena-booking" element={<ArenaWholeBookingPage />} />
              <Route path="coaching" element={<ArenaCoachingBatchesPage />} />
              <Route path="broadcast" element={<ArenaBroadcastsPage />} />
              <Route path="daily-report" element={<DailyCourtBookingReport />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="account-settings" element={<AccountSettingsPage />} />
            </Route>

            {/* Admin Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="roles" element={<RoleManagement />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="arenas" element={<ArenaManagement />} />
              <Route path="courts" element={<CourtManagement />} />
              <Route path="slots" element={<SlotSchedule />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="coaching" element={<CoachingAdmin />} />
              <Route path="events" element={<EventsAdmin />} />
              <Route path="sponsorships" element={<Sponsorships />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="pos" element={<RetailPOS />} />
              <Route path="sales" element={<SalesHistory />} />
              <Route path="sales/:saleId" element={<TransactionDetails />} />
              <Route path="reports" element={<FinancialReports />} />
              <Route path="reports/daily" element={<DailyCourtBookingReport />} />
              {/* The old local-only pricing screen; real rates are set in Arena Control → Pricing Rules. */}
              <Route path="pricing" element={<Navigate to="/admin/arena-panel?tab=pricing" replace />} />
              <Route path="membership" element={<MembershipMgmt />} />
              <Route path="membership/active" element={<ActiveMemberships />} />
              <Route path="user/hero" element={<FrontendHeroMgmt />} />
              <Route path="user/events" element={<EventBanners />} />
              <Route path="user/booking" element={<FrontendCategoryMgmt />} />
              <Route path="arena/details" element={<ArenaListAdmin />} />
              <Route path="arena/details/:id" element={<ArenaDetailsAdmin />} />
              <Route path="arena/slots/:arenaId/:courtId" element={<CourtSlotsAdmin />} />
              <Route path="settings" element={<AccountSettings />} />
              <Route path="arena-panel" element={<ArenaManagementPanel />} />
              <Route path="referrals" element={<ReferralManagement />} />
              <Route path="slot-memberships" element={<SlotMembershipAdmin />} />
              <Route path="coupons" element={<CouponManagement />} />
              <Route path="refunds" element={<RefundsQueue />} />
              <Route path="customer-refunds" element={<CustomerRefunds />} />
              <Route path="broadcasts" element={<AdminBroadcasts channel="admin" />} />
              <Route path="cancellation-policy" element={<CancellationPolicySettings />} />
            </Route>

            {/* Auth Routes */}
            <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/otp-verify" element={<OTPVerification />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/auth/verify-email" element={<EmailVerifiedPage />} />

            {/* User App Routes (Mobile-first) - Primary Entry */}
            <Route path="/" element={<UserAuthGuard />}>
              <Route index element={<UserHome />} />
              <Route path="arenas" element={<ArenaListing />} />
              <Route path="events" element={<Events />} />
              <Route path="events/:id" element={<EventDetail />} />
              <Route path="bookings" element={<ProtectedUserRoute><Dashboard /></ProtectedUserRoute>} />
              <Route path="coaching" element={<Coaching />} />
              <Route path="profile" element={<ProtectedUserRoute><Profile /></ProtectedUserRoute>} />
              <Route path="profile/edit" element={<ProtectedUserRoute><EditProfile /></ProtectedUserRoute>} />
              <Route path="profile/wallet" element={<ProtectedUserRoute><Wallet /></ProtectedUserRoute>} />
              <Route path="profile/refer-earn" element={<ProtectedUserRoute><ReferEarn /></ProtectedUserRoute>} />
              <Route path="profile/attendance" element={<ProtectedUserRoute><MyAttendance /></ProtectedUserRoute>} />
              <Route path="profile/notifications" element={<ProtectedUserRoute><Notifications /></ProtectedUserRoute>} />
              <Route path="profile/privacy" element={<ProtectedUserRoute><Privacy /></ProtectedUserRoute>} />
              <Route path="profile/help" element={<ProtectedUserRoute><Help /></ProtectedUserRoute>} />

              <Route path="profile/points-wallet" element={<ProtectedUserRoute><PointsWalletPage /></ProtectedUserRoute>} />
              <Route path="profile/slot-memberships" element={<ProtectedUserRoute><MySlotMemberships /></ProtectedUserRoute>} />
            </Route>

            {/* Public legal/policy pages - must stay accessible without logging in
                (required for payment gateway compliance and signup consent links) */}
            <Route path="/" element={<UserLayout />}>
              <Route path="terms" element={<Terms />} />
              <Route path="privacy" element={<PublicPrivacy />} />
              <Route path="delivery-policy" element={<DeliveryPolicy />} />
              <Route path="refund-policy" element={<RefundPolicy />} />
              <Route path="disclaimer" element={<Disclaimer />} />
              <Route path="contact" element={<ContactFaq />} />
              <Route path="faq" element={<ContactFaq />} />
            </Route>

            {/* Booking Flow (Separate from Bottom Nav but still under User Context) */}
            <Route path="/arenas/:id" element={<BrowsableRoute><ArenaDetails /></BrowsableRoute>} />
            <Route path="/book/:arenaId/:courtId" element={<BrowsableRoute><SlotSelection /></BrowsableRoute>} />
            <Route path="/cart" element={<BrowsableRoute><Cart /></BrowsableRoute>} />
            <Route path="/booking-summary" element={<ProtectedUserRoute><BookingSummary /></ProtectedUserRoute>} />
            <Route path="/coaching-summary" element={<ProtectedUserRoute><CoachingSummary /></ProtectedUserRoute>} />
            <Route path="/membership" element={<BrowsableRoute><MembershipPlans /></BrowsableRoute>} />
            <Route path="/payment" element={<ProtectedUserRoute><Payment /></ProtectedUserRoute>} />
            <Route path="/payment/bank-muscat/return" element={<ProtectedUserRoute><BankMuscatReturn /></ProtectedUserRoute>} />
            <Route path="/booking-success" element={<ProtectedUserRoute><BookingSuccess /></ProtectedUserRoute>} />
            <Route path="/bookings/:id" element={<ProtectedUserRoute><BookingDetails /></ProtectedUserRoute>} />
            <Route path="/slot-membership-purchase" element={<ProtectedUserRoute><SlotMembershipPurchase /></ProtectedUserRoute>} />

            {/* Coach Routes */}
            <Route path="/coach" element={<CoachLayout />}>
              <Route index element={<CoachDashboard />} />
              <Route path="schedule" element={<ScheduleCalendar />} />
              <Route path="batches" element={<CoachBatches />} />
              <Route path="batches/:id" element={<BatchDetails />} />
              <Route path="batches/:id/students" element={<BatchStudents />} />
              <Route path="students/:id/performance" element={<StudentPerformance />} />
              <Route path="students" element={<MyStudents />} />
              <Route path="attendance" element={<AttendanceRecords />} />
              <Route path="work-logs" element={<CoachWorkAttendance />} />
              <Route path="progress" element={<ProgressTracker />} />
              <Route path="profile" element={<CoachProfile />} />
            </Route>

            <Route path="/coach/login" element={<CoachLogin />} />
            <Route path="/coach/signup" element={<CoachSignup />} />


            {/* Fallback (must be last) */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Router>
    </MuiThemeProvider>
  );
}

export default App;

