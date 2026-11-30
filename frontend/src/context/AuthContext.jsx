import { createContext, useState, useContext, useCallback, useMemo } from 'react';
import axios from 'axios';
import { authAPI } from '../services/api';

/* ============================================================
   🔧 SHARED CONFIG — Profile.jsx / Navbar.jsx ekata meka import
   karanna puluwan (API URL + token helpers duplicated na)
   ============================================================ */
export const API_URL = 'http://localhost:5000/api';

// 🔑 Token eka localStorage 'token' key eken WITHARAK read karanawa.
export const getStoredToken = () => {
  try {
    return localStorage.getItem('token') || null;
  } catch {
    return null;
  }
};

// 🛠 Axios request ekekata ready auth header — auth eka thiyenawada check karala.
export const buildAuthHeaders = () => {
  const token = getStoredToken();
  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
};

// 🧹 Session eka full clear (token + userInfo + stale axios defaults)
export const clearSession = () => {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
  } catch {
    /* storage blocked — ignore */
  }
};

// 🧺 Persisted user safely read + parse
const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('userInfo');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // userInfo eke token store karanne na — sanitary state safe
    const { token: _t, ...userOnly } = parsed || {};
    return userOnly;
  } catch {
    clearSession();
    return null;
  }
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

// 🔑 Response shape { token, user } or { ...userData, token } dekama handle
const extractAuthData = (data) => {
  const token = data?.token || data?.accessToken || null;
  const user = data?.user || data;
  return { token, user };
};

export const AuthProvider = ({ children }) => {
  // 🚀 First render ekata kalin localStorage eken — login flash ekak na!
  const [user, setUser] = useState(readStoredUser);

  /* ---------- Real-time profile update (Profile page → Navbar sync) ---------- */
  const updateUser = useCallback((newData) => {
    setUser((prev) => {
      const updated = { ...(prev || {}), ...newData };
      const { token: _t, ...userOnly } = updated;
      try {
        localStorage.setItem('userInfo', JSON.stringify(userOnly));
      } catch {
        /* quota errors ignore */
      }
      return userOnly;
    });
  }, []);

  // 💾 Persist session helper (login + verifyOtp dekama use karanawa — DRY)
  const persistSession = useCallback((token, userData) => {
    if (token) {
      try { localStorage.setItem('token', token); } catch { /* ignore */ }
    }
    if (userData) {
      const { token: _t, ...userOnly } = userData;
      setUser(userOnly);
      try {
        localStorage.setItem('userInfo', JSON.stringify(userOnly));
      } catch { /* ignore */ }
    }
  }, []);

  /* ---------- REGISTER (STEP 1) ----------
     ⚠️ OTP flow: Register ekedi login wenne NA!
     Backend eken 201 + "OTP sent" response eka witharai enne.
     Token/session persist karanne NA — OTP verify ekata passe witharai. */
  const register = useCallback(async (userData) => {
    try {
      const { data } = await authAPI.register(userData);
      // Backend eken token eka awoth (OTP-less flow) — handle karanawa anyway
      const { token, user: newUser } = extractAuthData(data);
      if (token) persistSession(token, newUser);
      return { success: true, message: data?.message || 'Account created! Please verify your email.' };
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Registration failed. Please try again.';
      return { success: false, message: msg };
    }
  }, []);

  /* ---------- VERIFY OTP (STEP 2) ----------
     ✅ Backend eken: 200 OK + { token, user } (isVerified: true)
     Meken passe auto-login — session persist wenawa. */
  const verifyOtp = useCallback(async (email, otp) => {
    try {
      const { data } = await authAPI.verifyOtp(email, otp);
      const { token, user: userData } = extractAuthData(data);

      if (!token) {
        return { success: false, message: 'Verification succeeded but no token received.' };
      }

      persistSession(token, userData);
      return { success: true, data, message: data?.message || 'Account verified successfully!' };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'OTP verification failed. Please try again.',
      };
    }
  }, []);

  /* ---------- RESEND OTP ----------
     /auth/resend-otp endpoint eka thiyelum nathelum wada karanawa:
     Endpoint eka nathi nam register eka aye call karala OTP eka trigger karanawa. */
  const resendOtp = useCallback(async (email) => {
    try {
      const { data } = await authAPI.resendOtp(email);
      return { success: true, message: data?.message || 'A new OTP has been sent to your email.' };
    } catch (err) {
      // 404/405 → endpoint eka nathi nisa fallback: register eken aye OTP yawanna
      if (err.response?.status === 404 || err.response?.status === 405) {
        return register({ email });
      }
      return {
        success: false,
        message: err.response?.data?.message || 'Could not resend OTP. Please try again.',
      };
    }
  }, [register]);

  /* ---------- LOGIN ---------- */
  const login = useCallback(async (email, password) => {
    try {
      const { data } = await authAPI.login(email, password);
      const { token, user: userData } = extractAuthData(data);

      persistSession(token, userData);
      return true;
    } catch (err) {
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

/* 🛟 Defensive hook — context eka nokiywoth safe defaults (throw wenne na) */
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