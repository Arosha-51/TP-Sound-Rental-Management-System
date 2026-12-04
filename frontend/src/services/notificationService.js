import axios from 'axios';
import api from './api';

// ===== NOTIFICATION APIs =====
// All calls go through the shared axios instance (api.js), which already
// has the baseURL and Bearer token interceptor wired up. This keeps
// every request in the project consistent and pre-authorized.
export const getNotifications = () => api.get('/notifications');
export const markAllAsRead = () => api.put('/notifications/read-all');
export const markAsRead = (id) => api.put(`/notifications/${id}/read`);

// ===== NOTIFICATION PREFERENCES =====

// Persists the Email Alerts toggle from the Settings page to the
// database (User.notificationPrefs). localStorage is NOT the source
// of truth — the toggle survives across devices because the DB saves it.
export const updateNotificationPrefs = (emailAlerts) =>
  api.put('/users/notification-prefs', { emailAlerts });

// Loads the saved toggle so the Settings page reflects the real DB
// state instead of a stale local value. If the GET endpoint is missing
// on the backend, the frontend silently falls back to a default of true.
export const getNotificationPrefs = () => api.get('/users/notification-prefs');

export default api;