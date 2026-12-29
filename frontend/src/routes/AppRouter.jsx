import { Routes, Route } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import DashboardLayout from '../layouts/DashboardLayout'
import { ProtectedRoute, GuestRoute } from './ProtectedRoute'
import NotFound from '../pages/public/NotFound'
import Home from '../pages/public/Home'
import Installers from '../pages/public/Installers'
import InstallerProfile from '../pages/public/InstallerProfile'
import Learn from '../pages/public/Learn'
import Article from '../pages/public/Article'
import Assessment from '../pages/customer/Assessment'
import RequestNew from '../pages/customer/RequestNew'
import Requests from '../pages/customer/Requests'
import RequestDetail from '../pages/customer/RequestDetail'
import ReviewForm from '../pages/customer/ReviewForm'
import Profile from '../pages/customer/Profile'
import Overview from '../pages/customer/Overview'
import Report from '../pages/shared/Report'
import { InstallerProvider } from '../context/InstallerProvider'
import ApprovalGate from '../components/installer/ApprovalGate'
import InstallerOverview from '../pages/installer/Overview'
import BusinessProfile from '../pages/installer/BusinessProfile'
import Services from '../pages/installer/Services'
import Inbox from '../pages/installer/Inbox'
import MyQuotations from '../pages/installer/MyQuotations'
import Statistics from '../pages/admin/Statistics'
import Applications from '../pages/admin/Applications'
import Users from '../pages/admin/Users'
import AdminReviews from '../pages/admin/AdminReviews'
import AdminReports from '../pages/admin/AdminReports'
import LearningAdmin from '../pages/admin/LearningAdmin'
import ArticleEditor from '../pages/admin/ArticleEditor'
import AuthLayout from '../layouts/AuthLayout'
import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import ForgotPassword from '../pages/auth/ForgotPassword'
import ResetPassword from '../pages/auth/ResetPassword'
import VerifyEmail from '../pages/auth/VerifyEmail'
import CheckYourEmail from '../pages/auth/CheckYourEmail'


export default function AppRouter() {
  return (
    <Routes>
      {/* Anyone can see these */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/installers" element={<Installers />} />
        <Route path="/installers/:id" element={<InstallerProfile />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/learn/:slug" element={<Article />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Sign in and sign up: only for people who are NOT logged in */}
      <Route element={<GuestRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route element={<AuthLayout variant="center" />}>
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
      </Route>

      {/* Opened from email links, so they work whether or not you are logged in */}
      <Route element={<AuthLayout variant="center" />}>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/check-your-email" element={<CheckYourEmail />} />
      </Route>

      {/* Any logged-in person can report a user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<PublicLayout />}>
          <Route path="/report" element={<Report />} />
        </Route>
      </Route>

      {/* Customer only */}
      <Route element={<ProtectedRoute roles={['customer']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/customer" element={<Overview />} />
          <Route path="/customer/assessment" element={<Assessment />} />
          <Route path="/customer/requests" element={<Requests />} />
          <Route path="/customer/requests/new" element={<RequestNew />} />
          <Route path="/customer/requests/:id" element={<RequestDetail />} />
          <Route path="/customer/requests/:id/review" element={<ReviewForm />} />
          <Route path="/customer/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Installer only. InstallerProvider loads the installer's profile once for all these pages */}
      <Route element={<ProtectedRoute roles={['installer']} />}>
        <Route element={<InstallerProvider />}>
          <Route element={<DashboardLayout />}>
            <Route path="/installer" element={<InstallerOverview />} />
            <Route path="/installer/profile" element={<BusinessProfile />} />
            <Route path="/installer/services" element={<Services />} />
            <Route path="/installer/inbox" element={<ApprovalGate><Inbox /></ApprovalGate>} />
            <Route path="/installer/quotations" element={<ApprovalGate><MyQuotations /></ApprovalGate>} />
          </Route>
        </Route>
      </Route>

      {/* Admin only */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin" element={<Statistics />} />
          <Route path="/admin/applications" element={<Applications />} />
          <Route path="/admin/users" element={<Users />} />
          <Route path="/admin/reviews" element={<AdminReviews />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/learning" element={<LearningAdmin />} />
          <Route path="/admin/learning/new" element={<ArticleEditor />} />
          <Route path="/admin/learning/:id" element={<ArticleEditor />} />
        </Route>
      </Route>
    </Routes>
  )
}
