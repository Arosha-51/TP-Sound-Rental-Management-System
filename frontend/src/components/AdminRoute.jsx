import { Navigate, Outlet } from 'react-router-dom';

// Proprietor විතරක් ඇතුල් වෙන්න දෙන guard එක
const AdminRoute = () => {
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'proprietor') return <Navigate to="/" replace />;

  return <Outlet />;
};

export default AdminRoute;