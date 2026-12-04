import axios from 'axios';
import api from './api';

// ✅ Project eke thana 4ekma axios instance ekey shodhita use karanna
// api.js has baseURL + Bearer token interceptor (authMiddleware garaya ta match)
export const getNotifications = () => api.get('/notifications');
export const markAllAsRead = () => api.put('/notifications/read-all');
export const markAsRead = (id) => api.put(`/notifications/${id}/read`);

// ✅ NEW: Notification preference (Settings page Email Alerts toggle)
// Toggle eken backend ekata save wenna — localStorage eka source of truth
// wenne nathuwa DB eka (User.notificationPrefs) persist karanawa
export const updateNotificationPrefs = (emailAlerts) =>
  api.put('/users/notification-prefs', { emailAlerts });

// Toggle eka loadkaranna GET endpoint (mulkarana state eka DB eken ganna)
// NOTE: Backend eke me GET endpoint eka nathnam fail wena eka frontend eke
// silent fallback eken handle wenawa — default true walin inna
export const getNotificationPrefs = () => api.get('/users/notification-prefs');

export default api;