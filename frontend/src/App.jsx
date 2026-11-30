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
import AdminLayout from './components/AdminLayout';
import FloatingWhatsApp from './components/FloatingWhatsApp';

/* Auth Pages */
import Login from './pages/Login';
import Register from './pages/Register';

/* Customer Account Pages (Navbar dropdown links walata) */
import Profile from './pages/Profile';
import CustomerSettings from './pages/CustomerSettings';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Router>
          <Routes>
            {/* Customer Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/equipment/:id" element={<ItemDetails />} />
            <Route path="/book" element={<BookingForm />} />
            <Route path="/track" element={<TrackBooking />} />

            {/* Account Pages — My Profile / Settings */}
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<CustomerSettings />} />

            {/* Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Admin Routes (Wrapped in Layout) */}
            <Route path="/admin" element={<AdminLayout><Dashboard /></AdminLayout>} />
            <Route path="/admin/inventory" element={<AdminLayout><AdminInventory /></AdminLayout>} />
            <Route path="/admin/check-in" element={<AdminLayout><CheckIn /></AdminLayout>} />
            <Route path="/admin/analytics" element={<AdminLayout><Analytics /></AdminLayout>} />

            {/* 404 Fallback */}
            <Route path="*" element={<Home />} />
          </Routes>

          <FloatingWhatsApp />
        </Router>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
