import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import logo from '../assets/Logo.png';
import { FiMail, FiArrowRight, FiRefreshCw } from 'react-icons/fi';
import api from '../services/api';

/* =====================================================================
   LOCAL ACTION BUTTON (shared with Login.jsx — ripple + shimmer effect)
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
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:bg-[#2a2a2a] disabled:text-gray-500 disabled:shadow-none';

  /* Click feedback: a ripple is sized to cover the host button, anchored
     at the click point, and removed once its animation finishes. */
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

/* =====================================================================
   FORGOT PASSWORD — TWO-STEP PASSWORD RESET ENTRY
   Step 1 posts the user's email to trigger an OTP email; Step 2 verifies
   the 6-digit code. On success the API returns a short-lived resetToken
   which is forwarded (with the email) to /reset-password via router
   state, where the actual password change happens.
   ===================================================================== */
const ForgotPassword = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState(1); // 1 = Email, 2 = OTP
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // ===== STEP 1: SEND RESET CODE =====
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.error('Missing Email', 'Please enter your registered email address.');
      return;
    }

    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      toast.success('Reset Code Sent 📧', data.message || 'Check your inbox for the 6-digit code.');
      setStep(2);
    } catch (err) {
      toast.error(
        'Request Failed',
        err.response?.data?.message || 'Something went wrong. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ===== STEP 2: VERIFY OTP =====
  /* Exchanges the OTP for a reset token, then passes it through router
     state so the Reset Password page can authenticate the change. */
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/verify-reset-otp', { email, otp });
      toast.success('Code Verified ✅', 'Redirecting you to reset your password...');
      navigate('/reset-password', {
        state: { email, resetToken: data.resetToken },
      });
    } catch (err) {
      toast.error(
        'Invalid Code',
        err.response?.data?.message || 'The code you entered is incorrect or expired.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  /* Keeps the field numeric and capped at 6 digits regardless of input. */
  const handleOtpChange = (e) => {
    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
  };

  return (
    <div className="h-screen w-full bg-[#0f0f0f] flex overflow-hidden font-sans">

      {/* ===== LEFT SIDE — HERO IMAGE (matches Login page) ===== */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=2070&auto=format&fit=crop"
          alt="Concert Stage"
          className="absolute inset-0 w-full h-full object-cover opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] via-[#0f0f0f]/70 to-transparent"></div>

        <div className="relative z-10 flex flex-col justify-end p-16 w-full">
          <h1 className="text-5xl font-bold text-white mb-4 leading-tight drop-shadow-[0_5px_15px_rgba(0,0,0,0.8)]">
            NO STRESS <br />
            <span className="text-[#43B062] drop-shadow-[0_5px_15px_rgba(67,176,98,0.5)]">WE'VE GOT YOU COVERED</span>
          </h1>
          <p className="text-gray-200 text-lg max-w-md drop-shadow-lg">
            Forgot your password? No worries. Enter your email and we'll send you a secure reset code to get you back on stage.
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE — FORM CONTAINER ===== */}
      <div className="w-full lg:w-1/2 h-full relative flex flex-col items-center">

        {/* ===== HEADER — BRAND + STEP INDICATOR ===== */}
        <div className="w-full max-w-md flex flex-col items-center pt-12 pb-4 z-20 bg-[#0f0f0f]">

          {/* Brand (same as Login) */}
          <div className="flex items-center justify-center gap-3 mb-6 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logo} alt="TP Sound Logo" className="w-10 h-10 object-contain" />
            <div>
              <h1 className="text-[#43B062] font-bold text-xl leading-tight">TP Sound &</h1>
              <p className="text-gray-400 text-xs tracking-widest uppercase">Musical Gear Rentals</p>
            </div>
          </div>

          {/* Two-step progress indicator; the first dot shows a checkmark
              once the email step has been completed. */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-full bg-[#43B062] text-black flex items-center justify-center text-sm font-bold shadow-[0_0_12px_rgba(67,176,98,0.4)]">
              {step >= 2 ? '✓' : '1'}
            </div>
            <div className={`h-0.5 w-12 transition-colors duration-500 ${step >= 2 ? 'bg-[#43B062]' : 'bg-[#2a2a2a]'}`}></div>
            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 ${step >= 2 ? 'bg-[#43B062] text-black shadow-[0_0_12px_rgba(67,176,98,0.4)]' : 'bg-[#1a1a1a] border border-[#2a2a2a] text-gray-500'}`}>
              2
            </div>
          </div>

          <div className="text-center">
            <h2 className="text-3xl font-serif text-white mb-2">
              {step === 1 ? 'Forgot Password' : 'Check Your Email'}
            </h2>
            <p className="text-gray-400 text-sm">
              {step === 1
                ? 'Enter your registered email to receive a reset code.'
                : `We sent a 6-digit code to ${email}.`}
            </p>
          </div>
        </div>

        {/* ===== SCROLLABLE FORM AREA ===== */}
        <div className="w-full max-w-md px-6 overflow-y-auto custom-scrollbar flex-grow flex flex-col justify-center">
          <div className="pb-10">

            {/* ===== STEP 1: EMAIL ===== */}
            {step === 1 && (
              <form onSubmit={handleSendOtp} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                  <div className="relative group">
                    <FiMail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-3.5 pl-12 pr-4 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                      placeholder="Enter your email"
                    />
                  </div>
                </div>

                <ActionButton
                  type="submit"
                  disabled={isLoading}
                  full
                  className="py-4 mt-6 text-base"
                >
                  {isLoading ? 'Sending...' : 'Send Reset Code'}
                  {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
                </ActionButton>
              </form>
            )}

            {/* ===== STEP 2: OTP ===== */}
            {step === 2 && (
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
                    6-Digit Reset Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={otp}
                    onChange={handleOtpChange}
                    className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-4 px-4 text-white text-2xl text-center tracking-[14px] focus:outline-none focus:border-[#43B062] transition-all placeholder-gray-600"
                    placeholder="••••••"
                  />
                </div>

                <ActionButton
                  type="submit"
                  disabled={isLoading || otp.length !== 6}
                  full
                  className="py-4 mt-6 text-base"
                >
                  {isLoading ? 'Verifying...' : 'Verify Code'}
                  {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
                </ActionButton>

                {/* Resend reuses the Step 1 handler since the email is
                    already known at this point. */}
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-[#43B062] transition-colors"
                >
                  <FiRefreshCw className="text-xs" />
                  Didn't receive the code? <span className="text-[#43B062] font-medium">Resend</span>
                </button>
              </form>
            )}

            {/* ===== BACK TO LOGIN ===== */}
            <p className="text-center text-gray-400 text-sm mt-8">
              Remembered it?{' '}
              <Link to="/login" className="text-[#43B062] hover:underline font-medium">
                Back to Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;