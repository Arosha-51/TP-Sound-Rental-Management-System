import axios from 'axios';

const DEFAULT_BACKEND = 'https://' + 'tp-sound-rental-management-system-production' + '.up.railway.app';
const API_URL = `${import.meta.env.VITE_API_URL || DEFAULT_BACKEND}/api`;


const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// ===== REQUEST INTERCEPTOR =====
// Attaches the stored JWT as a Bearer token to every outgoing request.
// Checks both 'token' and 'authToken' keys so older sessions still work.
// A missing token means the request will be sent unauthorized (401).
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token') || localStorage.getItem('authToken');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('[API] ✅ Token attached:', `${token.substring(0, 25)}...`);
    } else {
      console.warn('[API] ⚠️ NO TOKEN in localStorage — request will be unauthorized!');
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ===== RESPONSE INTERCEPTOR =====
// On a 401 the token is expired or invalid, so the session is cleared
// and the user is redirected to the admin login page. The redirect only
// fires from admin routes to avoid an infinite redirect loop.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLoginPage = window.location.pathname.includes('/admin/login');

    if (status === 401 && !isLoginPage) {
      console.warn('[API] 🔒 401 Unauthorized — clearing session, redirecting to login');

      localStorage.removeItem('token');
      localStorage.removeItem('authToken');
      localStorage.removeItem('userInfo');
      localStorage.removeItem('adminName');
      localStorage.removeItem('adminEmail');

      // Redirect only if no reload has already happened
      if (window.location.pathname.startsWith('/admin')) {
        window.location.href = '/admin/login';
      }
    }

    return Promise.reject(error);
  }
);

// ===== AUTH APIs (Register → OTP Verify → Login flow) =====
export const authAPI = {
  // Register returns 201 and triggers the OTP verification email
  register: (data) => api.post('/auth/register', data),
  // Verifying a valid OTP returns { token, user }
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }),
  // Optional resend endpoint, if supported by the backend
  resendOtp: (email) => api.post('/auth/resend-otp', { email }),
  login: (email, password) => api.post('/auth/login', { email, password }),

  // Fetches the logged-in user's details using the JWT.
  // Supplies the real name/email for the AdminLayout dropdown
  // and the AdminSettings page.
  me: () => api.get('/auth/me'),

  // Password change used by the AdminSettings security form
  changePassword: (currentPassword, newPassword) =>
    api.put('/auth/change-password', { currentPassword, newPassword }),
};

// ===== EQUIPMENT APIs =====
export const equipmentAPI = {
  getAll: () => api.get('/equipment'),
  getById: (id) => api.get(`/equipment/${id}`),
  create: (data) => api.post('/equipment', data),
  update: (id, data) => api.put(`/equipment/${id}`, data),
  delete: (id) => api.delete(`/equipment/${id}`),
};

// ===== BOOKING APIs =====
export const bookingAPI = {
  getAll: () => api.get('/bookings'),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (data) => api.post('/bookings', data),
  updateStatus: (id, status) => api.put(`/bookings/${id}/status`, { status }),

  // Check-out marks an Approved booking as Active and flips the gear
  // status to "Rented". The backend's updateBookingStatus handles the
  // transition validation, equipment update, and customer notification
  // automatically (UC-06: Process Equipment Check-Out).
  checkOut: (id) => api.put(`/bookings/${id}/status`, { status: 'Active' }),
};

export default api;
