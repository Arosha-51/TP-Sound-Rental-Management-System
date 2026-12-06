import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ItemDetails from './pages/ItemDetails';
import BookingForm from './pages/BookingForm';
import Dashboard from './pages/Dashboard';
import CheckIn from './pages/CheckIn';
import TrackBooking from './pages/TrackBooking';
import AdminInventory from './pages/AdminInventory';
import Analytics from './pages/Analytics';
import CustomerDirectory from './pages/CustomerDirectory';
import AdminBookings from './pages/AdminBookings';
import AdminSettings from './pages/AdminSettings';
import AdminLayout from './components/AdminLayout';
import FloatingWhatsApp from './components/FloatingWhatsApp';

// ===== AUTH PAGE IMPORTS =====
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// ===== CUSTOMER ACCOUNT PAGE IMPORTS =====
import Profile from './pages/Profile';
import CustomerSettings from './pages/CustomerSettings';

// ===== ADMIN RBAC ROUTE GUARD =====
// Blocks unauthenticated users (redirects to /login) and non-proprietor
// customers (redirects to / home page) before rendering AdminLayout.
function AdminRoute({ children }) {
  const { isLoggedIn, isAdmin } = useAuth();

  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Router>
          <Routes>
            {/* ===== CUSTOMER ROUTES ===== */}
            <Route path="/" element={<Home />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/equipment/:id" element={<ItemDetails />} />
            <Route path="/book" element={<BookingForm />} />
            <Route path="/track" element={<TrackBooking />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<CustomerSettings />} />

            {/* ===== AUTH ROUTES ===== */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* ===== PROTECTED ADMIN ROUTES (PROPRIETOR ONLY) ===== */}
            <Route path="/admin" element={<AdminRoute><Dashboard /></AdminRoute>} />
            <Route path="/admin/inventory" element={<AdminRoute><AdminInventory /></AdminRoute>} />
            <Route path="/admin/bookings" element={<AdminRoute><AdminBookings /></AdminRoute>} />
            <Route path="/admin/check-in" element={<AdminRoute><CheckIn /></AdminRoute>} />
            <Route path="/admin/analytics" element={<AdminRoute><Analytics /></AdminRoute>} />
            <Route path="/admin/customers" element={<AdminRoute><CustomerDirectory /></AdminRoute>} />
            <Route path="/admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />

            {/* ===== 404 FALLBACK ===== */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>

          <FloatingWhatsApp />
        </Router>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
