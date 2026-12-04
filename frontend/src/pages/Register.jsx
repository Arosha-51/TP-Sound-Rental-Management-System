import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import logo from '../assets/Logo.png';
import {
  FiUser, FiMail, FiLock, FiPhone, FiCreditCard, FiEye, FiEyeOff, FiX,
  FiCheckCircle, FiArrowRight, FiRefreshCw, FiAlertCircle, FiSkipBack,
  FiShield, FiCheck
} from 'react-icons/fi';

// ===== RIPPLE HOOK =====
// Shared click-ripple effect used by both button variants. Tracks ripple
// position/state and auto-cleans each one after its 600ms animation ends.
function useRipple() {
  const [ripples, setRipples] = useState([]);
  const spawn = (e) => {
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
  };
  return { ripples, spawn };
}

// ===== BRAND MARK =====
// Logo + business name block, reused by both registration and OTP screens.
function BrandMark({ onClick }) {
  return (
    <div
      className="flex items-center justify-center gap-3 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
      onClick={onClick}
    >
      <img src={logo} alt="TP Sound Logo" className="w-11 h-11 object-contain" />
      <div>
        <h1 className="text-[#43B062] font-bold text-xl leading-tight">TP Sound &amp;</h1>
        <p className="text-gray-400 text-xs tracking-[0.2em] uppercase">Musical Gear Rentals</p>
      </div>
    </div>
  );
}

// ===== ACTION BUTTON =====
// Neon primary button: hover lift + shine sweep + click ripple.
function ActionButton({ children, onClick, type = 'button', disabled = false, full = false, className = '', ...props }) {
  const { ripples, spawn } = useRipple();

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

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={(e) => { if (!disabled) spawn(e); if (onClick) onClick(e); }}
      className={`${base} ${full ? 'w-full' : ''} ${className}`}
      {...props}
    >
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

// ===== GHOST BUTTON =====
// Secondary outline button with a green glow sweep and green-tinted ripple.
function GhostButton({ children, onClick, disabled = false, full = true, className = '', ...props }) {
  const { ripples, spawn } = useRipple();

  const base =
    'relative overflow-hidden group/ghost inline-flex items-center justify-center gap-2 ' +
    'bg-transparent border border-[#3a3a3a] text-gray-300 font-bold rounded-xl px-7 py-3 text-sm cursor-pointer ' +
    'select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:bg-[#43B062]/10 hover:border-[#43B062] hover:text-[#43B062] ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'shadow-none hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.5),0_0_0_1px_rgba(67,176,98,0.35)] ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:hover:bg-transparent disabled:hover:border-[#3a3a3a] ' +
    'disabled:hover:text-gray-500 disabled:hover:shadow-none';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => { if (!disabled) spawn(e); if (onClick) onClick(e); }}
      className={`${base} ${full ? 'w-full' : ''} ${className}`}
      {...props}
    >
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-[#43B062]/20 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/ghost:translate-x-[350%]"></span>
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-[#43B062]/30 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

// ===== OTP INPUT =====
// Six single-digit boxes behaving as one field: auto-advance on type,
// backspace moves back, arrow-key navigation, and 6-digit paste support.
function OtpInput({ value, onChange, error }) {
  const inputsRef = useRef([]);
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');

  const focusAt = (i) => inputsRef.current[Math.max(0, Math.min(5, i))]?.focus();

  const handleChange = (i, raw) => {
    const char = raw.replace(/\D/g, '').slice(-1);
    if (!char) return;
    const next = value.padEnd(6, ' ').split('');
    next[i] = char;
    onChange(next.join('').trimEnd());
    if (i < 5) focusAt(i + 1);
  };

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = value.padEnd(6, ' ').split('');
      if (next[i]?.trim()) {
        next[i] = ' ';
        onChange(next.join('').trimEnd());
      } else if (i > 0) {
        next[i - 1] = ' ';
        onChange(next.join('').trimEnd());
        focusAt(i - 1);
      }
    }
    if (e.key === 'ArrowLeft' && i > 0) focusAt(i - 1);
    if (e.key === 'ArrowRight' && i < 5) focusAt(i + 1);
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      onChange(pasted);
      if (pasted.length >= 6) inputsRef.current[5]?.blur();
      else focusAt(pasted.length);
    }
  };

  return (
    <div className={`flex justify-center gap-2.5 sm:gap-3 ${error ? 'animate-[shake_0.4s_ease]' : ''}`}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (inputsRef.current[i] = el)}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={2}
          value={d.trim()}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={`w-11 h-14 sm:w-12 sm:h-14 bg-[#131313] border-2 rounded-xl text-center text-xl font-bold text-white
            focus:outline-none cursor-pointer
            transition-all duration-300 ease-out
            focus:scale-110
            ${error
              ? 'border-red-500 focus:border-red-400'
              : d.trim()
                ? 'border-[#43B062]/70 bg-[#43B062]/[0.06]'
                : 'border-[#2a2a2a] focus:border-[#43B062] focus:bg-[#43B062]/[0.06] focus:shadow-[0_0_16px_-2px_rgba(67,176,98,0.55),0_8px_20px_-8px_rgba(67,176,98,0.35)]'}`}
        />
      ))}
    </div>
  );
}

