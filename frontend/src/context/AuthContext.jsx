import { createContext, useState, useContext, useCallback, useMemo, useEffect } from 'react';
import axios from 'axios';
import { authAPI } from '../services/api';

// ===== SHARED CONFIG =====
// Exported so Profile.jsx / Navbar.jsx can reuse the same base URL
// and token helpers instead of duplicating them.
export const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;


// ===== TOKEN HELPERS =====
// Reads the auth token with a priority order: the standard 'token'
// key first, then a nested token inside 'userInfo' (covers older
// sessions). If found in the legacy location, it self-heals by
// migrating the value into the proper key.
export const getStoredToken = () => {
  try {
    const direct = localStorage.getItem('token');
    if (direct && direct !== 'null' && direct !== 'undefined') return direct;

    // Legacy fallback: pull the token out of userInfo if present
    const raw = localStorage.getItem('userInfo');
    if (raw) {
      const parsed = JSON.parse(raw);
      const nested = parsed?.token || parsed?.accessToken;
      if (nested) {
        localStorage.setItem('token', nested);
        return nested;
      }
    }
    return null;
  } catch {
    return null;
  }
};

// Convenience helper that builds an Authorization header only when
// a token exists, so callers never send an empty/broken header.
export const buildAuthHeaders = () => {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Wipes the full session (token + user profile) from storage.
export const clearSession = () => {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
  } catch {
    /* storage unavailable — ignore */
  }
};

//===== SESSION READ =====
// Loads the persisted user profile from storage and strips out any
// token fields so state only carries user data. Corrupt or invalid
// entries trigger a session clear rather than letting bad data flow
// through the app.
const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('userInfo');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      clearSession();
      return null;
    }
    const { token: _t, accessToken: _at, ...userOnly } = parsed;
    return userOnly;
  } catch {
    clearSession();
    return null;
  }
};

// ===== GLOBAL AXIOS INTERCEPTOR =====
// Attaches the Authorization header to every outgoing request
// automatically, so individual pages (TrackBooking, Profile,
// MyBookings, etc.) never need to build headers manually. Also
// clears stale sessions when the backend rejects an expired token.
// Installed only once regardless of how many times AuthProvider mounts.
let interceptorInstalled = false;

