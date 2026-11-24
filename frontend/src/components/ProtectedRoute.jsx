import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ adminOnly = false }) => {
  const { user, loading } = useAuth();

  // Show a simple loading state while checking auth status
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#43B062]"></div>
      </div>
    );
  }

  // If no user is logged in, redirect to login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If the route is for admin only and user is not a proprietor, redirect to home
  // Note: In our User model, admin role is 'proprietor'
  if (adminOnly && user.role !== 'proprietor') {
    return <Navigate to="/" replace />;
  }

  // Render the child routes/components
  return <Outlet />;
};

export default ProtectedRoute;