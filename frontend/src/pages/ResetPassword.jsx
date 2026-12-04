import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import logo from '../assets/Logo.png';
import { FiLock, FiEye, FiEyeOff, FiArrowRight, FiCheck, FiX } from 'react-icons/fi';
import api from '../services/api';

// ===== LOCAL ACTION BUTTON =====
// Same neon button as Login.jsx: hover lift, shine sweep, click ripple.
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
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:bg-[#2a2a2a] disabled:text-gray-500 disabled:shadow-none';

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
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

// ===== PASSWORD STRENGTH METER =====
// Live checklist-based meter: 4 criteria, scored 0-3. Shows color bars,
// a strength label, and a per-criterion checklist that updates as the user types.
const StrengthMeter = ({ password }) => {
  const checks = useMemo(() => ([
    { label: 'At least 6 characters', ok: password.length >= 6 },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(password) },
    { label: 'One number', ok: /[0-9]/.test(password) },
    { label: 'One special character', ok: /[^A-Za-z0-9]/.test(password) },
  ]), [password]);

  const passed = checks.filter((c) => c.ok).length;
  const strength = passed <= 1 ? 0 : passed <= 2 ? 1 : passed <= 3 ? 2 : 3;
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['#ef4444', '#f59e0b', '#eab308', '#43B062'];

  return (
    <div className="mt-3">
      {/* ===== STRENGTH BARS ===== */}
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all duration-500"
            style={{ backgroundColor: i < passed || (strength === 0 && password) ? colors[strength] : '#2a2a2a' }}
          ></div>
        ))}
      </div>
      <p className="text-xs mt-2" style={{ color: password ? colors[strength] : '#6b7280' }}>
        {password ? `Password Strength: ${labels[strength]}` : 'Enter a password'}
      </p>

      {/* ===== CRITERIA CHECKLIST ===== */}
      <ul className="mt-2 space-y-1">
        {checks.map((c) => (
          <li key={c.label} className={`flex items-center gap-2 text-xs transition-colors ${c.ok ? 'text-[#43B062]' : 'text-gray-500'}`}>
            {c.ok ? <FiCheck size={12} /> : <FiX size={12} />}
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
};

// ===== RESET PASSWORD PAGE =====
// Final step of the password recovery flow. Reads email + resetToken passed
// via router state from ForgotPassword, validates match/strength client-side,
// then calls the reset API and redirects to login on success.
const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  // Email and reset token passed in router state from ForgotPassword
  const { email = '', resetToken = '' } = location.state || {};

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Guard: no token means direct access — bounce back to Forgot Password
  useEffect(() => {
    if (!resetToken || !email) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, resetToken, navigate]);

  const handleReset = async (e) => {
    e.preventDefault();

    // Client-side validation before hitting the API
    if (password.length < 6) {
      toast.error('Weak Password', 'Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Mismatch', 'Passwords do not match. Please check and try again.');
      return;
    }

    setIsLoading(true);
    try {
      await api.post('/auth/reset-password', { email, resetToken, password });

      // Success → send user to login to sign in with the new password
      toast.success('Password Reset! 🔐', 'Sign in with your new password to continue.');
      navigate('/login');
    } catch (err) {
      const msg = err.response?.data?.message || 'Something went wrong. Please try again.';
      toast.error('Reset Failed', msg);

      // Expired/invalid token → restart the recovery flow
      if (msg.toLowerCase().includes('expired') || msg.toLowerCase().includes('start again')) {
        setTimeout(() => navigate('/forgot-password', { replace: true }), 2000);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen w-full bg-[#0f0f0f] flex overflow-hidden font-sans">

      {/* ===== LEFT SIDE — HERO IMAGE ===== */}
      {/* Same premium image treatment as the Login page */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=2070&auto=format&fit=crop"
          alt="Concert Stage"
          className="absolute inset-0 w-full h-full object-cover opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] via-[#0f0f0f]/70 to-transparent"></div>

        <div className="relative z-10 flex flex-col justify-end p-16 w-full">
          <h1 className="text-5xl font-bold text-white mb-4 leading-tight drop-shadow-[0_5px_15px_rgba(0,0,0,0.8)]">
            ALMOST THERE <br />
            <span className="text-[#43B062] drop-shadow-[0_5px_15px_rgba(67,176,98,0.5)]">SET YOUR NEW PASSWORD</span>
          </h1>
          <p className="text-gray-200 text-lg max-w-md drop-shadow-lg">
            Create a strong new password for your account and get back to booking premium gear in seconds.
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE — FORM ===== */}
      <div className="w-full lg:w-1/2 h-full relative flex flex-col items-center">

        <div className="w-full max-w-md flex flex-col items-center pt-12 pb-4 z-20 bg-[#0f0f0f]">

          {/* Brand */}
          <div className="flex items-center justify-center gap-3 mb-6 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logo} alt="TP Sound Logo" className="w-10 h-10 object-contain" />
            <div>
              <h1 className="text-[#43B062] font-bold text-xl leading-tight">TP Sound &</h1>
              <p className="text-gray-400 text-xs tracking-widest uppercase">Musical Gear Rentals</p>
            </div>
          </div>

          <div className="text-center">
            <h2 className="text-3xl font-serif text-white mb-2">Set New Password</h2>
            <p className="text-gray-400 text-sm">
              Create a new password for <span className="text-[#43B062] font-medium">{email}</span>
            </p>
          </div>
        </div>

        <div className="w-full max-w-md px-6 overflow-y-auto custom-scrollbar flex-grow flex flex-col justify-center">
          <form onSubmit={handleReset} className="space-y-5 pb-10">

            {/* ===== NEW PASSWORD ===== */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">New Password</label>
              <div className="relative group">
                <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-3.5 pl-12 pr-12 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                  placeholder="At least 6 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>

              {/* Live strength meter */}
              <StrengthMeter password={password} />
            </div>

            {/* ===== CONFIRM PASSWORD ===== */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Confirm Password</label>
              <div className="relative group">
                <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`w-full bg-[#1a1a1a] border rounded-xl py-3.5 pl-12 pr-12 text-white text-sm focus:outline-none transition-all ${
                    confirmPassword && confirmPassword !== password
                      ? 'border-red-500/60'
                      : 'border-[#2a2a2a] focus:border-[#43B062]'
                  }`}
                  placeholder="Re-enter new password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showConfirm ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {confirmPassword && confirmPassword !== password && (
                <p className="text-red-400 text-xs mt-2 flex items-center gap-1.5">
                  <FiX size={12} /> Passwords do not match
                </p>
              )}
              {confirmPassword && confirmPassword === password && (
                <p className="text-[#43B062] text-xs mt-2 flex items-center gap-1.5">
                  <FiCheck size={12} /> Passwords match perfectly
                </p>
              )}
            </div>

            <ActionButton
              type="submit"
              disabled={isLoading}
              full
              className="py-4 mt-6 text-base"
            >
              {isLoading ? 'Resetting...' : 'Reset Password'}
              {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
            </ActionButton>
          </form>

          <p className="text-center text-gray-400 text-sm pb-6">
            Remembered it?{' '}
            <Link to="/login" className="text-[#43B062] hover:underline font-medium">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;