const installAxiosInterceptor = () => {
  if (interceptorInstalled) return;
  interceptorInstalled = true;

  axios.interceptors.request.use((config) => {
    const token = getStoredToken();
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  // On 401, clear the stale session, but skip auth endpoints since
  // they legitimately return 401 for wrong credentials / bad OTP.
  axios.interceptors.response.use(
    (res) => res,
    (err) => {
      if (err.response?.status === 401) {
        const url = err.config?.url || '';
        const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/verify-otp');
        if (!isAuthCall) {
          clearSession();
        }
      }
      return Promise.reject(err);
    }
  );
};

// ===== CONTEXT =====
// Default (safety) shape returned when no provider is mounted.
const AuthContext = createContext({
  user: null,
  isLoggedIn: false,
  isAdmin: false,
  login: async () => false,
  register: async () => ({ success: false, message: 'Provider missing' }),
  verifyOtp: async () => ({ success: false, message: 'Provider missing' }),
  resendOtp: async () => ({ success: false, message: 'Provider missing' }),
  logout: () => {},
  updateUser: () => {},
});

// ===== NORMALIZATION =====
// Handles every response shape the backend may return:
//   - { token, user: {...} }
//   - { ...userFields, token }  (sanitizeUser spread, current format)
//   - { accessToken, user: {...} }
//   - { data: { token, user } } (wrapped payload)
const extractAuthData = (data) => {
  const src = data?.data && typeof data.data === 'object' && !data.data.email ? data.data : data;
  const token =
    src?.token || src?.accessToken || src?.jwt || src?.authToken || null;
  const user = src?.user || (src?.email ? src : null);
  return { token, user };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  // Install the request/response interceptors on first load and run
  // getStoredToken() once to trigger the legacy-token migration.
  useEffect(() => {
    installAxiosInterceptor();
    getStoredToken();
  }, []);

  /* ---------- Real-time profile update (Profile -> Navbar sync) ---------- */
  // Merges new profile fields into user state and persists them,
  // stripping token fields so storage keeps user data only.
  const updateUser = useCallback((newData) => {
    setUser((prev) => {
      const updated = { ...(prev || {}), ...newData };
      const { token: _t, accessToken: _at, ...userOnly } = updated;
      try {
        localStorage.setItem('userInfo', JSON.stringify(userOnly));
      } catch {
        /* quota errors ignored */
      }
      return userOnly;
    });
  }, []);

  /* ---------- Session persist ---------- */
  // Guarantees the token and sanitized user profile are both saved
  // after a successful login/verification. Storage failures are
  // swallowed so an intermittent quota/block doesn't crash the flow.
  const persistSession = useCallback((token, userData) => {
    if (token) {
      try {
        localStorage.setItem('token', token);
      } catch {
        /* ignore */
      }
    }
    if (userData) {
      const { token: _t, accessToken: _at, ...userOnly } = userData;
      setUser(userOnly);
      try {
        localStorage.setItem('userInfo', JSON.stringify(userOnly));
      } catch {
        /* ignore */
      }
    }
  }, []);

  /* ---------- REGISTER (STEP 1) ---------- */
  // OTP flow: registering does NOT log the user in. The backend
  // responds 201 with an "OTP sent" message only; no session is
  // persisted yet. The HTTP status is passed through so Register.jsx
  // can detect 409 duplicates and show field-level errors.
  const register = useCallback(async (userData) => {
    try {
      const { data } = await authAPI.register(userData);
      const { token, user: newUser } = extractAuthData(data);
      // Edge case: if the backend returns a token (OTP-less flow),
      // establish the session anyway.
      if (token && newUser) persistSession(token, newUser);
      return {
        success: true,
        email: data?.email || userData?.email,
        message: data?.message || 'Account created! Please verify your email.',
      };
    } catch (err) {
      return {
        success: false,
        status: err.response?.status, // 409 duplicate, 400 validation, etc.
        message: err.response?.data?.message || 'Registration failed. Please try again.',
      };
    }
  }, []);

  /* ---------- VERIFY OTP (STEP 2) ---------- */
  // Backend returns 200 with the user object plus token, so a
  // successful OTP check doubles as an auto-login. The status is
  // surfaced to callers (e.g. 429 = too many attempts, 410 expired,
  // 400 invalid OTP) so the UI can react appropriately.
  const verifyOtp = useCallback(async (email, otp) => {
    try {
      const { data } = await authAPI.verifyOtp(email, otp);
      const { token, user: userData } = extractAuthData(data);

      if (!token) {
        return { success: false, status: 200, message: 'Verification succeeded but no token received. Please login manually.' };
      }
      persistSession(token, userData);
      return { success: true, status: 200, data, message: data?.message || 'Account verified successfully!' };
    } catch (err) {
      return {
        success: false,
        status: err.response?.status,
        message: err.response?.data?.message || 'OTP verification failed. Please try again.',
      };
    }
  }, []);

  /* ---------- RESEND OTP ---------- */
  // Re-requests an OTP email. Falls back to the register endpoint when
  // this route is unavailable (404/405), and propagates the status so
  // cooldown errors (429) can be handled in the UI.
  const resendOtp = useCallback(
    async (email) => {
      try {
        const { data } = await authAPI.resendOtp(email);
        return { success: true, status: 200, message: data?.message || 'A new OTP has been sent to your email.' };
      } catch (err) {
        if (err.response?.status === 404 || err.response?.status === 405) {
          return register({ email });
        }
        return {
          success: false,
          status: err.response?.status,
          message: err.response?.data?.message || 'Could not resend OTP. Please try again.',
        };
      }
    },
    [register]
  );

  /* ---------- LOGIN ---------- */
  // Backend returns the sanitized user spread with a token; the token
  // is located via extractAuthData, so minor response shape changes
  // stay safe. Persistence is verified before reporting success.
  const login = useCallback(async (email, password) => {
    try {
      const { data } = await authAPI.login(email, password);
      const { token, user: userData } = extractAuthData(data);

      if (!token) {
        // No token means something went wrong (e.g. dev env mismatch)
        console.error('Login: no token in backend response!', data);
        return false;
      }

      persistSession(token, userData);

      // Double-check the token actually landed in storage
      if (!localStorage.getItem('token')) {
        console.error('Login: token save failed (storage blocked?)');
        return false;
      }

      return true;
    } catch (err) {
      // needsVerification lets the caller route to the OTP page
      if (err.response?.data?.needsVerification) {
        err.needsVerification = true;
        err.email = err.response?.data?.email;
      }
      console.warn('Login failed:', err.response?.data?.message);
      return false;
    }
  }, []);

  /* ---------- LOGOUT ---------- */
  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // ===== DERIVED CONTEXT VALUE =====
  const value = useMemo(
    () => ({
      user,
      isLoggedIn: !!user,
      isAdmin: user?.role === 'proprietor',
      login,
      register,
      verifyOtp,
      resendOtp,
      logout,
      updateUser,
    }),
    [user, login, register, verifyOtp, resendOtp, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ===== HOOK =====
// Defensive accessor: if a component renders outside an
// AuthProvider, return the safe no-op shape instead of crashing.
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (ctx) return ctx;
  return {
    user: null,
    isLoggedIn: false,
    isAdmin: false,
    login: async () => false,
    register: async () => ({ success: false, message: 'Auth provider missing' }),
    verifyOtp: async () => ({ success: false, message: 'Auth provider missing' }),
    resendOtp: async () => ({ success: false, message: 'Auth provider missing' }),
    logout: () => {},
    updateUser: () => {},
  };
};