// ===== REGISTER PAGE =====
// Two-step signup: (1) collect user details with live email/phone/NIC
// validation, (2) email OTP verification with resend throttling and attempt
// limiting. Auth actions (register/verifyOtp/resendOtp) come from AuthContext.
const Register = () => {
  const [step, setStep] = useState('form'); // 'form' | 'otp'

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    nic: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // OTP states
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const timerRef = useRef(null);

  // Validation States
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [nicError, setNicError] = useState('');

  const { register, verifyOtp, resendOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Only mainstream providers are allowed so OTP mails reliably deliver
  const ALLOWED_DOMAINS = [
    'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com',
    'aol.com', 'protonmail.com', 'zoho.com', 'yandex.com', 'mail.com'
  ];
  // Sri Lankan formats: +94xxxxxxxxx / 07xxxxxxxx; NIC: 12 digits or 9 + V/X
  const SL_PHONE_REGEX = /^(?:\+94|0)?7[0-9]{8}$/;
  const SL_NIC_REGEX = /^(?:\d{12}|\d{9}[VvXx])$/;

  // Background resend countdown; runs silently without any visible progress UI
  const startResendTimer = useCallback((seconds = 60) => {
    setResendTimer(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setResendTimer((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => {
    timerRef.current && clearInterval(timerRef.current);
  }, []);

  // Field inputs get inline validation as the user types
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    if (name === 'email' && value) {
      const domain = value.split('@')[1]?.toLowerCase();
      if (domain && !ALLOWED_DOMAINS.includes(domain)) {
        setEmailError('Please use a reliable provider (Gmail, Yahoo, Outlook)');
      } else {
        setEmailError('');
      }
    }

    if (name === 'phone' && value) {
      if (!SL_PHONE_REGEX.test(value)) {
        setPhoneError('Enter a valid Sri Lankan number (e.g., 0771234567)');
      } else {
        setPhoneError('');
      }
    }

    if (name === 'nic' && value) {
      if (!SL_NIC_REGEX.test(value)) {
        setNicError('Valid format: 12 digits or 9 digits + V/X');
      } else {
        setNicError('');
      }
    }
  };

  // ===== STEP 1: SUBMIT DETAILS, SEND OTP =====
  // Validates inline errors and password match, then calls register(). On
  // success, primes OTP state and moves to the verification step.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (emailError || phoneError || nicError) {
      toast.error('Validation Failed', 'Please fix the highlighted fields before proceeding.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Password Mismatch', 'Passwords do not match. Please try again.');
      return;
    }

    setIsLoading(true);
    const { confirmPassword, ...registrationData } = formData;
    const result = await register(registrationData);

    if (result.success) {
      toast.success('Verification Code Sent', `We sent a 6-digit code to ${registrationData.email}.`);
      setAttemptsLeft(5);
      setOtp('');
      setOtpError('');
      startResendTimer(60);
      setTimeout(() => setStep('otp'), 600);
    } else {
      toast.error('Registration Failed', result.message || 'This email or NIC may already be registered.');
    }
    setIsLoading(false);
  };

  // ===== STEP 2: VERIFY OTP =====
  // Full 6 digits required; failed attempts decrement the counter and clear
  // the input. Expired attempts prompt the user to request a fresh code.
  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      setOtpError('Please enter all 6 digits');
      return;
    }
    setOtpError('');
    setIsLoading(true);

    const result = await verifyOtp(formData.email, otp);

    if (result.success) {
      toast.success('Account Verified', `Welcome aboard, ${formData.name.split(' ')[0]}!`);
      setTimeout(() => navigate('/'), 800);
    } else {
      setOtpError(result.message || 'Invalid OTP');
      const remaining = attemptsLeft - 1;
      setAttemptsLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        toast.error('Too Many Attempts', 'Please request a new verification code.');
      }
      setOtp('');
    }
    setIsLoading(false);
  };

  // ===== RESEND OTP =====
  // Throttled by resendTimer; resets attempts and restarts the 60s cooldown.
  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setIsLoading(true);
    const result = await resendOtp(formData.email);
    if (result.success) {
      toast.success('Code Resent', 'Check your email inbox (and spam folder).');
      startResendTimer(60);
      setOtp('');
      setOtpError('');
      setAttemptsLeft(5);
    } else {
      toast.error('Resend Failed', result.message || 'Could not send the code. Please try again.');
    }
    setIsLoading(false);
  };

  const handleBackToForm = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStep('form');
    setOtp('');
    setOtpError('');
    setResendTimer(0);
  };

  return (
    <div className="h-screen w-full bg-[#0f0f0f] flex overflow-hidden font-sans">

      {/* ===== LEFT SIDE — FLOW IMAGE ===== */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1525201548942-d8732f6617a0?q=80&w=2070&auto=format&fit=crop"
          alt="Guitars"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] via-[#0f0f0f]/70 to-transparent"></div>

        <div className="relative z-10 flex flex-col justify-end p-16 w-full">
          <h1 className="text-5xl font-bold text-white mb-4 leading-tight drop-shadow-[0_5px_15px_rgba(0,0,0,0.8)]">
            START YOUR <br />
            <span className="text-[#43B062] drop-shadow-[0_5px_15px_rgba(67,176,98,0.5)]">MUSICAL JOURNEY</span>
          </h1>
          <p className="text-gray-200 text-lg max-w-md drop-shadow-lg">
            Sign up to rent premium gear and manage your bookings all in one place.
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE — FORM / OTP ===== */}
      <div
        className={`w-full lg:w-1/2 h-full relative flex flex-col items-center ${
          step === 'form'
            ? 'overflow-y-auto custom-scrollbar justify-center'
            : 'justify-center'
        }`}
      >

        {/* ===== OTP STEP ===== */}
        {step === 'otp' && (
          <div className="relative w-full max-w-md px-6">
            {/* soft ambient glow behind card */}
            <div className="absolute -inset-8 bg-[#43B062]/[0.05] blur-3xl rounded-full pointer-events-none"></div>

            <div className="relative bg-[#1a1a1a]/60 backdrop-blur-xl border border-white/[0.06] rounded-2xl p-8 sm:p-10 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] animate-fade-in-up flex flex-col items-center">

              {/* Brand */}
              <BrandMark onClick={() => navigate('/')} />

              {/* Divider */}
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-[#43B062]/50 to-transparent my-6"></div>

              {/* Heading */}
              <h2 className="text-3xl font-serif text-white text-center mb-1.5">Verify Your Email</h2>
              <p className="text-gray-400 text-sm text-center mb-7 leading-relaxed">
                Enter the 6-digit code we sent to{' '}
                <span className="text-[#43B062] font-semibold whitespace-nowrap">{formData.email}</span>
              </p>

              {/* OTP Boxes */}
              <OtpInput
                value={otp}
                onChange={(v) => { setOtp(v); setOtpError(''); }}
                error={!!otpError}
              />

              {/* Error / security hint — fixed height so it never shifts the layout */}
              <p className={`h-4 mt-3.5 text-xs flex items-center justify-center gap-1.5 ${otpError ? 'text-red-400' : 'text-gray-500'}`}>
                {otpError ? (
                  <>
                    <FiAlertCircle size={12} />
                    {otpError}
                    {attemptsLeft > 0 && attemptsLeft < 5 && ` — ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left`}
                  </>
                ) : (
                  <>
                    <FiShield size={11} className="text-[#43B062]" />
                    Never share this code with anyone.
                  </>
                )}
              </p>

              {/* Verify Button */}
              <ActionButton
                onClick={handleVerifyOtp}
                disabled={isLoading || otp.length < 6}
                full
                className="py-3.5 mt-5"
              >
                {isLoading ? 'Verifying...' : 'Verify & Create Account'}
                {!isLoading && <FiCheckCircle size={18} />}
              </ActionButton>

              {/* Resend */}
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendTimer > 0 || isLoading}
                className={`mt-5 text-sm font-medium flex items-center gap-1.5 py-1 cursor-pointer
                            bg-transparent border-0 rounded-none transition-colors duration-200 ${
                  resendTimer > 0
                    ? 'text-gray-600 cursor-not-allowed'
                    : 'text-gray-400 hover:text-[#43B062] hover:underline underline-offset-4 decoration-[#43B062]/60'
                }`}
              >
                <FiRefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
                {resendTimer > 0 ? `Resend available in ${resendTimer}s` : "Didn't receive the code? Resend"}
              </button>

              {/* Divider */}
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent my-5"></div>

              {/* Back */}
              <GhostButton onClick={handleBackToForm} disabled={isLoading}>
                <FiSkipBack size={16} className="transition-transform duration-300 group-hover/ghost:-translate-x-1" />
                Back to Registration
              </GhostButton>
            </div>
          </div>
        )}

        {/* ===== FORM STEP ===== */}
        {step === 'form' && (
          <div className="w-full max-w-md px-6 py-10 z-20">
            {/* Brand */}
            <BrandMark onClick={() => navigate('/')} />

            {/* Sign In / Sign Up toggle */}
            <div className="flex justify-center mt-7 mb-6">
              <div className="bg-[#1a1a1a] p-1 rounded-full flex gap-1 border border-[#2a2a2a]">
                <Link
                  to="/login"
                  className="relative overflow-hidden text-gray-400 font-medium px-8 py-2 rounded-full
                             transition-all duration-200 hover:text-[#43B062] active:scale-90 cursor-pointer"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  className="bg-[#43B062] text-black font-semibold px-8 py-2 rounded-full
                             transition-all duration-200 hover:bg-[#4dc76f] hover:shadow-[0_0_16px_rgba(67,176,98,0.5)]
                             hover:scale-[1.03] active:scale-90 cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            </div>

            {/* Heading */}
            <div className="text-center mb-6">
              <h2 className="text-3xl font-serif text-white mb-1">Create an Account</h2>
              <p className="text-gray-400 text-sm">Join us to start renting premium gear.</p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5 animate-fade-in-up">

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Full Name</label>
                  <div className="relative group">
                    <FiUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                    <input
                      type="text" name="name" required value={formData.name} onChange={handleChange}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                      placeholder="Enter full name"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Email Address</label>
                  <div className="relative group">
                    <FiMail className={`absolute left-3 top-1/2 transform -translate-y-1/2 transition-colors ${emailError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
                    <input
                      type="email" name="email" required value={formData.email} onChange={handleChange}
                      className={`w-full bg-[#1a1a1a] border rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none transition-all ${emailError ? 'border-red-500 focus:border-red-500' : 'border-[#2a2a2a] focus:border-[#43B062]'}`}
                      placeholder="Enter email"
                    />
                  </div>
                  {emailError && <p className="text-red-400 text-[10px] mt-1 pl-1">{emailError}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Phone Number</label>
                  <div className="relative group">
                    <FiPhone className={`absolute left-3 top-1/2 transform -translate-y-1/2 transition-colors ${phoneError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
                    <input
                      type="tel" name="phone" required value={formData.phone} onChange={handleChange}
                      className={`w-full bg-[#1a1a1a] border rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none transition-all ${phoneError ? 'border-red-500 focus:border-red-500' : 'border-[#2a2a2a] focus:border-[#43B062]'}`}
                      placeholder="0771234567"
                    />
                  </div>
                  {phoneError && <p className="text-red-400 text-[10px] mt-1 pl-1">{phoneError}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">NIC Number</label>
                  <div className="relative group">
                    <FiCreditCard className={`absolute left-3 top-1/2 transform -translate-y-1/2 transition-colors ${nicError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
                    <input
                      type="text" name="nic" required value={formData.nic} onChange={handleChange}
                      className={`w-full bg-[#1a1a1a] border rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none transition-all ${nicError ? 'border-red-500 focus:border-red-500' : 'border-[#2a2a2a] focus:border-[#43B062]'}`}
                      placeholder="199812345678"
                    />
                  </div>
                  {nicError && <p className="text-red-400 text-[10px] mt-1 pl-1">{nicError}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Password</label>
                  <div className="relative group">
                    <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                    <input
                      type={showPassword ? "text" : "password"} name="password" required minLength="6" value={formData.password} onChange={handleChange}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-2.5 pl-10 pr-10 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                      placeholder="••••••••"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-[#43B062] active:scale-90 transition-all cursor-pointer">
                      {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Confirm Password</label>
                  <div className="relative group">
                    <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                    <input
                      type={showPassword ? "text" : "password"} name="confirmPassword" required minLength="6" value={formData.confirmPassword} onChange={handleChange}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                      placeholder="••••••••"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" required className="accent-[#43B062] w-4 h-4 rounded cursor-pointer" />
                <span className="text-sm text-gray-300">
                  I agree to the{' '}
                  <button type="button" onClick={() => setShowTerms(true)} className="text-[#43B062] hover:underline font-medium cursor-pointer transition-all hover:text-[#4dc76f]">
                    Terms &amp; Conditions
                  </button>
                </span>
              </div>

              <ActionButton type="submit" disabled={isLoading} full className="py-3.5 mt-2">
                {isLoading ? 'Creating Account...' : 'Sign Up'}
                {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
              </ActionButton>

              <p className="text-center text-gray-400 text-sm pt-1">
                Already have an account?{' '}
                <Link to="/login" className="text-[#43B062] hover:underline font-medium cursor-pointer transition-colors hover:text-[#4dc76f]">
                  Sign In
                </Link>
              </p>
            </form>
          </div>
        )}
      </div>

      {/* ===== TERMS & CONDITIONS MODAL ===== */}
      {showTerms && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#131313]/90 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-xl shadow-2xl relative flex flex-col max-h-[80vh] animate-fade-in-up">
            <div className="px-6 py-5 border-b border-white/10 flex justify-between items-start">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Terms &amp; Conditions</h2>
                <p className="text-gray-400 text-sm mt-1">Please read and accept to continue.</p>
              </div>
              <button onClick={() => setShowTerms(false)} className="bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 active:scale-90 p-2 rounded-full transition-all cursor-pointer">
                <FiX size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-grow text-sm text-gray-300 space-y-4">
              <p className="flex items-start gap-2.5">
                <FiCheck size={16} className="text-[#43B062] shrink-0 mt-0.5" />
                <span>Welcome to T.P. Sound &amp; Musical Gear Rentals. By creating an account, you agree to the following terms:</span>
              </p>
              <h4 className="text-white font-semibold pt-2">1. Rental Agreement</h4>
              <p>All rentals are subject to availability and approval by the proprietor. A valid NIC and phone number must be provided.</p>
              <h4 className="text-white font-semibold pt-2">2. Late Returns</h4>
              <p>Equipment must be returned by the agreed date. Late returns will incur additional fees deducted from the security deposit.</p>
              <h4 className="text-white font-semibold pt-2">3. Damage Liability</h4>
              <p>The customer is fully liable for any damage or loss during the rental period. Repair costs will be deducted from the deposit.</p>
            </div>
            <div className="px-6 py-4 border-t border-white/10">
              <ActionButton onClick={() => setShowTerms(false)} full className="py-3 rounded-lg">
                <FiCheckCircle size={18} /> I Understand &amp; Accept
              </ActionButton>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Register;