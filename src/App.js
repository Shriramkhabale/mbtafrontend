import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/login/Login';
import Dashboard from './pages/dashboard/Dashboard';
import PublicFeedbackPage from './pages/feedback/PublicFeedbackPage';
import PublicRetailerProfile from './pages/dashboard/PublicRetailerProfile';
import AdminPanel from './pages/admin/AdminPanel';
import AdminLogin from './pages/admin/AdminLogin';
import AdminJobsPage from './pages/admin/jobs/AdminJobsPage';
import ETDSResultPage from './pages/pancard/ETDSResultPage';
import { NotificationProvider } from './context/NotificationContext';
import './App.css';

const RequireUserAuth = ({ children }) => {
  const hasUser = Boolean(localStorage.getItem('user') || localStorage.getItem('currentUser'));
  return hasUser ? children : <Navigate to="/login" replace />;
};

function App() {
  return (
    <Router>
      <NotificationProvider>
        <div className="App">
          <Routes>
            <Route path="/" element={<Navigate to="/login" />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Login />} />
            <Route path="/dashboard" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/ledger" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/wallet" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/recharge" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/pancard" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/pan-card" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/pdf-form" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/quick-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/view-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/services-link" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/job-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/admit-card" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/form-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/vedio-link" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/video-link" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/video-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/training-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/product-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/govt-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/print" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/schorship-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/scholarship-links" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/offline-work" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/offlinework" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/tools" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/crm" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/crm/*" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/support-ticket" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/raise-support-ticket" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/ideas-feedback" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/video-training" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/slides-banners" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/refer-earn" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
          <Route path="/group-booking" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
          <Route path="/holiday-packages" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
          <Route path="/marketplace" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
          <Route path="/job-updates" element={<RequireUserAuth><Dashboard /></RequireUserAuth>} />
            <Route path="/feedback/:token" element={<PublicFeedbackPage />} />
            <Route path="/shop/:slug" element={<PublicRetailerProfile />} />
            <Route path="/:retailerId/Profile" element={<PublicRetailerProfile />} />
            <Route path="/admin-login" element={<AdminLogin />} />
            <Route path="/admin-panel" element={<AdminPanel />} />
            <Route path="/admin-jobs" element={<AdminJobsPage />} />
            <Route path="/etds-result" element={<RequireUserAuth><ETDSResultPage /></RequireUserAuth>} />
            <Route path="/admin" element={<Navigate to="/admin-login" />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </NotificationProvider>
    </Router>
  );
}

export default App;
