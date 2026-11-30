import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// ============================================================
// 🔐 Auth APIs (Register → OTP Verify → Login flow)
// ============================================================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),          // 201 → OTP email ekata yawana
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }), // 200 → { token, user }
  resendOtp: (email) => api.post('/auth/resend-otp', { email }), // Backend eke thiyenam
  login: (email, password) => api.post('/auth/login', { email, password }),
};

// Equipment APIs
export const equipmentAPI = {
  getAll: () => api.get('/equipment'),
  getById: (id) => api.get(`/equipment/${id}`),
  create: (data) => api.post('/equipment', data),
  update: (id, data) => api.put(`/equipment/${id}`, data),
  delete: (id) => api.delete(`/equipment/${id}`),
};

// Booking APIs
export const bookingAPI = {
  getAll: () => api.get('/bookings'),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (data) => api.post('/bookings', data),
  updateStatus: (id, status) => api.put(`/bookings/${id}/status`, { status }),
};

export default api;