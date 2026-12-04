import { useState, useEffect, useRef, useLayoutEffect, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  FiSearch, FiMenu, FiX, FiLogOut, FiUser, FiGrid,
  FiPackage, FiSettings, FiChevronDown, FiBell, FiChevronDown as FiChevron,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import ToastContext from '../context/ToastContext';
import logo from '../assets/Logo.png';

// ===== NAV AUTH BUTTON =====
// Sign In / Sign Up buttons only. Hover lift + click ripple + shine
// sweep + press shrink, matching the app-wide ActionButton effect set.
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

// ===== USER AVATAR =====
// Renders the user's profile photo when a base64 profileImage is set,
// otherwise falls back to a gradient letter avatar using the display
// name's first character.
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

// Converts a createdAt timestamp into a short relative label
// ("2 hours ago"); falls back to the full date for anything older
// than 30 days.
const timeAgo = (date) => {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
};

// Shared token header helper
const getAuthHeaders = () => {
  const token = localStorage.getItem('token') || localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : undefined;
};

// ===== NOTIFICATION ITEM =====
// A single notification row. The message is clamped to two lines and a
// ResizeObserver tracks whether it actually overflows, so "See more"
// only appears when needed. Expanding also auto-scrolls the item into
// view within the dropdown.
function NotificationItem({ n, isExpanded, onToggle, onNavigate }) {
  const messageRef = useRef(null);
  const itemRef = useRef(null);
  const [isClamped, setIsClamped] = useState(false);

  useLayoutEffect(() => {
    const el = messageRef.current;
    if (!el) return;
    const check = () => setIsClamped(el.scrollHeight - el.clientHeight > 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n.message, isExpanded]);

  useEffect(() => {
    if (isExpanded && itemRef.current) {
      const t = setTimeout(() => {
        itemRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
      return () => clearTimeout(t);
    }
  }, [isExpanded]);

  return (
    <div ref={itemRef} className="group/item">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onNavigate(n)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onNavigate(n);
          }
        }}
        className="w-full flex gap-3 px-5 py-3 hover:bg-white/[0.10] transition-colors text-left cursor-pointer"
      >
        <span
          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.isRead
              ? 'bg-gray-600'
              : 'bg-[#43B062] shadow-[0_0_8px_rgba(67,176,98,0.8)]'
            }`}
        ></span>
        <span className="flex flex-col min-w-0 flex-1">
          <span className={`text-sm text-white ${n.isRead ? 'font-normal' : 'font-medium'}`}>
            {n.title}
          </span>

          <span
            ref={messageRef}
            className={`text-xs text-gray-300 mt-0.5 whitespace-pre-wrap break-words ${isExpanded
                ? ''
                : 'line-clamp-2'
              }`}
          >
            {n.message}
          </span>

          <span className="text-[10px] text-gray-400 mt-1">
            {timeAgo(n.createdAt)}
          </span>
        </span>
      </div>

      {isClamped && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(n._id);
          }}
          className="mb-1 -mt-2 ml-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#43B062] hover:text-green-400 transition-colors cursor-pointer select-none"
        >
          {isExpanded ? 'See less' : 'See more'}
          <FiChevron
            size={12}
            className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
          />
        </button>
      )}
    </div>
  );
}

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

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

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  // Track which notification messages are expanded ("See more" open)
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const toggleExpanded = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const profileBtnRef = useRef(null);
  const bellBtnRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const bellDropdownRef = useRef(null);
  const searchFormRef = useRef(null);
  const searchInputRef = useRef(null);
  const isAliveRef = useRef(true);

  const glassDropdown =
    'bg-white/[0.12] backdrop-blur-2xl backdrop-saturate-150 border border-white/25 rounded-2xl shadow-[0_8px_40px_0_rgba(0,0,0,0.45),inset_0_1px_0_0_rgba(255,255,255,0.2)] overflow-hidden';

  // Opens the bell dropdown while closing the profile dropdown and
  // mobile menu so those panels never overlap. Safe to call from any
  // entry point, since the outside-click listener only validates the
  // bell button/dropdown refs.
  const openBellDropdown = () => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    setIsBellOpen(true);
  };

  const fetchNotifications = async () => {
    if (!isLoggedIn || isAdmin) return;
    try {
      setNotificationsLoading(true);
      const res = await axios.get('/api/notifications', { headers: getAuthHeaders() });
      if (!isAliveRef.current) return;
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.warn('Notifications fetch failed:', err.response?.status || err.message);
      if (!isAliveRef.current) return;
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      if (isAliveRef.current) setNotificationsLoading(false);
    }
  };

  // Poll notifications every minute for logged-in customers. The
  // isAliveRef guard prevents state updates after the component has
  // unmounted (e.g. an in-flight fetch resolving late).
  useEffect(() => {
    if (!isLoggedIn || isAdmin) {
      setNotifications([]);
      setUnreadCount(0);
      setExpandedIds(new Set());
      return;
    }
    isAliveRef.current = true;

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);

    return () => {
      isAliveRef.current = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, isAdmin, user?._id]);

  // Refresh the list each time the bell dropdown is opened
  useEffect(() => {
    if (isBellOpen) fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBellOpen]);

  const handleMarkAllAsRead = async () => {
    try {
      await axios.put('/api/notifications/read-all', {}, { headers: getAuthHeaders() });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      success?.('All Caught Up', 'All notifications marked as read.');
    } catch (err) {
      console.error('Mark all as read failed:', err.message);
    }
  };

  const markSingleAsRead = async (id) => {
    try {
      await axios.put(`/api/notifications/${id}/read`, {}, { headers: getAuthHeaders() });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Mark as read failed:', err.message);
    }
  };

  const handleNotificationClick = async (n) => {
    setIsBellOpen(false);
    if (!n.isRead) await markSingleAsRead(n._id);
    navigate('/track', {
      state: {
        bookingId: n.bookingId,
        bookingRef: n._id,
      },
    });
  };

  // Close all dropdowns / search when clicking anywhere outside them.
  // Reused for programmatic opens too, since each toggle validates its
  // own button ref before deciding it's an outside click.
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

  // Reset transient UI state (menus, dropdowns, search) on navigation
  // and jump back to the top of the new page.
  useEffect(() => {
    window.scrollTo(0, 0);
    setIsMobileMenuOpen(false);
    setIsProfileOpen(false);
    setIsBellOpen(false);
    setIsSearchOpen(false);
  }, [location.pathname]);

  // Highlight the homepage section currently in the viewport by
  // checking each section's top offset while the user scrolls.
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

  // Section navigation: smooth-scroll on the homepage, or route back
  // home with a state payload the landing page can use to scroll.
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

  const handleLogout = () => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    setIsBellOpen(false);
    logout?.();
    setNotifications([]);
    setUnreadCount(0);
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

      {/* ===== NAVBAR BAR ===== */}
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
            className={`hidden md:flex relative group items-center h-10 transition-all duration-300 ease-out ml-2 ${isSearchOpen ? 'w-48 lg:w-64 overflow-visible' : 'w-10 overflow-hidden'
              }`}
          >
            <button
              type="button"
              onClick={handleSearchToggle}
              className={`absolute flex items-center justify-center transition-all duration-300 cursor-pointer ${isSearchOpen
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
              className={`w-full bg-white/5 border rounded-lg pl-10 pr-3 py-1.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:bg-white/10 focus:border-[#43B062]/50 transition-all duration-300 ${isSearchOpen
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
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${location.pathname === '/' && activeSection === 'home'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
          >
            Home
          </button>

          <Link
            to="/catalog"
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${location.pathname === '/catalog'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
          >
            Catalog
          </Link>

          <button
            onClick={() => handleNavClick('about')}
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${location.pathname === '/' && activeSection === 'about'
                ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]'
                : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
          >
            About
          </button>

          <button
            onClick={() => handleNavClick('contact')}
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${location.pathname === '/' && activeSection === 'contact'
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
            className={`hidden md:block text-xs lg:text-sm font-medium px-2 py-1.5 rounded-lg transition-all duration-300 ${location.pathname === '/' && activeSection === 'faq'
                ? 'text-[#43B062]'
                : 'text-gray-400 hover:text-[#43B062] hover:bg-white/5'
              }`}
          >
            FAQ
          </button>

          {/* Bell toggle — shown on desktop and mobile alike. Customers can
              also open this panel via the profile dropdown or mobile menu. */}
          {isLoggedIn && !isAdmin && (
            <div className="relative">
              <button
                ref={bellBtnRef}
                onClick={() => setIsBellOpen(!isBellOpen)}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300 ${isBellOpen
                    ? 'border-[#43B062]/60 bg-white/10 text-[#43B062]'
                    : 'border-white/20 text-gray-300 hover:text-white hover:border-[#43B062]/50 hover:bg-white/10'
                  }`}
              >
                <FiBell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center bg-[#43B062] text-[#0f0f0f] text-[10px] font-bold rounded-full shadow-[0_0_10px_rgba(67,176,98,0.7)] animate-pulse px-1">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Profile / Guest */}
          {isLoggedIn ? (
            <div className="relative">
              <button
                ref={profileBtnRef}
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className={`flex items-center gap-2 rounded-full transition-all duration-300 p-1 pr-2 border ${isProfileOpen
                    ? 'border-[#43B062]/60 bg-white/10'
                    : 'border-white/20 hover:border-[#43B062]/50 hover:bg-white/10'
                  }`}
              >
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

      {/* ===== NOTIFICATIONS DROPDOWN ===== */}
      {/* Live data pulled from /api/notifications, shown to logged-in
          customers only */}
      {isLoggedIn && !isAdmin && (
        <div
          ref={bellDropdownRef}
          className={`absolute z-[60] right-2 sm:right-[72px] top-[calc(100%+12px)] w-[calc(100vw-2.5rem)] max-w-[320px] sm:max-w-none sm:w-80 origin-top-right transition-all duration-200 ease-out ${isBellOpen
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
            } ${glassDropdown}`}
        >
          <div className="px-5 py-3.5 border-b border-white/15 bg-white/[0.06] flex items-center justify-between">
            <span className="text-sm font-semibold text-white tracking-wide">
              Notifications
              {unreadCount > 0 && (
                <span className="ml-2 text-[10px] font-bold text-[#0f0f0f] bg-[#43B062] px-1.5 py-0.5 rounded-full align-middle">
                  {unreadCount} new
                </span>
              )}
            </span>
            <button
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0}
              className="text-[11px] font-medium text-[#43B062] hover:text-green-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Mark all as read
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto py-1">
            {notificationsLoading && notifications.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8 animate-pulse">
                Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">
                🔕 No notifications yet.
                <br />
                <span className="text-[10px] text-gray-500">
                  You'll see updates here when your bookings are approved or rejected.
                </span>
              </p>
            ) : (
              notifications.map((n) => (
                <NotificationItem
                  key={n._id}
                  n={n}
                  isExpanded={expandedIds.has(n._id)}
                  onToggle={toggleExpanded}
                  onNavigate={handleNotificationClick}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* ===== PROFILE DROPDOWN ===== */}
      {isLoggedIn && (
        <div
          ref={profileDropdownRef}
          className={`absolute right-0 top-[calc(100%+12px)] w-64 origin-top-right transition-all duration-200 ease-out ${isProfileOpen
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
            } ${glassDropdown}`}
        >
          <div className="relative px-5 py-4 border-b border-white/15 overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-60"></div>
            <div className="flex items-center gap-3">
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
                onClick={() => handleProfileNav('/admin/settings')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiSettings size={14} className="text-[#43B062]" />
                </span>
                Profile Settings
              </button>

              <button
                onClick={() => handleProfileNav('/admin')}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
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
                  Log Out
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

              {/* Notifications — opens the bell dropdown instead of navigating */}
              <button
                onClick={() => {
                  if (isBellOpen) {
                    setIsProfileOpen(false);
                    setIsBellOpen(false);
                  } else {
                    openBellDropdown();
                  }
                }}
                className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-200 hover:text-white hover:bg-white/[0.10] transition-all duration-200 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 relative transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
                  <FiBell size={14} className="text-gray-300 group-hover:text-[#43B062] transition-colors duration-200" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] flex items-center justify-center bg-[#43B062] text-[#0f0f0f] text-[8px] font-bold rounded-full">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </span>
                Notifications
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

      {/* ===== MOBILE MENU ===== */}
      {/* Logged-in customers only see Logout here; other account links
          live in the profile dropdown and bell panel */}
      <div
        className={`md:hidden mt-3 overflow-hidden transition-all duration-300 ease-in-out bg-white/5 backdrop-blur-3xl border border-white/20 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] ${isMobileMenuOpen ? 'max-h-[700px] opacity-100' : 'max-h-0 opacity-0 border-transparent'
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
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${location.pathname === '/' && activeSection === 'home'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
                }`}
            >
              Home
            </button>
            <Link
              to="/catalog"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${location.pathname === '/catalog'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
                }`}
            >
              Catalog
            </Link>
            <button
              onClick={() => handleNavClick('about')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${location.pathname === '/' && activeSection === 'about'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
                }`}
            >
              About Us
            </button>
            <button
              onClick={() => handleNavClick('faq')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${location.pathname === '/' && activeSection === 'faq'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
                }`}
            >
              FAQ
            </button>
            <button
              onClick={() => handleNavClick('contact')}
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${location.pathname === '/' && activeSection === 'contact'
                  ? 'text-[#0f0f0f] bg-[#43B062]'
                  : 'text-gray-200 hover:text-white hover:bg-white/10'
                }`}
            >
              Contact
            </button>
          </div>

          {/* ===== MOBILE AUTH SECTION ===== */}
          <div className="flex flex-col gap-1 pt-3 border-t border-white/10">
            {isLoggedIn ? (
              isAdmin ? (
                <>
                  <button
                    onClick={() => { navigate('/admin'); setIsMobileMenuOpen(false); }}
                    className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-semibold text-[#43B062] rounded-lg hover:bg-white/10"
                  >
                    <FiGrid size={16} />
                    Admin Dashboard
                  </button>
                  <button
                    onClick={() => { navigate('/admin/settings'); setIsMobileMenuOpen(false); }}
                    className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10"
                  >
                    <FiSettings size={16} className="text-[#43B062]" />
                    Profile Settings
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-red-400 rounded-lg hover:bg-red-500/10"
                  >
                    <FiLogOut size={16} />
                    Logout
                  </button>
                </>
              ) : (
                /* Customer account links removed here — Logout is the
                   only account action kept in the mobile menu */
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 text-left px-4 py-2.5 text-sm font-medium text-red-400 rounded-lg hover:bg-red-500/10"
                >
                  <FiLogOut size={16} />
                  Logout
                </button>
              )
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