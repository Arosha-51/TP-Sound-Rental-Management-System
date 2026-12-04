import { Navigate, Outlet } from 'react-router-dom';

// ===== ROUTE GUARD =====
// Restricts admin-only routes to the proprietor. Checks the cached
// user record first (redirect to login if absent), then verifies the
// role before rendering any nested route via <Outlet />.
const AdminRoute = () => {
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'proprietor') return <Navigate to="/" replace />;

  return <Outlet />;
};

export default AdminRoute;