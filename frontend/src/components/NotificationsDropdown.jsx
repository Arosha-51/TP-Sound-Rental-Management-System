import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-icons-f-placeholder'; // placeholder — see real import below
import { FiBell } from 'react-icons/fi';
import { getNotifications, markAllAsRead, markAsRead } from '../services/notificationService';

// Shared dropdown component used by both the admin portal and the
// customer navbar. `variant` only swiches styling and the click
// routing: admins are sent to the bookings dashboard, customers to
// their booking tracking page.
function NotificationsDropdown({ variant = 'admin' }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await getNotifications();
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error('Failed to fetch notifications', err);
    }
  }, []);

  // Initial fetch plus periodic polling. The short interval keeps
  // approval/rejection alerts near-realtime for the proprietor
  // without needing websockets.
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close the dropdown when clicking anywhere outside of it.
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  // Marks the notification as read, then routes based on context:
  // admins land on the pending-requests table, customers go to their
  // booking tracking page using the booking ID embedded in the
  // notification payload.
  const handleNotificationClick = async (n) => {
    try {
      if (!n.isRead) {
        await markAsRead(n._id);
        setNotifications((prev) =>
          prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      setOpen(false);
      if (variant === 'admin') {
        navigate('/admin/bookings');
      } else if (n.bookingId?.bookingId) {
        navigate(`/track/${n.bookingId.bookingId}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Convert a createdAt timestamp into a short relative label
  // ("2 hours ago"); falls back to day precision for older entries
  const timeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* ===== BELL BUTTON ===== */}
      {/* Badge shows the unread count, capped at 9+ to avoid overflow */}
      <button
        onClick={() => setOpen((o) => !o)}
        className={`relative p-2.5 rounded-full transition-all duration-300 cursor-pointer ${
          variant === 'admin'
            ? 'text-gray-400 hover:text-[#43B062] hover:bg-white/5 rounded-xl'
            : 'border border-[#43B062]/40 text-[#43B062] hover:bg-[#43B062]/10'
        }`}
      >
        <FiBell size={variant === 'admin' ? 20 : 18} />
        {unreadCount > 0 && (
          <span
            className={`absolute ${
              variant === 'admin' ? 'top-0.5 right-0.5' : '-top-1.5 -right-1.5'
            } bg-[#43B062] text-black text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-[0_0_10px_rgba(67,176,98,0.8)]`}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* ===== NOTIFICATIONS DROPDOWN ===== */}
      {open && (
        <div
          className={`absolute right-0 ${
            variant === 'admin' ? 'mt-2' : 'mt-3'
          } w-80 bg-[#1e1e1e] border border-white/10 rounded-2xl
                     shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden z-[90]
                     animate-fade-in-up`}
        >
          <div className="px-5 py-4 flex justify-between items-center border-b border-white/10">
            <h3 className="text-white font-semibold">
              {variant === 'admin' ? 'Admin Notifications' : 'Notifications'}
            </h3>
            <button
              onClick={handleMarkAllAsRead}
              className="text-[#43B062] text-sm hover:text-[#4dc76f] transition-colors cursor-pointer"
            >
              Mark all as read
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto custom-scrollbar">
            {notifications.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  onClick={() => handleNotificationClick(n)}
                  className={`w-full text-left px-5 py-4 border-b border-white/5 hover:bg-white/5
                              transition-colors cursor-pointer ${!n.isRead ? 'bg-[#43B062]/5' : ''}`}
                >
                  <div className="flex gap-3">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${
                        n.isRead ? 'bg-gray-600' : 'bg-[#43B062]'
                      }`}
                    ></span>
                    <div>
                      <h4 className="text-white font-semibold text-sm">{n.title}</h4>
                      <p className="text-gray-400 text-sm mt-0.5">{n.message}</p>
                      <p className="text-gray-500 text-xs mt-1">{timeAgo(n.createdAt)}</p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationsDropdown;