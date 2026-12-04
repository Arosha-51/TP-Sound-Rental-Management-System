import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import logo from '../assets/Logo.png';
import { FiMail, FiLock, FiEye, FiEyeOff, FiArrowRight } from 'react-icons/fi';

// ===== LOCAL ACTION BUTTON =====
// Self-contained replacement for the shared NeonButton component. Adds a
// Material-style ripple centered on the click point plus a hover shine sweep.
// A transient ripple list keeps state bounded; each entry is filtered out on
// a timeout so it never grows unbounded across clicks.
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

// ===== LOGIN PAGE =====
// Authenticates through the AuthContext, shows success/failure toasts, then
// routes by role: the proprietor lands on the admin dashboard while customers
// go home. The destination is resolved from localStorage after the short delay
// so the freshly stored user info is guaranteed to be available.
const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Quick client-side guard
    if (!email || !password) {
      toast.error('Missing Details', 'Please enter both email and password.');
      return;
    }

    setIsLoading(true);

    const success = await login(email, password);

    if (success) {
      toast.success('Welcome Back! ', 'You have signed in successfully.');

      // Small delay lets the toast render before the route change re-renders the UI
      setTimeout(() => {
        const storedUser = JSON.parse(localStorage.getItem('userInfo'));
        if (storedUser && storedUser.role === 'proprietor') {
          navigate('/admin');
        } else {
          navigate('/');
        }
      }, 400);
    } else {
      toast.error('Login Failed', 'Invalid email or password. Please try again.');
    }

    setIsLoading(false);
  };

  return (
    <div className="h-screen w-full bg-[#0f0f0f] flex overflow-hidden font-sans">

      {/* ===== LEFT SIDE - PREMIER COLORED IMAGE ===== */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=2070&auto=format&fit=crop"
          alt="Concert Stage"
          className="absolute inset-0 w-full h-full object-cover opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] via-[#0f0f0f]/70 to-transparent"></div>

        <div className="relative z-10 flex flex-col justify-end p-16 w-full">
          <h1 className="text-5xl font-bold text-white mb-4 leading-tight drop-shadow-[0_5px_15px_rgba(0,0,0,0.8)]">
            GEAR UP <br />
            <span className="text-[#43B062] drop-shadow-[0_5px_15px_rgba(67,176,98,0.5)]">FOR YOUR NEXT GIG</span>
          </h1>
          <p className="text-gray-200 text-lg max-w-md drop-shadow-lg">
            Sign in to access your dashboard, view premium gear, and manage your bookings seamlessly.
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE - FORM CONTAINER ===== */}
      <div className="w-full lg:w-1/2 h-full relative flex flex-col items-center">

        <div className="w-full max-w-md flex flex-col items-center pt-12 pb-4 z-20 bg-[#0f0f0f]">

          {/* ===== LOGO HEADER ===== */}
          <div className="flex items-center justify-center gap-3 mb-6 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logo} alt="TP Sound Logo" className="w-10 h-10 object-contain" />
            <div>
              <h1 className="text-[#43B062] font-bold text-xl leading-tight">TP Sound &</h1>
              <p className="text-gray-400 text-xs tracking-widest uppercase">Musical Gear Rentals</p>
            </div>
          </div>

          {/* ===== SIGN IN / SIGN UP TABS ===== */}
          <div className="flex justify-center mb-6">
            <div className="bg-[#1a1a1a] p-1 rounded-full flex gap-1 border border-[#2a2a2a]">
              <button className="bg-[#43B062] text-black font-semibold px-8 py-2 rounded-full transition-all">
                Sign In
              </button>
              <Link to="/register" className="text-gray-400 font-medium px-8 py-2 rounded-full hover:text-white transition-all">
                Sign Up
              </Link>
            </div>
          </div>

          <div className="text-center">
            <h2 className="text-3xl font-serif text-white mb-2">Welcome Back</h2>
            <p className="text-gray-400 text-sm">Enter your credentials to access your account.</p>
          </div>
        </div>

        <div className="w-full max-w-md px-6 overflow-y-auto custom-scrollbar flex-grow flex flex-col justify-center">
          <form onSubmit={handleSubmit} className="space-y-5 pb-10">

            {/* ===== EMAIL INPUT ===== */}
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

            {/* ===== PASSWORD INPUT ===== */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
              <div className="relative group">
                <FiLock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl py-3.5 pl-12 pr-12 text-white text-sm focus:outline-none focus:border-[#43B062] transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center text-sm pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-gray-400">
                <input type="checkbox" className="accent-[#43B062] w-4 h-4 rounded" />
                Remember me
              </label>

              {/* Routes to the dedicated Forgot Password page instead of a dead "#" anchor */}
              <Link
                to="/forgot-password"
                className="text-[#43B062] hover:underline font-medium"
              >
                Forgot Password?
              </Link>
            </div>

            {/* ===== SUBMIT ===== */}
            <ActionButton
              type="submit"
              disabled={isLoading}
              full
              className="py-4 mt-6 text-base"
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
              {!isLoading && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
            </ActionButton>
          </form>

          <p className="text-center text-gray-400 text-sm pb-6">
            Don't have an account?{' '}
            <Link to="/register" className="text-[#43B062] hover:underline font-medium">
              Sign Up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;