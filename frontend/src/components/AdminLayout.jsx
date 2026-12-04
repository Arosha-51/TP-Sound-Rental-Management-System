import { useState, useEffect, useLayoutEffect, useRef, useContext, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FiHome, FiBox, FiCalendar, FiRefreshCw,
  FiBarChart2, FiUsers, FiLogOut, FiBell, FiMenu, FiX,
  FiSettings, FiGlobe, FiChevronDown, FiCheck, FiCheckCircle, FiExternalLink,
} from 'react-icons/fi';
import logo from '../assets/Logo.png';
import { useAuth } from '../context/AuthContext';
import ToastContext from '../context/ToastContext';
import api from '../services/api';

// ===== LOGOUT HOOK =====
function usePerformLogout(navigate, notify, contextLogout) {
  return useCallback(() => {
    contextLogout?.();
    localStorage.removeItem('token');
    localStorage.removeItem('authToken');
    localStorage.removeItem('adminEmail');
    localStorage.removeItem('adminName');
    notify?.('Signed Out', 'You have been logged out of the admin session.');
    navigate('/', { replace: true });
    setTimeout(() => {
      if (window.location.pathname.includes('/admin')) {
        window.location.replace('/');
      }
    }, 50);
  }, [navigate, notify, contextLogout]);
}

// ===== NOTIFICATION TYPE → ICON + COLOR MAP =====
const NOTIF_STYLES = {
  admin_new_request:       { icon: <FiCalendar size={16} />,   bg: 'bg-[#43B062]/15', fg: 'text-[#43B062]', ring: 'border-[#43B062]/30' },
  admin_booking_cancelled: { icon: <FiX size={16} />,          bg: 'bg-[#E5604C]/15', fg: 'text-[#E5604C]', ring: 'border-[#E5604C]/30' },
  admin_return_processed:  { icon: <FiRefreshCw size={16} />,  bg: 'bg-yellow-500/15', fg: 'text-yellow-400', ring: 'border-yellow-500/30' },
  booking_approved:        { icon: <FiCheckCircle size={16} />, bg: 'bg-[#43B062]/15', fg: 'text-[#43B062]', ring: 'border-[#43B062]/30' },
  booking_rejected:        { icon: <FiX size={16} />,          bg: 'bg-[#E5604C]/15', fg: 'text-[#E5604C]', ring: 'border-[#E5604C]/30' },
  system:                  { icon: <FiBell size={16} />,       bg: 'bg-white/10',     fg: 'text-gray-300', ring: 'border-white/15' },
  default:                 { icon: <FiBell size={16} />,       bg: 'bg-white/10',     fg: 'text-gray-300', ring: 'border-white/15' },
};

const getNotifStyle = (type) => NOTIF_STYLES[type] || NOTIF_STYLES.default;

