import { useState, useEffect, useContext } from 'react'; // ✅ useEffect add kala
import {
  FiLock, FiEye, FiEyeOff, FiShield, FiUser,
  FiMail, FiCheckCircle, FiAlertTriangle, FiKey,
} from 'react-icons/fi';
import api from '../services/api';
import ToastContext from '../context/ToastContext';

/* =====================================================================
   PREMIUM ACTION BUTTON (cursive-compatible — shine sweep + ripple)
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

/* Per-field eye toggle */
function EyeToggle({ active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#43B062] transition-colors cursor-pointer"
      tabIndex={-1}
    >
      {active ? <FiEyeOff size={15} /> : <FiEye size={15} />}
    </button>
  );
}

/* =====================================================================
   ADMIN SETTINGS — WHITE GLASSMORPHISM EDITION
   ✅ FIX: Profile name + email dan /auth/me eken LIVE fetch wenawa
      (kalin localStorage fallback witharai thibba — e nisa
       "Admin User / admin@tpsound.lk" penala thibbe.
       Dan backend eken PROPRIETOR_LOCK identity eka enawa:
       "Tony Prabath / tpsound.info@gmail.com" ✅)
   ===================================================================== */
function AdminSettings() {
  const toastCtx = useContext(ToastContext);
  const { success, error } = toastCtx || {};

  /* Profile details — first paint: localStorage fallback, then /auth/me live fetch */
  const [profile, setProfile] = useState({
    name: localStorage.getItem('adminName') || 'Admin User',
    email: localStorage.getItem('adminEmail') || 'admin@tpsound.lk',
  });

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  /* Per-field visibility states */
  const [show, setShow] = useState({ current: false, next: false, confirm: false });
  const toggleShow = (field) => setShow((s) => ({ ...s, [field]: !s[field] }));

  /* =================================================================
     ✅ NEW: Mount wunama /auth/me eken live profile fetch
     - api instance eken (baseURL + Bearer token auto via interceptor)
     - Backend eken proprietor ta hard-locked identity eka enawa
     - localStorage ekata save + AdminLayout dropdown ekata event
       dispatch (instant sync — reload overweight na)
     ================================================================= */
  useEffect(() => {
    let cancelled = false;

    const fetchProfile = async () => {
      try {
        const { data } = await api.get('/auth/me');
        const u = data.user || data.admin || data;

        if (cancelled) return;

        const name = u.name || u.fullName || 'Admin User';
        const email = u.email || 'admin@tpsound.lk';

        setProfile({ name, email });

        // AdminLayout eke dropdown ekatath kiyanna
        localStorage.setItem('adminName', name);
        localStorage.setItem('adminEmail', email);
        window.dispatchEvent(
          new CustomEvent('tp-admin-profile-updated', { detail: { name, email } })
        );
      } catch (err) {
        console.error('Failed to load profile:', err);
        // Fail unata fallback values (localStorage) witharai pennanne
      }
    };

    fetchProfile();
    return () => { cancelled = true; };
  }, []);

  /* Client-side validation (toast-driven) */
  const validate = () => {
    if (!pw.current || !pw.next || !pw.confirm) {
      error?.('Missing Fields', 'All password fields are required.');
      return false;
    }
    if (pw.next.length < 8) {
      error?.('Password Too Short', 'New password must be at least 8 characters long.');
      return false;
    }
    if (pw.next !== pw.confirm) {
      error?.('Passwords Do Not Match', 'New password and confirmation do not match.');
      return false;
    }
    if (pw.next === pw.current) {
      error?.('Same Password', 'New password must be different from the current one.');
      return false;
    }
    return true;
  };

  /* API call — api instance eken (baseURL + auth header auto via interceptor) */
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);

    api
      .put('/auth/change-password', { currentPassword: pw.current, newPassword: pw.next })
      .then(() => {
        success?.('Password Changed!', 'Your admin password has been updated successfully.');
        setPw({ current: '', next: '', confirm: '' });
        setShow({ current: false, next: false, confirm: false });
        setFormError('');
      })
      .catch((err) => {
        const msg = err.response?.data?.message || 'Please check your connection and try again.';
        error?.('Update Failed', msg);
      })
      .finally(() => setSaving(false));
  };

  const displayName = profile.name;
  const email = profile.email;

  const glassCard =
    'bg-white/[0.08] backdrop-blur-2xl backdrop-saturate-150 border border-white/[0.16] ' +
    'rounded-2xl shadow-[0_8px_40px_0_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.2),inset_0_-1px_0_0_rgba(255,255,255,0.05)]';

  const inputBase =
    'w-full bg-white/[0.08] border border-white/[0.15] rounded-lg pl-11 pr-11 py-2.5 text-sm text-white ' +
    'placeholder-gray-500 focus:outline-none focus:bg-white/[0.14] ' +
    'focus:border-[#43B062]/60 focus:shadow-[0_0_12px_-2px_rgba(67,176,98,0.4)] transition-all duration-300';

  return (
    <div className="fade-up">
      <style>{`
        .fade-up { animation: fadeUp 0.4s ease-out both; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ---------- Heading (cursive accent) ---------- */}
      <div className="mb-8">
        <div className="flex items-center gap-4 mb-3">
          <div className="h-[1px] w-8 bg-[#43B062]/50"></div>
          <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">Account</span>
          <div className="h-[1px] w-8 bg-[#43B062]/50"></div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-2 sm:gap-4 mb-2">
          <h1 className="text-3xl lg:text-4xl font-serif font-normal text-white tracking-tight leading-none">
            Profile
          </h1>
          <span className="font-['Dancing_Script'] text-[#43B062] drop-shadow-[0_0_10px_rgba(67,176,98,0.35)] text-3xl lg:text-4xl leading-none pb-1">
            Settings
          </span>
        </div>
        <p className="text-gray-400 text-sm">
          Manage proprietor account credentials &amp; security.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ============== LEFT: Profile card — ✅ LIVE name + email ============== */}
        <section className={`${glassCard} lg:col-span-1 overflow-hidden`}>
          <div className="relative px-6 py-8 border-b border-white/[0.12] overflow-hidden">
            <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-80"></div>

            <div className="flex flex-col items-center text-center">
              <div className="ring-4 ring-[#43B062]/30 rounded-full">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#43B062] to-[#2d7a42] flex items-center justify-center shadow-[0_0_24px_rgba(67,176,98,0.5)]">
                  <span className="text-3xl font-bold text-black uppercase">{displayName.charAt(0)}</span>
                </div>
              </div>

              <h2 className="mt-4 text-lg font-bold text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.1)]">{displayName}</h2>
              <p className="text-xs text-gray-300 mt-0.5">T.P. Sound &amp; Musical Gear Rentals</p>

              <span className="inline-flex items-center gap-1.5 mt-3 text-[9px] uppercase tracking-wider font-bold text-[#43B062] bg-white/[0.14] border border-[#43B062]/40 px-2.5 py-1 rounded-lg shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#43B062] shadow-[0_0_6px_rgba(67,176,98,0.9)]"></span>
                Admin Account
              </span>
            </div>
          </div>

          <div className="px-6 py-5 flex flex-col gap-3">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/[0.07] border border-white/[0.13]">
              <FiUser size={14} className="text-[#43B062] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500">Full Name</span>
                <span className="text-sm text-gray-100 truncate">{displayName}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/[0.07] border border-white/[0.13]">
              <FiMail size={14} className="text-[#43B062] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500">Email</span>
                <span className="text-sm text-gray-100 truncate">{email}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/[0.07] border border-white/[0.13]">
              <FiShield size={14} className="text-[#43B062] shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500">Role</span>
                <span className="text-sm text-gray-100">Proprietor (Full Access)</span>
              </div>
            </div>
          </div>
        </section>

        {/* ============== RIGHT: Change Password ============== */}
        <section className={`${glassCard} lg:col-span-2`}>
          <div className="relative px-6 py-5 border-b border-white/[0.12] overflow-hidden">
            <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-80"></div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/[0.12] border border-white/[0.18] flex items-center justify-center">
                <FiLock size={15} className="text-[#43B062]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Security</h3>
                <p className="text-[11px] text-gray-400">
                  Use at least 8 characters. Keep it private — this is the only admin login.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-6 flex flex-col gap-4">

            {formError && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5604C]/10 border border-[#E5604C]/30 text-xs text-[#E5604C]">
                <FiAlertTriangle size={14} className="shrink-0" />
                {formError}
              </div>
            )}

            {/* Current Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-300 tracking-wide">Current Password</label>
              <div className="relative">
                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={15} />
                <input
                  type={show.current ? 'text' : 'password'}
                  name="current"
                  value={pw.current}
                  onChange={(e) => setPw({ ...pw, current: e.target.value })}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                  className={inputBase}
                />
                <EyeToggle active={show.current} onClick={() => toggleShow('current')} />
              </div>
            </div>

            {/* New + Confirm */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-300 tracking-wide">New Password</label>
                <div className="relative">
                  <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={15} />
                  <input
                    type={show.next ? 'text' : 'password'}
                    name="next"
                    value={pw.next}
                    onChange={(e) => setPw({ ...pw, next: e.target.value })}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    className={inputBase}
                  />
                  <EyeToggle active={show.next} onClick={() => toggleShow('next')} />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-300 tracking-wide">Confirm New Password</label>
                <div className="relative">
                  <FiCheckCircle
                    className={`absolute left-4 top-1/2 -translate-y-1/2 ${pw.confirm && pw.confirm === pw.next ? 'text-[#43B062]' : 'text-gray-500'}`}
                    size={15}
                  />
                  <input
                    type={show.confirm ? 'text' : 'password'}
                    name="confirm"
                    value={pw.confirm}
                    onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                    placeholder="Re-type new password"
                    autoComplete="new-password"
                    className={inputBase + (pw.confirm && pw.confirm === pw.next ? ' !border-[#43B062]/60' : '')}
                  />
                  <EyeToggle active={show.confirm} onClick={() => toggleShow('confirm')} />
                </div>
              </div>
            </div>

            {/* Note */}
            <div className="flex items-start gap-2 px-4 py-3 rounded-lg bg-white/[0.06] border border-white/[0.13] text-[11px] text-gray-300">
              <FiShield size={14} className="text-[#43B062] mt-0.5 shrink-0" />
              <span>
                For your security, all admin sessions use a single authenticated proprietor
                account. Changing the password here protects booking approvals, check-ins,
                and PDF contract generation.
              </span>
            </div>

            {/* Submit */}
            <div className="flex justify-end pt-1">
              <ActionButton type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <FiKey size={15} />
                    Update Password
                  </>
                )}
              </ActionButton>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

export default AdminSettings;