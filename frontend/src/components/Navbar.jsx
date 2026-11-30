import { useState, useEffect, useRef, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiSearch, FiMenu, FiX, FiLogOut, FiUser, FiGrid,
  FiPackage, FiSettings, FiChevronDown, FiBell,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import ToastContext from '../context/ToastContext';
import logo from '../assets/Logo.png';

/* =====================================================================
   NavAuthButton — Sign In / Sign Up witharak
   Hover lift + click ripple + shine sweep + press shrink
   ===================================================================== */
function NavAuthButton({ children, onClick, variant = 'primary' }) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((i) => i.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  const styles = {
    ghost:
      'text-white border border-white/20 ' +
      'hover:border-white/40 hover:bg-white/10 ' +
      'shadow-none hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)]',
    primary:
      'bg-[#43B062] text-black font-bold ' +
      'hover:bg-[#4dc76f] ' +
      'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:shadow-[0_0_20px_rgba(67,176,98,0.6),0_8px_24px_-6px_rgba(67,176,98,0.55)]',
  }[variant];

  const base =
    'hidden md:block relative overflow-hidden group/btn ' +
    'text-sm font-medium px-4 lg:px-5 py-2 rounded-lg cursor-pointer select-none ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-0.5 active:scale-[0.96] active:duration-75 ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]';

  return (
    <button onClick={handleClick} className={`${base} ${styles}`}>
      <span
        className="absolute top-0 left-[-75%] w-1/2 h-full pointer-events-none
                   bg-gradient-to-r from-transparent via-white/30 to-transparent
                   skew-x-[-20deg] transition-[left] duration-500 ease-out
                   group-hover/btn:left-[125%]"
      />
      {ripples.map((r) => (
        <span
          key={r.id}
          className="nav-ripple"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        />
      ))}
      <span className="relative z-10">{children}</span>
    </button>
  );
}

/* =====================================================================
   UserAvatar — profileImage (base64) thiyenawam photo eka pennanawa,
   nathnam letter avatar eka. (Navbar eke thana 4ekema use wenawa)
   ===================================================================== */
function UserAvatar({ user, displayName, sizeClass = 'w-9 h-9', textClass = 'text-sm' }) {
  if (user?.profileImage) {
    return (
      <img
        src={user.profileImage}
        alt={displayName}
        className={`${sizeClass} rounded-full object-cover shadow-[0_0_10px_rgba(67,176,98,0.4)] ring-1 ring-[#43B062]/40`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#43B062] to-[#2d7a42] flex items-center justify-center shadow-[0_0_10px_rgba(67,176,98,0.4)]`}
    >
      <span className={`text-[#0f0f0f] font-bold ${textClass} uppercase`}>
        {displayName.charAt(0)}
      </span>
    </div>
  );
}

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  // 🛟 SAFE — direct destructure nathi wela crash wenne na.
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const toastCtx = useContext(ToastContext);
  const { success, info } = toastCtx || {};

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';

  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);

  const profileBtnRef = useRef(null);
  const bellBtnRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const bellDropdownRef = useRef(null);
  const searchFormRef = useRef(null);
  const searchInputRef = useRef(null);

  const glassDropdown =
    'bg-white/[0.12] backdrop-blur-2xl backdrop-saturate-150 border border-white/25 rounded-2xl shadow-[0_8px_40px_0_rgba(0,0,0,0.45),inset_0_1px_0_0_rgba(255,255,255,0.2)] overflow-hidden';

  // Pita click kale dropdowns + search close
  useEffect(() => {
    const handleClickOutside = (e) => {
      const inProfile =
        profileBtnRef.current?.contains(e.target) ||
        profileDropdownRef.current?.contains(e.target);
      const inBell =
        bellBtnRef.current?.contains(e.target) ||
        bellDropdownRef.current?.contains(e.target);
      const inSearch = searchFormRef.current?.contains(e.target);
      if (!inProfile) setIsProfileOpen(false);
      if (!inBell) setIsBellOpen(false);
      if (!inSearch) setIsSearchOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Route change → everything reset
  useEffect(() => {
    window.scrollTo(0, 0);
    setIsMobileMenuOpen(false);
    setIsProfileOpen(false);
    setIsBellOpen(false);
    setIsSearchOpen(false);
  }, [location.pathname]);

  // Home page scroll-spy
  useEffect(() => {
    if (location.pathname !== '/') return;

    const handleScroll = () => {
      const sections = ['home', 'catalog-preview', 'about', 'faq', 'contact'];
      let current = 'home';
      for (const section of sections) {
        const element = document.getElementById(section);
        if (element && element.getBoundingClientRect().top <= 150) current = section;
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const handleSearchToggle = () => {
    if (!isSearchOpen) {
      setIsSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 100);
    } else {
      searchInputRef.current?.focus();
    }
  };

  const handleNavClick = (sectionId) => {
    setActiveSection(sectionId);
    setIsMobileMenuOpen(false);

    if (sectionId === 'home' && location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: sectionId } });
    } else {
      const element = document.getElementById(sectionId);
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/catalog?search=${encodeURIComponent(searchTerm)}`);
      info?.('Searching', `Looking for "${searchTerm.trim()}" in the catalog...`);
      setSearchTerm('');
      setIsSearchOpen(false);
    }
  };

  // ✅ logout eka AuthContext eken — token + userInfo dekama clear wenawa
  const handleLogout = () => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    logout?.();
    success?.('Logged Out', 'You have been signed out successfully. See you soon!');
    navigate('/');
  };

  const handleProfileNav = (path) => {
    setIsProfileOpen(false);
    navigate(path);
  };

  return (
    <header className="fixed top-5 left-1/2 transform -translate-x-1/2 w-[98%] max-w-[1400px] z-50">
      <style>{`
        .nav-ripple {
          position: absolute;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.45);
          transform: scale(0);
          animation: nav-ripple-anim 600ms ease-out forwards;
          pointer-events: none;
        }
        @keyframes nav-ripple-anim {
          to { transform: scale(1); opacity: 0; }
        }
      `}</style>

      {/* ================= NAVBAR BAR ================= */}
      <div className="bg-white/5 backdrop-blur-3xl border border-white/20 rounded-2xl px-3 sm:px-4 lg:px-6 h-16 lg:h-[72px] relative flex justify-between items-center shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] transition-all duration-300">

        {/* LEFT: Logo & Search */}
        <div className="flex items-center gap-2 sm:gap-4 z-10 min-w-0">
          <div
            className="flex items-center gap-2 sm:gap-2.5 lg:gap-3 cursor-pointer shrink-0"
            onClick={() => handleNavClick('home')}
          >
            <img
              src={logo}
              alt="TP Sound Logo"
              className="w-10 h-10 sm:w-10 sm:h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 object-contain drop-shadow-md"
            />
            <div className="flex flex-col whitespace-nowrap leading-none">
              <h1 className="text-[#43B062] font-bold text-xs sm:text-sm lg:text-base leading-tight drop-shadow-sm">
                TP Sound <span className="hidden xs:inline sm:inline">&amp;</span>
              </h1>
              <p className="text-gray-300 text-[7px] sm:text-[8px] lg:text-[9px] tracking-widest uppercase mt-0.5">
                Musical Gear Rentals
              </p>
            </div>
          </div>

          {/* Expanding Search (desktop) */}
          <form
            ref={searchFormRef}
            onSubmit={handleSearchSubmit}
            className={`hidden md:flex relative group items-center h-10 transition-all duration-300 ease-out ml-2 ${
              isSearchOpen ? 'w-48 lg:w-64 overflow-visible' : 'w-10 overflow-hidden'
            }`}
          >
            <button
              type="button"
              onClick={handleSearchToggle}
              className={`absolute flex items-center justify-center transition-all duration-300 cursor-pointer ${
                isSearchOpen
                  ? 'left-2.5 text-gray-400 group-focus-within:text-[#43B062]'
                  : 'left-0.5 w-9 h-9 rounded-full border border-white/20 text-gray-300 hover:text-white hover:border-[#43B062]/50 hover:bg-white/10'
              }`}
            >
              <FiSearch size={16} />
            </button>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search gear..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full bg-white/5 border rounded-lg pl-10 pr-3 py-1.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:bg-white/10 focus:border-[#43B062]/50 transition-all duration-300 ${
                isSearchOpen
                  ? 'opacity-100 border-white/10'
                  : 'opacity-0 border-transparent pointer-events-none'
              }`}
            />
          </form>
        </div>

        {/* CENTER: Desktop Nav Links */}
        <nav className="hidden md:flex items-center justify-center gap-1 lg:gap-2 absolute left-1/2 -translate-x-1/2">
          <button
            onClick={() => handleNavClick('home')}
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'home'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Home
          </button>

          <Link
            to="/catalog"
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/catalog'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Catalog
          </Link>

          <button
            onClick={() => handleNavClick('about')}
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'about'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            About
          </button>

          <button
            onClick={() => handleNavClick('contact')}
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'contact'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Contact
          </button>
        </nav>

        {/* RIGHT: Actions */}
        <div className="flex items-center gap-2 lg:gap-4 z-10">
          {/* FAQ */}
          <button
            onClick={() => handleNavClick('faq')}
            className={`hidden md:block text-xs lg:text-sm font-medium px-2 py-1.5 rounded-lg transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'faq'
                ? 'text-[#43B062]'
                : 'text-gray-400 hover:text-[#43B062] hover:bg-white/5'
            }`}
          >
            FAQ
          </button>

          {/* Bell (customer witharak) */}
          {isLoggedIn && !isAdmin && (
            <div className="relative hidden md:block">
              <button
                ref={bellBtnRef}
                onClick={() => setIsBellOpen(!isBellOpen)}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300 ${
                  isBellOpen
                    ? 'border-[#43B062]/60 bg-white/10 text-[#43B062]'
                    : 'border-white/20 text-gray-300 hover:text-white hover:border-[#43B062]/50 hover:bg-white/10'
                }`}
              >
                <FiBell size={18} />
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center bg-[#43B062] text-[#0f0f0f] text-[10px] font-bold rounded-full shadow-[0_0_10px_rgba(67,176,98,0.7)] animate-pulse">
                  2
                </span>
              </button>
            </div>
          )}

          {/* Profile / Guest */}
          {isLoggedIn ? (
            <div className="relative">
              <button
                ref={profileBtnRef}
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className={`flex items-center gap-2 rounded-full transition-all duration-300 p-1 pr-2 border ${
                  isProfileOpen
                    ? 'border-[#43B062]/60 bg-white/10'
                    : 'border-white/20 hover:border-[#43B062]/50 hover:bg-white/10'
                }`}
              >
                {/* ✅ PROFILE PHOTO SUPPORT */}
                <UserAvatar
                  user={user}
                  displayName={displayName}
                  sizeClass="w-8 h-8 lg:w-9 lg:h-9"
                  textClass="text-xs lg:text-sm"
                />
                <FiChevronDown
                  size={14}
                  className={`text-gray-300 transition-transform duration-300 hidden sm:block ${isProfileOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          ) : (
            <>
              <NavAuthButton variant="ghost" onClick={() => navigate('/login')}>
                Sign In
              </NavAuthButton>
              <NavAuthButton variant="primary" onClick={() => navigate('/register')}>
                Sign Up
              </NavAuthButton>
            </>
          )}

          {/* Mobile toggle */}
          <button
            className="md:hidden text-gray-200 hover:text-white p-2"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </div>
      </div>

      {/* ============ BELL DROPDOWN ============ */}
      {isLoggedIn && !isAdmin && (
        <div
          ref={bellDropdownRef}
          className={`absolute right-[72px] top-[calc(100%+12px)] w-80 origin-top-right transition-all duration-200 ease-out ${
            isBellOpen
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
          } ${glassDropdown}`}
        >
          <div className="px-5 py-3.5 border-b border-white/15 bg-white/[0.06] flex items-center justify-between">
            <span className="text-sm font-semibold text-white tracking-wide">Notifications</span>
            <button
              onClick={() => {
                success?.('All Caught Up', 'All notifications marked as read.');
                setIsBellOpen(false);
              }}
              className="text-[11px] font-medium text-[#43B062] hover:text-green-400 transition-colors"
            >
              Mark all as read
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            <button
              onClick={() => { setIsBellOpen(false); navigate('/track'); }}
              className="w-full flex gap-3 px-5 py-3 hover:bg-white/[0.10] transition-colors text-left"
            >
              <span className="w-2 h-2 rounded-full bg-[#43B062] mt-1.5 shrink-0 shadow-[0_0_8px_rgba(67,176,98,0.8)]"></span>
              <span className="flex flex-col">
                <span className="text-sm text-white font-medium">Booking Approved!</span>
                <span className="text-xs text-gray-300 mt-0.5">Your booking #TP-2026-003 has been approved.</span>
                <span className="text-[10px] text-gray-400 mt-1">2 hours ago</span>
              </span>
            </button>

            <button
              onClick={() => { setIsBellOpen(false); navigate('/track'); }}
              className="w-full flex gap-3 px-5 py-3 hover:bg-white/[0.10] transition-colors text-left"
            >
              <span className="w-2 h-2 rounded-full bg-[#43B062] mt-1.5 shrink-0 shadow-[0_0_8px_rgba(67,176,98,0.8)]"></span>
              <span className="flex flex-col">
                <span className="text-sm text-white font-medium">Contract Generated</span>
                <span className="text-xs text-gray-300 mt-0.5">Rental contract for your booking is ready.</span>
                <span className="text-[10px] text-gray-400 mt-1">1 day ago</span>
              </span>
            </button>
          </div>

          <div className="px-5 py-2.5 border-t border-white/15 bg-white/[0.03]">
            <button
              onClick={() => { setIsBellOpen(false); navigate('/notifications'); }}
              className="w-full text-[11px] text-center text-gray-300 hover:text-[#43B062] transition-colors font-medium"
            >
              View All Notifications
            </button>
          </div>
        </div>
      )}

      {/* ============ PROFILE DROPDOWN ============ */}
      {isLoggedIn && (
        <div
          ref={profileDropdownRef}
          className={`absolute right-0 top-[calc(100%+12px)] w-64 origin-top-right transition-all duration-200 ease-out ${
            isProfileOpen
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
          } ${glassDropdown}`}
        >
          <div className="relative px-5 py-4 border-b border-white/15 overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-60"></div>
            <div className="flex items-center gap-3">
              {/* ✅ PROFILE PHOTO SUPPORT */}
              <div className="shrink-0 ring-2 ring-[#43B062]/30 rounded-full">
                <UserAvatar
                  user={user}
                  displayName={displayName}
                  sizeClass="w-11 h-11"
                  textClass="text-sm"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold text-white truncate">{displayName}</span>
                <span className="text-xs text-gray-300 truncate">{user?.email}</span>
              </div>
            </div>
            {isAdmin && (
              <span className="inline-flex items-center gap-1.5 mt-2.5 text-[9px] uppercase tracking-wider font-semibold text-[#43B062] bg-[#43B062]/10 border border-[#43B062]/30 px-2 py-0.5 rounded">
                <span className="w-1.5 h-1.5 rounded-full bg-[#43B062] shadow-[0_0_6px_rgba(67,176,98,0.9)]"></span>
                Admin Account
              </span>
            )}
          </div>

          {isAdmin ? (
            <div className="py-2 flex flex-col">
              <button
                onClick={() => handleProfileNav('/admin')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-[#43B062] hover:bg-white/[0.10] transition-colors duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiGrid size={14} className="text-[#43B062]" />
                </span>
                Admin Dashboard
              </button>

              <div className="pt-2 mt-1 border-t border-white/15">
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-5 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors duration-200 text-left"
                >
                  <FiLogOut size={16} className="shrink-0" />
                  Logout
                </button>
              </div>
            </div>
          ) : (
            <div className="py-2 flex flex-col">
              <button
                onClick={() => handleProfileNav('/profile')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiUser size={14} className="text-gray-300 group-hover:text-[#43B062] transition-colors duration-200" />
                </span>
                My Profile
              </button>

              <button
                onClick={() => handleProfileNav('/track')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiPackage size={14} className="text-gray-300 group-hover:text-[#43B062] transition-colors duration-200" />
                </span>
                My Bookings
              </button>

              <button
                onClick={() => handleProfileNav('/settings')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiSettings size={14} className="text-gray-300 group-hover:text-[#43B062] transition-colors duration-200" />
                </span>
                Settings
              </button>

              <div className="pt-2 mt-1 border-t border-white/15">
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-5 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors duration-200 text-left"
                >
                  <FiLogOut size={16} className="shrink-0" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ MOBILE MENU ============ */}
      <div
        className={`md:hidden mt-3 overflow-hidden transition-all duration-300 ease-in-out bg-white/5 backdrop-blur-3xl border border-white/20 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] ${
          isMobileMenuOpen ? 'max-h-[700px] opacity-100' : 'max-h-0 opacity-0 border-transparent'
        }`}
      >
        <div className="px-6 py-5 flex flex-col gap-4">
          <form onSubmit={handleSearchSubmit} className="relative group w-full">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-300 group-focus-within:text-[#43B062] transition-colors" size={16} />
            <input
              type="text"
              placeholder="Search gear..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-11 pr-4 py-2.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:bg-white/10 focus:border-[#43B062]/50"
            />
          </form>

          <div className="flex flex-col gap-1">
            <button
              onClick={() => handleNavClick('home')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'home'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Home
            </button>
            <Link
              to="/catalog"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/catalog'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Catalog
            </Link>
            <button
              onClick={() => handleNavClick('about')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'about'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              About Us
            </button>
            <button
              onClick={() => handleNavClick('faq')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'faq'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              FAQ
            </button>
            <button
              onClick={() => handleNavClick('contact')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'contact'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Contact
            </button>
          </div>

          {/* Mobile Auth Section */}
          <div className="flex flex-col gap-1 pt-3 border-t border-white/10">
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-3 px-4 py-2.5 bg-white/5 rounded-lg border border-white/10">
                  {/* ✅ PROFILE PHOTO SUPPORT */}
                  <UserAvatar
                    user={user}
                    displayName={displayName}
                    sizeClass="w-8 h-8"
                    textClass="text-xs"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium text-white truncate">{displayName}</span>
                    {isAdmin && <span className="text-[9px] uppercase tracking-wider text-[#43B062]">Admin Account</span>}
                  </div>
                </div>

                {isAdmin ? (
                  <>
                    <button
                      onClick={() => { navigate('/admin'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-semibold text-[#43B062] rounded-lg hover:bg-white/10 mt-1"
                    >
                      <FiGrid size={16} />
                      Admin Dashboard
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-red-400 rounded-lg hover:bg-red-500/10 mt-1"
                    >
                      <FiLogOut size={16} />
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => { navigate('/profile'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10 mt-1"
                    >
                      <FiUser size={16} className="text-[#43B062]" />
                      My Profile
                    </button>
                    <button
                      onClick={() => { navigate('/track'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10 mt-1"
                    >
                      <FiPackage size={16} className="text-[#43B062]" />
                      My Bookings
                    </button>
                    <button
                      onClick={() => { navigate('/notifications'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10 mt-1"
                    >
                      <FiBell size={16} className="text-[#43B062]" />
                      Notifications
                      <span className="ml-auto bg-[#43B062] text-[#0f0f0f] text-[10px] font-bold px-1.5 py-0.5 rounded-full">2</span>
                    </button>
                    <button
                      onClick={() => { navigate('/settings'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10 mt-1"
                    >
                      <FiSettings size={16} className="text-[#43B062]" />
                      Settings
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-red-400 rounded-lg hover:bg-red-500/10 mt-1"
                    >
                      <FiLogOut size={16} />
                      Logout
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => { navigate('/login'); setIsMobileMenuOpen(false); }}
                  className="w-full text-left px-4 py-2 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10"
                >
                  Sign In
                </button>
                <button
                  onClick={() => { navigate('/register'); setIsMobileMenuOpen(false); }}
                  className="w-full text-left px-4 py-2 text-sm font-medium text-[#43B062] hover:text-green-400 rounded-lg hover:bg-white/10"
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;