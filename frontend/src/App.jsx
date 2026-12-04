import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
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
// Linked from the navbar's account dropdown
import Profile from './pages/Profile';
import CustomerSettings from './pages/CustomerSettings';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Router>
          <Routes>
            {/* ===== CUSTOMER ROUTES ===== */}
            {/* Public-facing portal: catalog browsing, booking, and account pages */}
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

            {/* ===== ADMIN ROUTES ===== */}
            {/* Every admin page is wrapped in AdminLayout, which provides the
                sidebar shell and session guard. Route names map directly to
                the screens list (Dashboard, Inventory, Bookings, Check-In,
                Analytics, Customers, Settings). */}
            <Route path="/admin" element={<AdminLayout><Dashboard /></AdminLayout>} />
            <Route path="/admin/inventory" element={<AdminLayout><AdminInventory /></AdminLayout>} />
            <Route path="/admin/bookings" element={<AdminLayout><AdminBookings /></AdminLayout>} />
            <Route path="/admin/check-in" element={<AdminLayout><CheckIn /></AdminLayout>} />
            <Route path="/admin/analytics" element={<AdminLayout><Analytics /></AdminLayout>} />
            <Route path="/admin/customers" element={<AdminLayout><CustomerDirectory /></AdminLayout>} />
            <Route path="/admin/settings" element={<AdminLayout><AdminSettings /></AdminLayout>} />

            {/* ===== 404 FALLBACK ===== */}
            {/* Must stay last — unmatched paths redirect to Home */}
            <Route path="*" element={<Home />} />
          </Routes>

          <FloatingWhatsApp />
        </Router>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;