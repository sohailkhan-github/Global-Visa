import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminLayout from './components/layout/AdminLayout.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import ApplicationDetail from './pages/ApplicationDetail.jsx';
import Apply from './pages/Apply.jsx';
import ContentPage from './pages/ContentPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Payment from './pages/Payment.jsx';
import Profile from './pages/Profile.jsx';
import Register from './pages/Register.jsx';
import VisaDetail from './pages/VisaDetail.jsx';
import AdminApplicationDetail from './pages/admin/AdminApplicationDetail.jsx';
import AdminApplications from './pages/admin/AdminApplications.jsx';
import AdminCategories from './pages/admin/AdminCategories.jsx';
import AdminContent from './pages/admin/AdminContent.jsx';
import AdminContentEditor from './pages/admin/AdminContentEditor.jsx';
import AdminCountries from './pages/admin/AdminCountries.jsx';
import AdminFees from './pages/admin/AdminFees.jsx';
import AdminNotifications from './pages/admin/AdminNotifications.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminPolicies from './pages/admin/AdminPolicies.jsx';
import AdminPolicyEditor from './pages/admin/AdminPolicyEditor.jsx';
import AdminReports from './pages/admin/AdminReports.jsx';
import AdminRequirements from './pages/admin/AdminRequirements.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';
import AdminTranslations from './pages/admin/AdminTranslations.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminWorkflow from './pages/admin/AdminWorkflow.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route path="visas/:id" element={<VisaDetail />} />
        <Route path="pages/:slug" element={<ContentPage />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        {/* Applicant area — any authenticated account can view its own data */}
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="applications/:id" element={<ApplicationDetail />} />
          <Route path="applications/:id/apply" element={<Apply />} />
          <Route path="applications/:id/pay" element={<Payment />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Operations console — agents and administrators */}
      <Route
        path="admin"
        element={
          <ProtectedRoute roles={['agent', 'admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="applications" element={<AdminApplications />} />
        <Route path="applications/:id" element={<AdminApplicationDetail />} />

        {/* Content and operations — granular permissions enforced by the API */}
        <Route path="content" element={<AdminContent />} />
        <Route path="content/:id" element={<AdminContentEditor />} />
        <Route path="translations" element={<AdminTranslations />} />
        <Route path="workflow" element={<AdminWorkflow />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="settings" element={<AdminSettings />} />

        {/* Catalogue management is restricted to administrators */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="policies" element={<AdminPolicies />} />
          <Route path="policies/new" element={<AdminPolicyEditor />} />
          <Route path="policies/:id" element={<AdminPolicyEditor />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="requirements" element={<AdminRequirements />} />
          <Route path="fees" element={<AdminFees />} />
          <Route path="countries" element={<AdminCountries />} />
        </Route>
      </Route>
    </Routes>
  );
}
