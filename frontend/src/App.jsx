import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import Preloader from './components/common/Preloader';
import ProtectedRoute from './components/auth/ProtectedRoute';
import Home from './pages/public/Home';
import EbooksPage from './pages/public/EbooksPage';
import EbookReaderPage from './pages/public/EbookReaderPage';
import News from './pages/public/News';
import LoginPage from './pages/auth/LoginPage';
import UserDashboard from './pages/user/UserDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminTicketDetail from './pages/admin/AdminTicketDetail';
import AdminReports from './pages/admin/AdminReports';
import AdminEbooks from './pages/admin/AdminEbooks';
import AdminUsers from './pages/admin/AdminUsers';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import StaffDirectory from './pages/user/StaffDirectory';
import AdminStaff from './pages/admin/AdminStaff';

const App = () => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Router>
      {loading ? (
        <Preloader />
      ) : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ebooks" element={<EbooksPage />} />
          <Route path="/ebooks/:id" element={<EbookReaderPage />} />
          <Route path="/news" element={<News />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/user-dashboard"
            element={
              <ProtectedRoute allowedRoles={['user']}>
                <UserDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tickets/:id"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminTicketDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ebooks"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminEbooks />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/announcements"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAnnouncements />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <StaffDirectory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminStaff />
              </ProtectedRoute>
            }
          />
        </Routes>
      )}
    </Router>
  );
};

export default App;
