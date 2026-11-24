import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import logo from '../assets/Logo.png';
import { FiUser, FiMail, FiLock, FiPhone, FiCreditCard, FiEye, FiEyeOff, FiX, FiCheckCircle, FiArrowRight } from 'react-icons/fi';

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

const Register = () => {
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
  const [error, setError] = useState('');
  const [showTerms, setShowTerms] = useState(false);

  // Validation States
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [nicError, setNicError] = useState('');

  const { register } = useAuth();
  const toast = useToast(); // 🆕 Glass toast
  const navigate = useNavigate();

  // 1. Allowed Email Providers (No Temp Mails)
  const ALLOWED_DOMAINS = [
    'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com',
    'aol.com', 'protonmail.com', 'zoho.com', 'yandex.com', 'mail.com'
  ];

  // 2. Sri Lankan Phone Regex (077XXXXXXX or +9477XXXXXXX)
  const SL_PHONE_REGEX = /^(?:\+94|0)?7[0-9]{8}$/;

  // 3. Sri Lankan NIC Regex (12 digits OR 9 digits + V/X)
  const SL_NIC_REGEX = /^(?:\d{12}|\d{9}[VvXx])$/;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    // Email Validation
    if (name === 'email' && value) {
      const domain = value.split('@')[1]?.toLowerCase();
      if (domain && !ALLOWED_DOMAINS.includes(domain)) {
        setEmailError('Please use a reliable provider (Gmail, Yahoo, Outlook)');
      } else {
        setEmailError('');
      }
    }

    // Phone Validation
    if (name === 'phone' && value) {
      if (!SL_PHONE_REGEX.test(value)) {
        setPhoneError('Enter a valid Sri Lankan number (e.g., 0771234567)');
      } else {
        setPhoneError('');
      }
    }

    // NIC Validation
    if (name === 'nic' && value) {
      if (!SL_NIC_REGEX.test(value)) {
        setNicError('Valid format: 12 digits or 9 digits + V/X');
      } else {
        setNicError('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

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
    const success = await register(registrationData);

    if (success) {
      toast.success('Account Created! ', `Welcome aboard, ${registrationData.name.split(' ')[0]}! You can sign in now.`);
      setTimeout(() => navigate('/login'), 600); // Toast eka pennala,追寻 login page ekata
    } else {
      toast.error('Registration Failed', 'This email or NIC may already be registered. Please try again.');
    }
    setIsLoading(false);
  };

  return (
    <div className="h-screen w-full bg-[#0f0f0f] flex overflow-hidden font-sans">

      {/* Left Side - Premium Colored Image */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1525201548942-d8732f6617a0?q=80&w=2070&auto=format&fit=crop"
          alt="Guitars"
          className="absolute inset-0 w-full h-full object-cover opacity-100"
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

      {/* Right Side - Form Container */}
      <div className="w-full lg:w-1/2 h-full relative flex flex-col items-center">

        <div className="w-full max-w-md flex flex-col items-center pt-10 pb-4 z-20 bg-[#0f0f0f]">

          <div className="flex items-center justify-center gap-3 mb-6 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logo} alt="TP Sound Logo" className="w-10 h-10 object-contain" />
            <div>
              <h1 className="text-[#43B062] font-bold text-xl leading-tight">TP Sound &</h1>
              <p className="text-gray-400 text-xs tracking-widest uppercase">Musical Gear Rentals</p>
            </div>
          </div>

          <div className="flex justify-center mb-6">
            <div className="bg-[#1a1a1a] p-1 rounded-full flex gap-1 border border-[#2a2a2a]">
              <Link to="/login" className="text-gray-400 font-medium px-8 py-2 rounded-full hover:text-white transition-all">
                Sign In
              </Link>
              <button className="bg-[#43B062] text-black font-semibold px-8 py-2 rounded-full transition-all">
                Sign Up
              </button>
            </div>
          </div>

          <div className="text-center">
            <h2 className="text-3xl font-serif text-white mb-1">Create an Account</h2>
            <p className="text-gray-400 text-sm">Join us to start renting premium gear.</p>
          </div>
        </div>

        <div className="w-full max-w-md px-6 overflow-y-auto custom-scrollbar flex-grow flex flex-col justify-center pb-6">

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-2.5 rounded-lg text-sm mb-3 text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Full Name</label>
                <div className="relative group">
                  <FiUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]" />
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
                  <FiMail className={`absolute left-3 top-1/2 transform -translate-y-1/2 ${emailError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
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
                  <FiPhone className={`absolute left-3 top-1/2 transform -translate-y-1/2 ${phoneError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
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
                  <FiCreditCard className={`absolute left-3 top-1/2 transform -translate-y-1/2 ${nicError ? 'text-red-400' : 'text-gray-500 group-focus-within:text-[#43B062]'}`} />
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
                  <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]" />
                  <input
                    type={showPassword ? "text" : "password"} name="password" required minLength="6" value={formData.password} onChange={handleChange}
                    className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-2.5 pl-10 pr-10 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white">
                    {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Confirm Password</label>
                <div className="relative group">
                  <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]" />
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
                <button type="button" onClick={() => setShowTerms(true)} className="text-[#43B062] hover:underline font-medium">
                  Terms & Conditions
                </button>
              </span>
            </div>

            <ActionButton
              type="submit"
              disabled={isLoading}
              full
              className="py-3.5 mt-2"
            >
              {isLoading ? 'Creating Account...' : 'Sign Up'}
              {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
            </ActionButton>
          </form>

          <p className="text-center text-gray-400 text-sm mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-[#43B062] hover:underline font-medium">
              Sign In
            </Link>
          </p>
        </div>
      </div>

      {/* --- TERMS & CONDITIONS MODAL --- */}
      {showTerms && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#131313]/90 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-xl shadow-2xl relative flex flex-col max-h-[80vh] animate-fade-in-up">
            <div className="px-6 py-5 border-b border-white/10 flex justify-between items-start">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Terms & Conditions</h2>
                <p className="text-gray-400 text-sm mt-1">Please read and accept to continue.</p>
              </div>
              <button onClick={() => setShowTerms(false)} className="bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 p-2 rounded-full transition-all">
                <FiX size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-grow text-sm text-gray-300 space-y-4">
              <p>Welcome to T.P. Sound & Musical Gear Rentals. By creating an account, you agree to the following terms:</p>
              <h4 className="text-white font-semibold mt-4 mb-2">1. Rental Agreement</h4>
              <p>All rentals are subject to availability and approval by the proprietor. A valid NIC and phone number must be provided.</p>
              <h4 className="text-white font-semibold mt-4 mb-2">2. Late Returns</h4>
              <p>Equipment must be returned by the agreed date. Late returns will incur additional fees deducted from the security deposit.</p>
              <h4 className="text-white font-semibold mt-4 mb-2">3. Damage Liability</h4>
              <p>The customer is fully liable for any damage or loss during the rental period. Repair costs will be deducted from the deposit.</p>
            </div>
            <div className="px-6 py-4 border-t border-white/10">
              <ActionButton
                onClick={() => setShowTerms(false)}
                full
                className="py-3 rounded-lg"
              >
                <FiCheckCircle size={18} /> I Understand & Accept
              </ActionButton>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Register;