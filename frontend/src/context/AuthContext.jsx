import { createContext, useState, useContext, useCallback, useMemo, useEffect } from 'react';
import axios from 'axios';
import { authAPI } from '../services/api';

/* ============================================================
   🔧 SHARED CONFIG — Profile.jsx / Navbar.jsx walata meka import
   karanna puluwan (API_URL + token helpers duplicated na)
   ============================================================ */
export const API_URL = 'http://localhost:5000/api';

/* 🔑 Token read — priority order:
   1. 'token' key (standard)
   2. 'userInfo' eke nested token (legacy/fallback) */
export const getStoredToken = () => {
  try {
    const direct = localStorage.getItem('token');
    if (direct && direct !== 'null' && direct !== 'undefined') return direct;

    // Fallback: userInfo eken extract (purana sessions cover karanna)
    const raw = localStorage.getItem('userInfo');
    if (raw) {
      const parsed = JSON.parse(raw);
      const nested = parsed?.token || parsed?.accessToken;
      if (nested) {
        // Self-heal: token eka proper key ekata migrate karanawa
        localStorage.setItem('token', nested);
        return nested;
      }
    }
    return null;
  } catch {
    return null;
  }
};

/* 🛠 Ready-made auth header — safe buildAuthHeaders */
export const buildAuthHeaders = () => {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/* 🧹 Full session clear */
export const clearSession = () => {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
  } catch {
    /* storage blocked — ignore */
  }
};

/* 🧺 Persisted user safely read + parse */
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

/* ============================================================
   ⚡ GLOBAL AXIOS INTERCEPTOR — hama request ekakatama
   automatic auth header. Meken pages walin manual headers
   danna one na (TrackBooking, Profile, MyBookings... okkoma).
   ============================================================ */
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

  // 401 awoth stale session eka auto-clear (expired/invalid token)
  axios.interceptors.response.use(
    (res) => res,
    (err) => {
      if (err.response?.status === 401) {
        // Login/Register endpoints 401 ganna eka normal — clear karanna epa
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

/* ============================================================
   Context — default (safety) shape
   ============================================================ */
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

/* 🔑 Response shape handling — backend eken ena HAMA format ekak cover:
   - { token, user: {...} }
   - { ...userFields, token }        ← oyage backend eke format eka (sanitizeUser + token spread)
   - { accessToken, user: {...} }
   - { data: { token, user } }       ← some wrappers */
const extractAuthData = (data) => {
  const src = data?.data && typeof data.data === 'object' && !data.data.email ? data.data : data;
  const token =
    src?.token || src?.accessToken || src?.jwt || src?.authToken || null;
  const user = src?.user || (src?.email ? src : null);
  return { token, user };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  // 🚀 App load unama interceptor install + stale token self-heal
  useEffect(() => {
    installAxiosInterceptor();
    getStoredToken(); // fallback migration trigger
  }, []);

  /* ---------- Real-time profile update (Profile → Navbar sync) ---------- */
  const updateUser = useCallback((newData) => {
    setUser((prev) => {
      const updated = { ...(prev || {}), ...newData };
      const { token: _t, accessToken: _at, ...userOnly } = updated;
      try {
        localStorage.setItem('userInfo', JSON.stringify(userOnly));
      } catch {
        /* quota errors ignore */
      }
      return userOnly;
    });
  }, []);

  /* 💾 Session persist — token GUARANTEED save wenawa */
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

  /* ---------- REGISTER (STEP 1) ----------
     OTP flow: register ekedi login wenne NA.
     Backend 201 + "OTP sent" witharai. Session persist karanne NA.
     🆕 status ekath return karanawa — Register.jsx 409 duplicates
        field-level errors widiyata identify karanna eka ganna. */
  const register = useCallback(async (userData) => {
    try {
      const { data } = await authAPI.register(userData);
      const { token, user: newUser } = extractAuthData(data);
      // Edge case: backend eken token awoth (OTP-less flow) — handle anyway
      if (token && newUser) persistSession(token, newUser);
      return {
        success: true,
        email: data?.email || userData?.email,
        message: data?.message || 'Account created! Please verify your email.',
      };
    } catch (err) {
      return {
        success: false,
        status: err.response?.status, // 🆕 409 (duplicate), 400 (validation) etc.
        message: err.response?.data?.message || 'Registration failed. Please try again.',
      };
    }
  }, []);

  /* ---------- VERIFY OTP (STEP 2) ----------
     ✅ Backend: 200 OK + { ...user, token } → auto-login session persist
     🆕 status ekath return karanawa (429 = too many attempts etc.) */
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
        status: err.response?.status, // 🆕 400 invalid OTP, 429 too many attempts, 410 expired
        message: err.response?.data?.message || 'OTP verification failed. Please try again.',
      };
    }
  }, []);

  /* ---------- RESEND OTP ----------
     🆕 status ekath return karanawa (429 cooldown errors cover karanna) */
  const resendOtp = useCallback(
    async (email) => {
      try {
        const { data } = await authAPI.resendOtp(email);
        return { success: true, status: 200, message: data?.message || 'A new OTP has been sent to your email.' };
      } catch (err) {
        // 404/405 → endpoint nathi nam fallback: register eken aye OTP yawanna
        if (err.response?.status === 404 || err.response?.status === 405) {
          return register({ email });
        }
        return {
          success: false,
          status: err.response?.status, // 🆕 429 = "please wait X seconds" cooldown
          message: err.response?.data?.message || 'Could not resend OTP. Please try again.',
        };
      }
    },
    [register]
  );

  /* ---------- LOGIN ----------
     ✅ Backend: { ...sanitizeUser(user), token } — extractAuthData eken
     token eka catch karanawa. VerifyResponse shape wenas unath safe. */
  const login = useCallback(async (email, password) => {
    try {
      const { data } = await authAPI.login(email, password);
      const { token, user: userData } = extractAuthData(data);

      if (!token) {
        // Backend eken token awoth na — mokak hari wela (dev env mismatch etc.)
        console.error('Login: no token in backend response!', data);
        return false;
      }

      persistSession(token, userData);

      // ✅ Double-check: token eka save unada kiyala verify
      if (!localStorage.getItem('token')) {
        console.error('Login: token save failed (storage blocked?)');
        return false;
      }

      return true;
    } catch (err) {
      // needsVerification = true nam ayepa OTP page ekata yanna puluwan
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

  /* ---------- Derived values ---------- */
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

/* 🛟 Defensive hook */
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