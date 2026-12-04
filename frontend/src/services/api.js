import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

/* =====================================================================
   🔐 REQUEST INTERCEPTOR — හැම request එකකටම Bearer token attach කරනවා
   --------------------------------------------------------------------
   ✅ MEKA THIBBE NATHI NISA TAMAI 401 gaththe!
   - localStorage eke `token` key eken JWT eka gannawa
   - (authToken kiyala wena key ekak use karanawanam ekath cover karanawa)
   ===================================================================== */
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

/* =====================================================================
   🛡️ RESPONSE INTERCEPTOR — 401 unama auto-logout + login ekata redirect
   --------------------------------------------------------------------
   - Token expire wela nam / invalid nam, storage clear karala
     admin login page ekata redirect wenawa
   - Infinite redirect loop avoid karanna: admin page eken pita
     unata witharai redirect karanne
   ===================================================================== */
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

      // Page reload eka nathi wela nam witharak redirect
      if (window.location.pathname.startsWith('/admin')) {
        window.location.href = '/admin/login';
      }
    }

    return Promise.reject(error);
  }
);

/* =====================================================================
   🔐 Auth APIs (Register → OTP Verify → Login flow)
   ===================================================================== */
export const authAPI = {
  register: (data) => api.post('/auth/register', data),      // 201 → OTP email ekata yawana
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }), // 200 → { token, user }
  resendOtp: (email) => api.post('/auth/resend-otp', { email }),           // Backend eke thiyenam
  login: (email, password) => api.post('/auth/login', { email, password }),

  // 🆕 ME: JWT eken current logged-in user ge details gannawa
  // (AdminLayout dropdown + AdminSettings page ekata real name/email enne meken)
  me: () => api.get('/auth/me'),

  // 🆕 Password change (AdminSettings Security form eken)
  changePassword: (currentPassword, newPassword) =>
    api.put('/auth/change-password', { currentPassword, newPassword }),
};

/* =====================================================================
   📦 Equipment APIs
   ===================================================================== */
export const equipmentAPI = {
  getAll: () => api.get('/equipment'),
  getById: (id) => api.get(`/equipment/${id}`),
  create: (data) => api.post('/equipment', data),
  update: (id, data) => api.put(`/equipment/${id}`, data),
  delete: (id) => api.delete(`/equipment/${id}`),
};

/* =====================================================================
   📅 Booking APIs
   ===================================================================== */
export const bookingAPI = {
  getAll: () => api.get('/bookings'),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (data) => api.post('/bookings', data),
  updateStatus: (id, status) => api.put(`/bookings/${id}/status`, { status }),

  // 🆕 CHECK-OUT: Approved booking eka Active karala gear eka "Rented" karanawa
  // (Backend eke updateBookingStatus eken transition validation + equipment update
  // + customer notification okkoma automatic — UC-06: Process Equipment Check-Out)
  checkOut: (id) => api.put(`/bookings/${id}/status`, { status: 'Active' }),
};

export default api;