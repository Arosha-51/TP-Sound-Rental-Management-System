import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// ===== ROUTE GUARD =====
// Wraps protected routes. Redirects unauthenticated users to /login,
// and (when adminOnly is set) any non-proprietor back to home. The
// spinner is shown while the auth context is still resolving, so
// protected pages don't flash a redirect on first load.
const ProtectedRoute = ({ adminOnly = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#43B062]"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Note: the User model stores the admin role as 'proprietor'
  if (adminOnly && user.role !== 'proprietor') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;