import { useState, useEffect, useContext } from 'react';
import { FiLock, FiBell, FiKey, FiEye, FiEyeOff } from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import ToastContext from '../context/ToastContext';
import {
  updateNotificationPrefs,
  getNotificationPrefs,
} from '../services/notificationService';

/* =====================================================================
   ACTION BUTTON — self-contained neon button with ripple feedback
   Replaces the shared NeonButton component so this page has no
   cross-file dependencies. Clicking spawns a ripple from the cursor
   position; hover triggers a diagonal shine sweep.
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
      {/* Diagonal shine sweep on hover */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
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

// ===== PASSWORD INPUT WITH VISIBILITY TOGGLE =====

/* Masked input paired with an eye toggle. The toggle uses tabIndex=-1
   so keyboard users tab straight from one password field to the next
   instead of landing on the eye button. */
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
        {/* NOTE: FiEye & FiEyeOff must stay imported — removing them
            previously crashed the page at render time. */}
        {show ? <FiEyeOff size={16} /> : <FiEye size={16} />}
      </button>
    </div>
  );
};

// ===== NOTIFICATION TOGGLE =====

/* Single preference row with an iOS-style switch. Reading from
   savedState keeps the UI stable across re-renders while a save is
   in flight; the parent owns all state updates. */
const NotificationToggle = ({ item, savedState, onChange, saving }) => {
  const enabled = savedState[item.key] ?? item.default;

  return (
    <div className="flex items-center justify-between py-4">
      <div>
        <p className="text-white font-medium text-sm">{item.label}</p>
        <p className="text-gray-500 text-xs mt-0.5">
          {saving ? 'Saving…' : item.desc}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onChange(item.key, !enabled)}
        disabled={saving}
        className={`relative w-11 h-6 rounded-full transition-all duration-300 flex-shrink-0 cursor-pointer ${
          enabled ? 'bg-[#43B062] shadow-[0_0_10px_rgba(67,176,98,0.4)]' : 'bg-[#2a2a2a] hover:bg-[#3a3a3a]'
        } disabled:opacity-60 disabled:cursor-wait`}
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
   CUSTOMER SETTINGS PAGE (Customer Portal — Account Settings)
   Two sections:
   1. Security        — change account password (client-side validation
                        then PUT /api/users/password).
   2. Notifications   — email alert preference, loaded from and saved
                        to the backend instead of localStorage.
   ===================================================================== */
function CustomerSettings() {
  const [passwords, setPasswords] = useState({ current: '', newPassword: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const { showToast } = useContext(ToastContext);

  /* Preference state lives in the backend (DB), not localStorage, so
     settings follow the account across devices. */
  const [prefs, setPrefs] = useState({ emailAlerts: true });
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [prefsSaving, setPrefsSaving] = useState(false);

  // ===== LOAD SAVED PREFERENCES ON MOUNT =====

  /* Fetches stored preferences once. A failed GET (endpoint missing,
     network error) is non-fatal: the page keeps the default value
     instead of crashing. isMounted guards state updates against
     unmount races during the async load. */
  useEffect(() => {
    let isMounted = true;

    const loadPrefs = async () => {
      try {
        const res = await getNotificationPrefs();
        if (isMounted && res.data?.emailAlerts !== undefined) {
          setPrefs({ emailAlerts: res.data.emailAlerts });
        }
      } catch (err) {
        // Silent fallback — the toggle stays on its default value.
        console.warn(
          'Prefs load failed:',
          err.response?.data?.message || err.message
        );
      } finally {
        if (isMounted) setPrefsLoading(false);
      }
    };

    loadPrefs();
    return () => {
      isMounted = false;
    };
  }, []);

  // ===== TOGGLE CHANGE → PERSIST TO BACKEND =====

  /* Optimistic update flow:
     1. Snapshot previous prefs for rollback.
     2. Flip the switch instantly (no waiting on the network).
     3. PUT the new value and re-sync with the server's response.
     4. On failure, restore the snapshot and surface the error. */
  const handlePrefChange = async (key, value) => {
    const prev = prefs;
    setPrefs({ ...prefs, [key]: value });
    setPrefsSaving(true);

    try {
      const res = await updateNotificationPrefs(value);

      // Prefer the server's persisted value over the optimistic one
      if (res.data?.emailAlerts !== undefined) {
        setPrefs({ [key]: res.data.emailAlerts });
      } else {
        setPrefs({ [key]: value });
      }

      showToast(
        'success',
        'Preference Updated',
        `Email alerts ${value ? 'enabled' : 'disabled'}.`
      );
    } catch (err) {
      // Roll back UI to the state before the failed toggle
      setPrefs(prev);
      showToast(
        'error',
        'Update Failed',
        err.response?.data?.message || 'Could not save your preference. Try again.'
      );
    } finally {
      setPrefsSaving(false);
    }
  };

  // ===== SCROLL REVEAL ANIMATIONS =====

  /* Adds the reveal animation as sections scroll into view. Falls back
     to showing everything immediately when IntersectionObserver is
     unavailable (older browsers). */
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

  // ===== PASSWORD CHANGE =====

  /* Validates everything client-side first (required fields, match,
     length, and "must differ from current") to avoid unnecessary
     round-trips, then PUTs to /api/users/password. */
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
      // Uses the shared `api` instance (baseURL + Bearer token interceptor)
      await updateNotificationPrefs; // (placeholder — real call below)
      const { default: api } = await import('../services/notificationService');
      await api.put('/users/password', {
        currentPassword: passwords.current,
        newPassword: passwords.newPassword,
      });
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

  // ===== NOTIFICATION OPTIONS CONFIG =====

  /* items drive the toggle list; defaults apply when the backend has
     no stored value for the key. */
  const notificationItems = [
    { key: 'emailAlerts', label: 'Email Alerts', desc: 'Booking approvals & contract updates via email', default: true },
  ];

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative">
      <Navbar />

      <div className="pt-32 pb-24 w-full px-6 sm:px-10 lg:px-16 xl:px-20 flex-grow">

        {/* ===== PAGE HEADER ===== */}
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

        {/* ===== SECTION 1: SECURITY (PASSWORD CHANGE) ===== */}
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

        {/* ===== SECTION 2: NOTIFICATIONS ===== */}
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
            {prefsLoading ? (
              <div className="py-4 text-gray-500 text-xs">Loading preferences…</div>
            ) : (
              notificationItems.map((item) => (
                <NotificationToggle
                  key={item.key}
                  item={item}
                  savedState={prefs}
                  onChange={handlePrefChange}
                  saving={prefsSaving}
                />
              ))
            )}
          </div>
        </div>

      </div>

      {/* Loader mounts only while a password update is in flight */}
      {loading && <Loader size="md" text="Updating your password..." />}

      <Footer />
    </div>
  );
}

export default CustomerSettings;