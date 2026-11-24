import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { FiLock, FiBell, FiKey, FiEye, FiEyeOff } from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import ToastContext from '../context/ToastContext';

const API_URL = 'http://localhost:5000/api';

/* =====================================================================
   LOCAL ACTION BUTTON (NeonButton replacement — self-contained)
   ===================================================================== */
function ActionButton({ children, onClick, type = 'button', disabled = false, full = false, className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'bg-[#43B062] text-black font-bold rounded-xl px-7 py-2.5 text-sm cursor-pointer ' +
    'select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] hover:bg-[#4dc76f] ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)] ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100';

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((item) => item.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  return (
    <button type={type} disabled={disabled} onClick={handleClick} className={`${base} ${full ? 'w-full' : ''} ${className}`} {...props}>
      {/* Hover shine sweep */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {/* Click ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

/* ---------- Reusable Password Input with Eye Toggle ---------- */
const PasswordInput = ({ value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg px-4 py-2.5 pr-11
                   text-sm text-white placeholder-gray-600 focus:outline-none
                   focus:border-[#43B062] transition-colors duration-300"
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        tabIndex={-1}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500
                   hover:text-[#43B062] transition-all duration-200 cursor-pointer
                   bg-transparent border-none p-1 flex items-center justify-center"
      >
        {/* ✅ FIXED: FiEye & FiEyeOff were missing from imports (page crash) */}
        {show ? <FiEyeOff size={16} /> : <FiEye size={16} />}
      </button>
    </div>
  );
};

/* ---------- Notification Toggle (persisted) ---------- */
const NotificationToggle = ({ item, savedState, onChange }) => {
  const enabled = savedState[item.key] ?? item.default;

  return (
    <div className="flex items-center justify-between py-4">
      <div>
        <p className="text-white font-medium text-sm">{item.label}</p>
        <p className="text-gray-500 text-xs mt-0.5">{item.desc}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(item.key, !enabled)}
        className={`relative w-11 h-6 rounded-full transition-all duration-300 flex-shrink-0 cursor-pointer ${
          enabled ? 'bg-[#43B062] shadow-[0_0_10px_rgba(67,176,98,0.4)]' : 'bg-[#2a2a2a] hover:bg-[#3a3a3a]'
        }`}
        aria-pressed={enabled}
        role="switch"
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform duration-300 ${
            enabled ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  );
};

/* =====================================================================
   CUSTOMER SETTINGS PAGE
   ===================================================================== */
function CustomerSettings() {
  const [passwords, setPasswords] = useState({ current: '', newPassword: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const { showToast } = useContext(ToastContext);

  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_notification_prefs')) || { emailAlerts: true, whatsappAlerts: false };
    } catch {
      return { emailAlerts: true, whatsappAlerts: false };
    }
  });

  const handlePrefChange = (key, value) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    try {
      localStorage.setItem('tp_notification_prefs', JSON.stringify(updated));
    } catch { /* ignore */ }
    showToast(
      'success',
      'Preference Updated',
      `${key === 'emailAlerts' ? 'Email' : 'WhatsApp'} alerts ${value ? 'enabled' : 'disabled'}.`
    );
  };

  // ---------- Reveal Animations (IntersectionObserver) ----------
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('active'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('active');
        });
      },
      { threshold: 0.1 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // ---------- Password Change ----------
  const handlePasswordChange = async (e) => {
    e.preventDefault();

    if (!passwords.current) {
      showToast('error', 'Current Password Required', 'Please enter your current password.');
      return;
    }
    if (!passwords.newPassword) {
      showToast('error', 'New Password Required', 'Please enter a new password.');
      return;
    }
    if (passwords.newPassword !== passwords.confirm) {
      showToast('error', 'Passwords Do Not Match', 'Please re-enter your new password correctly.');
      return;
    }
    if (passwords.newPassword.length < 6) {
      showToast('error', 'Password Too Short', 'Password must be at least 6 characters long.');
      return;
    }
    if (passwords.current === passwords.newPassword) {
      showToast('error', 'Same Password', 'New password must be different from your current password.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_URL}/users/password`,
        { currentPassword: passwords.current, newPassword: passwords.newPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast('success', 'Password Changed!', 'Your account password has been updated successfully.');
      setPasswords({ current: '', newPassword: '', confirm: '' });
    } catch (err) {
      showToast(
        'error',
        'Password Change Failed',
        err.response?.data?.message || 'Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const notificationItems = [
    { key: 'emailAlerts', label: 'Email Alerts', desc: 'Booking approvals & contract updates via email', default: true },
    { key: 'whatsappAlerts', label: 'WhatsApp Alerts', desc: 'Due-date reminders, booking approvals & return alerts via WhatsApp', default: false },
  ];

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative">
      <Navbar />

      <div className="pt-32 pb-24 w-full px-6 sm:px-10 lg:px-16 xl:px-20 flex-grow">

        {/* ---------- Header ---------- */}
        <div className="mb-12 reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="h-[1px] w-8 bg-gray-600"></div>
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">Account</span>
            <div className="h-[1px] w-8 bg-gray-600"></div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-5 mb-4">
            <h1 className="text-4xl md:text-6xl font-serif font-normal text-white tracking-tight leading-none">
              Your
            </h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none pb-1">
              Settings
            </span>
          </div>

          <p className="text-gray-400 text-sm md:text-base max-w-2xl">
            Manage your security and notification preferences.
          </p>
        </div>

        {/* ---------- Section 1: Security ---------- */}
        <div className="bg-[#131313] border border-[#2a2a2a] rounded-2xl p-6 md:p-8 mb-6 reveal delay-100">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-11 h-11 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20
                            flex items-center justify-center flex-shrink-0">
              <FiLock className="text-[#43B062]" size={18} />
            </div>
            <div>
              <h2 className="text-white font-semibold text-lg font-serif">Security</h2>
              <p className="text-gray-500 text-xs mt-0.5">Change your account password.</p>
            </div>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">Current Password</label>
                <PasswordInput
                  value={passwords.current}
                  onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">New Password</label>
                <PasswordInput
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">Confirm New Password</label>
                <PasswordInput
                  value={passwords.confirm}
                  onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>
            </div>

            <ActionButton type="submit" disabled={loading} className="mt-2">
              <FiKey size={15} /> {loading ? 'Updating...' : 'Change Password'}
            </ActionButton>
          </form>
        </div>

        {/* ---------- Section 2: Notifications ---------- */}
        <div className="bg-[#131313] border border-[#2a2a2a] rounded-2xl p-6 md:p-8 reveal delay-200">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-11 h-11 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20
                            flex items-center justify-center flex-shrink-0">
              <FiBell className="text-[#43B062]" size={18} />
            </div>
            <div>
              <h2 className="text-white font-semibold text-lg font-serif">Notifications</h2>
              <p className="text-gray-500 text-xs mt-0.5">Choose how you want to be alerted.</p>
            </div>
          </div>

          <div className="divide-y divide-[#2a2a2a]">
            {notificationItems.map((item) => (
              <NotificationToggle key={item.key} item={item} savedState={prefs} onChange={handlePrefChange} />
            ))}
          </div>
        </div>

      </div>

      {/* ✅ FIXED: Loader mounts ONLY while loading (conditional render — no open prop dependency) */}
      {loading && <Loader size="md" text="Updating your password..." />}

      <Footer />
    </div>
  );
}

export default CustomerSettings;