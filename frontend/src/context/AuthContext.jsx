import { createContext, useState, useContext } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // 👇 පළමු render එකට කලින්ම localStorage කියවනවා — flash එක නැති!
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem('userInfo');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  // 🆕 Real-time profile update — Profile page eken save karama
  // meka call wela context + localStorage dekama updated wyanawa.
  // setUser call una(n) component ekawalata context eken
  // kiyawana okkoma values (Profile cards, Navbar, etc.) INSTANT re-render wenawa.
  const updateUser = (newData) => {
    setUser((prev) => {
      const updated = { ...prev, ...newData };
      localStorage.setItem('userInfo', JSON.stringify(updated));
      return updated;
    });
  };

  // Login function
  // NOTE: Success/Error messages Login.jsx eken glass toast eken pennanawa.
  // Meken duplicate toasts dan na — meka witharak true/false return karanawa.
  const login = async (email, password) => {
    try {
      const { data } = await axios.post('http://localhost:5000/api/auth/login', {
        email,
        password,
      });

      setUser(data);
      localStorage.setItem('userInfo', JSON.stringify(data));
      return true;
    } catch (error) {
      // ❌ Toast eka methanata NA — Login.jsx eken pennanawa
      console.warn('Login failed:', error.response?.data?.message);
      return false;
    }
  };

  // Register function
  // NOTE: Success message eka Register.jsx eken glass toast eken pennanna one
  // (backend eken extra message ekak ona nam 'message' eken return karanna puluwan)
  const register = async (userData) => {
    try {
      const { data } = await axios.post('http://localhost:5000/api/auth/register', userData);

      setUser(data);
      localStorage.setItem('userInfo', JSON.stringify(data));
      return { success: true, message: data.message || '' };
    } catch (error) {
      // ❌ Toast eka methanata NA — Register.jsx eken pennanawa
      const msg = error.response?.data?.message || 'Registration failed. Please try again.';
      console.warn('Register failed:', msg);
      return { success: false, message: msg };
    }
  };

  // Logout function
  // ❌ Toast eka MEKENATA NA!
  // Navbar eke Logout button eken glass toast eka penannawa —
  // methana toast ekak daala thiyena eka thamai duplicate eka hadila thibbe.
  // Meka witharak state clear karana eka witharak karanne.
  const logout = () => {
    localStorage.removeItem('userInfo');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);