const timeAgo = (dateStr) => {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

// Legacy notifications may carry no explicit type, so infer it from keywords in the message.
const guessTypeFromMessage = (msg = '') => {
  if (msg.toLowerCase().includes('cancel')) return 'admin_booking_cancelled';
  if (msg.toLowerCase().includes('return') || msg.toLowerCase().includes('refund')) return 'admin_return_processed';
  return 'admin_new_request';
};

// ===== ADMIN NOTIFICATION CENTER =====
// Portal-based dropdown that anchors itself to the bell trigger.
// Fetches /api/notifications each time it opens, supports mark-one
// and mark-all read (PUT with a PATCH fallback for older backends),
// and can filter the visible list down to unread items only.
function AdminNotificationCenter({ open, onClose, triggerRef, navigate }) {
  const panelRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const unreadCount = notifs.filter((n) => !n.isRead).length;

  // ===== PANEL POSITIONING =====
  // Anchors the panel below the trigger's right edge and keeps it
  // aligned on window resize and any ancestor scroll.
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({
      top: rect.bottom + 12,
      right: window.innerWidth - rect.right,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  // Close on outside click or Escape, while ignoring clicks on the trigger itself.
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (
        panelRef.current && !panelRef.current.contains(e.target) &&
        triggerRef.current && !triggerRef.current.contains(e.target)
      ) onClose();
    };
    const handleEsc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose, triggerRef]);

  // ===== DATA FETCHING =====
  // Re-fetches the full notification list every time the panel opens
  // so the admin always sees the latest requests.
  useEffect(() => {
    if (!open) return;
    const fetchNotifs = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/notifications');
        const list = Array.isArray(data) ? data : data.notifications || [];
        setNotifs(list);
      } catch (err) {
        console.error('Failed to fetch notifications:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifs();
  }, [open]);

  const markAsRead = async (id) => {
    setNotifs((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    try {
      await api.put(`/notifications/${id}/read`);
    } catch (err) {
      console.error('Mark-read failed:', err);
    }
  };

  const markAllAsRead = async () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await api.put('/notifications/read-all');
    } catch {
      try {
        await api.patch('/notifications/read-all');
      } catch (err) {
        console.error('Mark-all failed:', err);
      }
    }
  };

  const handleNotifClick = (n) => {
    if (!n.isRead) markAsRead(n._id);
    onClose();
    if (n.bookingId) {
      navigate('/admin/bookings');
    }
  };

  const visible = showUnreadOnly ? notifs.filter((n) => !n.isRead) : notifs;

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{ top: `${pos.top}px`, right: `${pos.right}px` }}
      className="fixed z-[9999] w-[380px] max-w-[calc(100vw-2rem)] isolate
                 bg-[#0d0d0d]/75 backdrop-blur-2xl backdrop-saturate-150
                 border border-white/15 rounded-2xl overflow-hidden
                 shadow-[0_25px_60px_-10px_rgba(0,0,0,0.95),0_0_0_1px_rgba(67,176,98,0.06),inset_0_1px_0_0_rgba(255,255,255,0.12)]
                 animate-[fadeIn_0.15s_ease-out]"
    >
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#1e1e1e]/40 via-[#131313]/60 to-[#0d0d0d]/80"></div>
      <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

      {/* Header */}
      <div className="relative flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-white">Notifications</h3>
          {unreadCount > 0 && (
            <span className="text-[10px] font-bold text-[#43B062] bg-[#43B062]/10 border border-[#43B062]/30 px-2 py-0.5 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUnreadOnly((v) => !v)}
            className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
              showUnreadOnly
                ? 'text-[#43B062] bg-[#43B062]/10 border-[#43B062]/30'
                : 'text-gray-400 bg-white/5 border-white/10 hover:text-white'
            }`}
          >
            Unread
          </button>
          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            title="Mark all as read"
            className="text-gray-400 hover:text-[#43B062] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer p-1"
          >
            <FiCheckCircle size={16} />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="relative max-h-[380px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#2a2a2a_transparent]">
        {loading ? (
          <div className="py-12 text-center text-gray-500 text-xs">Loading notifications…</div>
        ) : visible.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <FiBell size={20} className="text-gray-600" />
            </div>
            <p className="text-gray-500 text-xs">
              {showUnreadOnly ? 'No unread notifications 🎉' : 'No notifications yet.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {visible.slice(0, 25).map((n) => {
              const style = getNotifStyle(n.type || guessTypeFromMessage(n.message));
              return (
                <button
                  key={n._id}
                  onClick={() => handleNotifClick(n)}
                  className={`relative w-full text-left flex gap-3 px-5 py-3.5 transition-colors duration-200 cursor-pointer
                              hover:bg-white/[0.05] ${!n.isRead ? 'bg-[#43B062]/[0.04]' : ''}`}
                >
                  {!n.isRead && (
                    <span className="absolute left-[9px] top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#43B062] shadow-[0_0_6px_rgba(67,176,98,0.9)]"></span>
                  )}
                  <span className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${style.bg} ${style.fg} ${style.ring}`}>
                    {style.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`text-xs font-semibold truncate ${n.isRead ? 'text-gray-400' : 'text-white'}`}>
                        {n.title}
                      </span>
                      <span className="text-[10px] text-gray-600 shrink-0">{timeAgo(n.createdAt)}</span>
                    </span>
                    <span className="block text-[11px] text-gray-500 leading-relaxed line-clamp-2 mt-0.5">
                      {n.message}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="relative border-t border-white/[0.08]">
        <button
          onClick={() => { onClose(); navigate('/admin/bookings'); }}
          className="w-full flex items-center justify-center gap-2 py-3 text-[11px] font-semibold text-gray-400 hover:text-[#43B062] transition-colors cursor-pointer"
        >
          <FiExternalLink size={12} />
          View All Bookings
        </button>
      </div>
    </div>,
    document.body
  );
}

// ===== ADMIN PROFILE DROPDOWN =====
// Portal-rendered profile card anchored to the header avatar.
// Shows account details plus navigation to settings, the public
// homepage, and the logout action.
function AdminProfileDropdown({ open, onClose, triggerRef, navigate, admin, onLogout }) {
  const panelRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, right: 0 });

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({
      top: rect.bottom + 12,
      right: window.innerWidth - rect.right,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (
        panelRef.current && !panelRef.current.contains(e.target) &&
        triggerRef.current && !triggerRef.current.contains(e.target)
      ) onClose();
    };
    const handleEsc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{ top: `${pos.top}px`, right: `${pos.right}px` }}
      className="fixed z-[9999] w-64 isolate
                 bg-[#0d0d0d]/70 backdrop-blur-2xl backdrop-saturate-150
                 border border-white/15 rounded-2xl overflow-hidden
                 shadow-[0_25px_60px_-10px_rgba(0,0,0,0.95),0_0_0_1px_rgba(67,176,98,0.06),inset_0_1px_0_0_rgba(255,255,255,0.12)]
                 animate-[fadeIn_0.15s_ease-out]"
    >
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#1e1e1e]/40 via-[#131313]/60 to-[#0d0d0d]/80"></div>
      <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

      <div className="relative px-5 pt-5 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-[#43B062] rounded-full flex items-center justify-center text-black font-bold text-base shadow-[0_0_14px_rgba(67,176,98,0.4)]">
            {admin.initial}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{admin.name}</p>
            <p className="text-[11px] text-gray-500 truncate">{admin.email}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 mt-3 text-[9px] uppercase tracking-wider font-semibold text-[#43B062] bg-[#43B062]/10 border border-[#43B062]/30 px-2 py-0.5 rounded">
          <span className="w-1.5 h-1.5 rounded-full bg-[#43B062] shadow-[0_0_6px_rgba(67,176,98,0.9)]"></span>
          Admin Account
        </span>
      </div>

      <div className="relative py-2">
        <button
          onClick={() => navigate('/admin/settings')}
          className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-300 hover:bg-white/[0.10] hover:text-white w-full transition-colors duration-200 cursor-pointer text-left"
        >
          <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
            <FiSettings size={14} className="text-[#43B062]" />
          </span>
          Profile Settings
        </button>

        <button
          onClick={() => navigate('/')}
          className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-300 hover:bg-white/[0.10] hover:text-white w-full transition-colors duration-200 cursor-pointer text-left"
        >
          <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-white/20 group-hover:border-white/30">
            <FiGlobe size={14} className="text-[#43B062]" />
          </span>
          Homepage
        </button>
      </div>

      <div className="relative border-t border-white/[0.08] py-2">
        <button
          onClick={onLogout}
          className="group flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/15 w-full transition-colors duration-200 cursor-pointer text-left"
        >
          <span className="w-7 h-7 rounded-lg bg-red-500/10 border border-red-500/25 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-red-500/20">
            <FiLogOut size={14} />
          </span>
          Log Out
        </button>
      </div>
    </div>,
    document.body
  );
}

// ===== PREMIUM BUTTON =====
// Shared sidebar button with hover shine sweep and click ripple
// effects layered behind the content.
function PremiumButton({
  children, onClick, className = '',
  shine = true, rippleColor = 'bg-white/20',
  ...props
}) {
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
    setTimeout(() => setRipples((r) => r.filter((item) => item.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  return (
    <button
      onClick={handleClick}
      className={`relative overflow-hidden group/premium cursor-pointer select-none ${className}`}
      {...props}
    >
      {shine && (
        <span className="absolute inset-0 pointer-events-none">
          <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/15 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/premium:translate-x-[350%]"></span>
        </span>
      )}
      {ripples.map((r) => (
        <span
          key={r.id}
          className={`absolute rounded-full pointer-events-none animate-[ripple_0.6s_ease-out_forwards] ${rippleColor}`}
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-3.5 px-4 py-3 w-full text-left">
        {children}
      </span>
    </button>
  );
}

// ===== ADMIN LAYOUT =====
function AdminLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { logout } = useAuth();
  const toastCtx = useContext(ToastContext);
  const { success: notify } = toastCtx || {};

  /* ===== Profile dropdown ===== */
  const [profileOpen, setProfileOpen] = useState(false);
  const profileTriggerRef = useRef(null);

  /* Notification dropdown + unread badge */
  const [notifOpen, setNotifOpen] = useState(false);
  const notifTriggerRef = useRef(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // Toggling this state re-triggers the badge's pulse animation when
  // new unread notifications arrive.
  const [badgePulse, setBadgePulse] = useState(false);

  /* ===== Admin profile ===== */
  // Seed from localStorage so the header renders instantly on refresh,
  // then reconcile with the live /auth/me profile.
  const [admin, setAdmin] = useState({
    name: localStorage.getItem('adminName') || 'Admin User',
    email: localStorage.getItem('adminEmail') || 'admin@tpsound.lk',
    initial: (localStorage.getItem('adminName') || 'A').trim().charAt(0).toUpperCase(),
  });

  useEffect(() => {
    let cancelled = false;

    const fetchAdmin = async () => {
      try {
        const { data } = await api.get('/auth/me');
        const u = data.user || data.admin || data;
        const name = u.name || u.fullName || 'Admin User';
        const email = u.email || 'admin@tpsound.lk';
        if (cancelled) return;
        setAdmin({ name, email, initial: name.trim().charAt(0).toUpperCase() });
        localStorage.setItem('adminName', name);
        localStorage.setItem('adminEmail', email);
      } catch (err) {
        console.error('Failed to fetch admin profile:', err);
      }
    };

    fetchAdmin();
    return () => { cancelled = true; };
  }, []);

  // Listen for a settings page update event so the header profile
  // details refresh without a page reload.
  useEffect(() => {
    const handleProfileUpdate = (e) => {
      const u = e.detail || {};
      setAdmin((prev) => {
        const next = { name: u.name || prev.name, email: u.email || prev.email };
        return { ...next, initial: next.name.trim().charAt(0).toUpperCase() };
      });
    };
    window.addEventListener('tp-admin-profile-updated', handleProfileUpdate);
    return () => window.removeEventListener('tp-admin-profile-updated', handleProfileUpdate);
  }, []);

  // ===== UNREAD POLLING =====
  // Keeps the bell badge in sync by refreshing the unread count every
  // 30 seconds. Failures are swallowed intentionally — a stale badge
  // resolves on the next successful poll.
  const fetchUnreadCount = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      const list = Array.isArray(data) ? data : data.notifications || [];
      const count = list.filter((n) => !n.isRead).length;
      setUnreadCount(count);
      setBadgePulse((prev) => (count > 0 ? !prev : prev));
    } catch (err) {
      // Stale badge is acceptable; next poll will retry.
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  // Refresh the count immediately whenever the panel is about to open.
  const toggleNotif = () => {
    if (!notifOpen) fetchUnreadCount();
    setNotifOpen((o) => !o);
  };

  // Close both dropdowns whenever the route changes.
  useEffect(() => {
    setProfileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const menuItems = [
    { name: 'Dashboard', path: '/admin', icon: <FiHome size={20} /> },
    { name: 'Inventory', path: '/admin/inventory', icon: <FiBox size={20} /> },
    { name: 'Booking Requests', path: '/admin/bookings', icon: <FiCalendar size={20} /> },
    { name: 'Check-In / Returns', path: '/admin/check-in', icon: <FiRefreshCw size={20} /> },
    { name: 'Customers', path: '/admin/customers', icon: <FiUsers size={20} /> },
    { name: 'Analytics', path: '/admin/analytics', icon: <FiBarChart2 size={20} /> },
  ];

  const currentTitle =
    menuItems.find((item) => item.path === location.pathname)?.name ||
    (location.pathname === '/admin/settings' ? 'Profile Settings' : 'Admin Portal');

  const NavItem = ({ item, isMobile = false }) => {
    const isActive = location.pathname === item.path;
    return (
      <Link
        to={item.path}
        onClick={() => isMobile && setMobileOpen(false)}
        className={`relative overflow-hidden group/nav flex items-center gap-4 px-4 py-3 rounded-xl text-sm cursor-pointer select-none
                    transition-all duration-300 ease-out will-change-transform
                    hover:translate-x-1 hover:bg-white/[0.06] active:scale-[0.97] active:duration-75
                    ${isActive
                      ? 'bg-gradient-to-r from-[#43B062]/25 to-[#43B062]/5 text-[#43B062] font-bold shadow-[inset_0_0_0_1px_rgba(67,176,98,0.35),0_4px_16px_-4px_rgba(67,176,98,0.35)]'
                      : 'text-gray-400 font-semibold hover:text-white'}`}
      >
        {isActive && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-full bg-[#43B062] shadow-[0_0_12px_rgba(67,176,98,0.9)]"></span>
        )}
        <span className={`transition-colors duration-300 ${isActive ? 'text-[#43B062]' : 'text-gray-500 group-hover/nav:text-[#43B062]'}`}>
          {item.icon}
        </span>
        <span>{item.name}</span>
      </Link>
    );
  };

  const performLogout = usePerformLogout(navigate, notify, logout);

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-7 pb-8 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/[0.08] p-1.5 flex items-center justify-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <img src={logo} alt="Logo" className="w-full h-full object-contain" />
        </div>
        <div>
          <h1 className="text-[#43B062] font-bold text-lg leading-tight">TP Sound &</h1>
          <p className="text-gray-500 text-xs">Musical Gear Rentals</p>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => (
          <NavItem key={item.name} item={item} isMobile={isMobile} />
        ))}
      </nav>

      <div className="px-3 pb-6">
        <div className="h-[1px] bg-white/[0.06] mb-4 mx-2"></div>
        <PremiumButton
          shine={false}
          rippleColor="bg-[#E5604C]/25"
          onClick={performLogout}
          className="w-full rounded-xl text-sm font-semibold text-gray-500
                     transition-all duration-300 ease-out will-change-transform
                     hover:translate-x-1 hover:bg-[#E5604C]/10 hover:text-[#E5604C]
                     hover:shadow-[0_4px_16px_-4px_rgba(229,96,76,0.35)]
                     active:scale-[0.97] active:duration-75"
        >
          <span className="text-gray-500 transition-colors duration-300 group-hover/premium:text-[#E5604C]">
            <FiLogOut size={20} />
          </span>
          <span>Log out</span>
        </PremiumButton>
      </div>
    </div>
  );

  return (
    <div className="h-screen bg-[#0d0d0d] text-white overflow-hidden font-sans relative">

      {/* Ambient glow blobs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-1/4 left-0 w-[450px] h-[450px] rounded-full bg-[#43B062]/[0.07] blur-[100px]"></div>
        <div className="absolute bottom-0 -left-20 w-[350px] h-[350px] rounded-full bg-[#43B062]/[0.05] blur-[110px]"></div>
        <div className="absolute -top-32 right-1/4 w-[550px] h-[550px] rounded-full bg-[#43B062]/[0.08] blur-[110px]"></div>
        <div className="absolute top-1/2 right-0 w-[400px] h-[400px] rounded-full bg-[#2dd4a8]/[0.05] blur-[120px]"></div>
        <div className="absolute bottom-0 left-1/3 w-[500px] h-[500px] rounded-full bg-[#43B062]/[0.06] blur-[120px]"></div>
      </div>

      {/* Floating glass sidebar (desktop). Kept at z-20 so page modals
          (z-40+) layer above it; the dropdown portals sit at z-[9999]
          and are unaffected. */}
      <aside
        className="hidden lg:flex fixed top-4 bottom-4 left-4 w-64 z-20 flex-col
                   bg-[#161616]/55 backdrop-blur-2xl
                   border border-white/10
                   rounded-2xl
                   shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(255,255,255,0.08)]"
      >
        <SidebarContent />
      </aside>

      {/* Mobile drawer — z-50 keeps the overlay as the highest on-page layer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]"
            onClick={() => setMobileOpen(false)}
          ></div>
          <aside
            className="absolute top-4 bottom-4 left-4 right-16 bg-[#161616]/70 backdrop-blur-2xl
                       border border-white/10 rounded-2xl shadow-2xl
                       animate-[slideRight_0.3s_ease-out] flex flex-col"
          >
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors cursor-pointer p-1"
            >
              <FiX size={20} />
            </button>
            <SidebarContent isMobile />
          </aside>
        </div>
      )}

      {/* ===== MAIN CONTENT ===== */}
      <main className="lg:ml-[288px] h-full flex flex-col overflow-hidden relative z-10">

        {/* Floating glass top bar — z-10 sits below page modals but above content */}
        <header
          className="absolute top-0 left-0 right-0 z-30 mx-4 mt-4
                     bg-[#161616]/35 backdrop-blur-3xl backdrop-saturate-150
                     border border-white/15
                     rounded-2xl
                     shadow-[0_12px_40px_-10px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.14)]"
        >
          <div className="flex items-center justify-between px-5 py-3.5">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden text-gray-400 hover:text-white transition-colors cursor-pointer p-1.5 rounded-lg hover:bg-white/5"
              >
                <FiMenu size={20} />
              </button>

              <div className="flex items-center gap-3">
                <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
                <div>
                  <p className="text-gray-500 text-[9px] font-semibold tracking-[0.25em] uppercase leading-none mb-1">
                    Admin Portal
                  </p>
                  <h2 className="text-white font-bold text-base leading-none tracking-tight
                                 drop-shadow-[0_0_8px_rgba(67,176,98,0.15)]">
                    {currentTitle}
                  </h2>
                </div>
              </div>
            </div>

            {/* Trigger buttons: notifications + profile */}
            <div className="flex items-center gap-4">

              {/* Notification bell with unread badge */}
              <div
                ref={notifTriggerRef}
                onClick={toggleNotif}
                title="Notifications"
                className="relative text-gray-400 hover:text-[#43B062] transition-colors p-2 rounded-xl hover:bg-white/5 cursor-pointer select-none group"
              >
                <FiBell size={20} />
                {unreadCount > 0 && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center
                               bg-[#43B062] text-black text-[10px] font-bold rounded-full
                               shadow-[0_0_10px_rgba(67,176,98,0.9)]
                               ${badgePulse ? 'animate-pulse' : ''}`}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
                {unreadCount > 0 && (
                  <span className="absolute top-[7px] right-[7px] w-2 h-2 rounded-full bg-[#43B062]/40 animate-ping pointer-events-none"></span>
                )}
              </div>

              <div className="h-6 w-[1px] bg-white/[0.08]"></div>

              {/* Profile trigger */}
              <div
                ref={profileTriggerRef}
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-3 px-2 py-1 rounded-xl hover:bg-white/5 transition-all duration-300 cursor-pointer select-none group"
              >
                <div className="w-9 h-9 bg-[#43B062] rounded-full flex items-center justify-center text-black font-bold text-sm shadow-[0_0_14px_rgba(67,176,98,0.4)] group-hover:shadow-[0_0_20px_rgba(67,176,98,0.7)] transition-all duration-300">
                  {admin.initial}
                </div>
                <div className="hidden md:block">
                  <p className="text-sm font-semibold text-white leading-tight">{admin.name}</p>
                  <p className="text-[11px] text-gray-500">Proprietor</p>
                </div>
                <FiChevronDown
                  size={14}
                  className={`hidden md:block text-gray-500 transition-transform duration-300 ${
                    profileOpen ? 'rotate-180 text-[#43B062]' : ''
                  }`}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <div
          className="flex-1 overflow-y-auto px-6 pt-[104px] pb-6 bg-transparent
                     [scrollbar-width:thin] [scrollbar-color:#2a2a2a_transparent]"
        >
          {children}
        </div>
      </main>

      {/* Dropdowns render through portals at z-[9999], safely above all page layers */}
      <AdminProfileDropdown
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        triggerRef={profileTriggerRef}
        navigate={navigate}
        admin={admin}
        onLogout={performLogout}
      />

      <AdminNotificationCenter
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        triggerRef={notifTriggerRef}
        navigate={navigate}
        onSuccessSync={fetchUnreadCount}
      />
    </div>
  );
}

export default AdminLayout;