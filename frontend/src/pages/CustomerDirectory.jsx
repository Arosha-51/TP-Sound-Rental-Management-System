/* =====================================================================
   CUSTOMER DIRECTORY PAGE (Screen #16)
   File: frontend/src/pages/AdminCustomers.jsx

   API: GET /api/customers + GET /api/bookings
   Style: matches the Dashboard / Settings premium theme.

   Layout notes (v3, per client request):
   - The right-side history panel was removed entirely.
   - Selected customer details and their past rentals now render as a
     full-width section BELOW the customer table.
   - Only the rentals list inside that section scrolls internally;
     the page itself scrolls normally.

   Modal stacking fix (v5, final):
   - Problem: even with a high z-index, the admin sidebar stayed sharp
     and visible above the modal. The modal was rendered inside the
     admin layout subtree, and because the sidebar lives in a separate
     fixed stacking context (or the layout creates one via
     transform/filter), no z-index inside that subtree can ever beat it.
   - Fix: both modals (BookingDetailModal + AddCustomerModal) render
     through a React portal directly into document.body, outside the
     layout subtree, combined with a very high z-index and
     isolation: isolate. The backdrop-blur now uniformly covers the
     entire viewport, including the sidebar.
   ===================================================================== */

import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import {
  FiSearch, FiFilter, FiUserPlus, FiX, FiUsers,
  FiPhone, FiDownload, FiMusic, FiRefreshCw, FiAlertTriangle,
  FiUserCheck, FiChevronDown, FiEye, FiPackage,
} from 'react-icons/fi';
// Default export; guarded usage keeps the page working if the provider is absent
import ToastContext from '../context/ToastContext';

const BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

// ===== AUTH HEADER =====

/*
 * Builds the Authorization header from whichever token key is present.
 * Returning an empty object when unauthenticated keeps requests valid
 * (plain fetch without the header) instead of sending "Bearer undefined".
 */
const getAuthHeaders = () => {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('adminToken') ||
    localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/* =====================================================================
   PORTAL WRAPPER — core of the v5 stacking fix.
   Renders children into document.body, lifting the modal out of the
   admin layout's stacking context. No sidebar z-index can compete once
   the modal lives at body level.
   isolation: isolate keeps the modal's own stacking self-contained.
   ===================================================================== */
function PortalOverlay({ children }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="cp-portal-fixed"
      // Fixed, above any typical sidebar z-index
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        isolation: 'isolate',
      }}
    >
      {children}
    </div>,
    document.body
  );
}

// ===== LOCAL KEYFRAMES =====

/* Inline stylesheet for this page: animations, internal scrolling,
   button icon spin states, and portal overlay resets. Keeping it here
   scopes the styles without a global CSS file. */
function DirectoryStyles() {
  return (
    <style>{`
      @keyframes cdFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes cdSlideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes cdRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes cdPopIn {
        0% { opacity: 0; transform: scale(0.85); }
        60% { transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes cdRipple {
        from { transform: scale(0); opacity: 0.4; }
        to { transform: scale(1); opacity: 0; }
      }
      @keyframes cdSpin { to { transform: rotate(360deg); } }
      @keyframes cdModalIn {
        from { opacity: 0; transform: translateY(24px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes cdShake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-5px); }
        75% { transform: translateX(5px); }
      }
      @keyframes cdBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }
      @keyframes cdIconSpinOnce {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      /* History section expand / collapse (renders below the table). */
      @keyframes cdSectionCollapse {
        0%   { opacity: 1; transform: translateY(0) scale(1); max-height: 1600px; }
        40%  { opacity: 0; transform: translateY(14px) scale(0.97); }
        100% { opacity: 0; transform: translateY(28px) scale(0.94); max-height: 0; }
      }
      @keyframes cdSectionExpand {
        0%   { opacity: 0; transform: translateY(28px) scale(0.96); max-height: 0; }
        100% { opacity: 1; transform: translateY(0) scale(1); max-height: none; }
      }
      .cddir-hist-expanding  { animation: cdSectionExpand 0.5s cubic-bezier(0.22,1,0.36,1); transform-origin: top center; }
      .cddir-hist-collapsing { animation: cdSectionCollapse 0.38s cubic-bezier(0.4,0,1,1) forwards; overflow: hidden; pointer-events: none; }

      /* Rentals list scrolls internally only; page scroll stays untouched. */
      .cddir-scroll-y {
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: #2a2a2a transparent;
      }
      .cddir-scroll-y::-webkit-scrollbar { width: 6px; }
      .cddir-scroll-y::-webkit-scrollbar-track { background: transparent; }
      .cddir-scroll-y::-webkit-scrollbar-thumb {
        background: #2a2a2a; border-radius: 999px;
      }
      .cddir-scroll-y::-webkit-scrollbar-thumb:hover { background: rgba(67,176,98,0.5); }

      /* Button icon spin states: one-shot on interaction, loop while busy. */
      .cdbtn-content svg { display: inline-block; }
      .cdbtn-content.spinning svg {
        animation: cdIconSpinOnce 0.6s cubic-bezier(0.4, 0, 0.2, 1);
      }
      .cdbtn-content.spin-loop svg {
        animation: cdIconSpinOnce 0.8s linear infinite;
      }

      /* Portal overlay sits at document.body level; reset any inherited
         margins/padding from admin layout containers. */
      .cp-portal-fixed { margin: 0; padding: 0; }
    `}</style>
  );
}

/* =====================================================================
   ACTION BUTTON — premium button with ripple + icon spin feedback.
   Clicking spawns a ripple from the cursor position and re-keys the
   content span to replay the icon spin animation. stopPropagation is
   important here: portal modals live at body level, so button clicks
   must not reach document-level listeners.
   ===================================================================== */
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', full = false,
  iconSpinOnLoad = false,
  className = '', ...props
}) {
  const [ripples, setRipples] = useState([]);
  const [spinCount, setSpinCount] = useState(0);

  const variants = {
    primary:
      'bg-[#43B062] text-black ' +
      'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#2a2a2a] text-gray-300 ' +
      'shadow-[0_4px_14px_-6px_rgba(0,0,0,0.6)] ' +
      'hover:bg-[#333] hover:text-white ' +
      'hover:shadow-[0_10px_24px_-8px_rgba(0,0,0,0.8),0_0_0_1px_rgba(67,176,98,0.25)]',
    danger:
      'bg-[#E5604C]/10 text-[#E5604C] border border-[#E5604C]/30 ' +
      'hover:bg-[#E5604C]/20 ' +
      'hover:shadow-[0_10px_24px_-8px_rgba(229,96,76,0.45),0_0_0_1px_rgba(229,96,76,0.35)]',
  };

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-bold rounded-xl px-7 py-2.5 text-sm cursor-pointer ' +
    'select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed ' +
    'disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:shadow-none';

  const handleClick = (e) => {
    e.stopPropagation();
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
    setSpinCount((c) => c + 1);
    if (onClick) onClick(e);
  };

  const contentClass =
    'cdbtn-content relative z-10 inline-flex items-center gap-1.5 ' +
    (iconSpinOnLoad ? 'spin-loop' : spinCount > 0 ? 'spinning' : '');

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {/* Sweep highlight on hover */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{
            width: r.size,
            height: r.size,
            left: r.x,
            top: r.y,
            animation: 'cdRipple 0.6s ease-out forwards',
          }}
        ></span>
      ))}
      {/* Re-keyed on every click so the spin animation replays */}
      <span key={spinCount} className={contentClass}>
        {children}
      </span>
    </button>
  );
}

/* =====================================================================
   ICON ACTION — small square icon button used for close/secondary acts.
   stopPropagation prevents the click from bubbling to row or backdrop
   handlers when used inside clickable containers.
   ===================================================================== */
function IconAction({ children, onClick, tone = 'green', title, disabled = false, className = '' }) {
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick && onClick(e);
      }}
      className={`p-2 bg-[#2a2a2a] rounded-lg cursor-pointer select-none
                  transition-[background-color,color,box-shadow] duration-200 ease-out
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]
                  active:scale-[0.9] active:duration-75
                  disabled:opacity-40 disabled:cursor-not-allowed
                  ${
                    tone === 'gray'
                      ? 'text-gray-300 hover:text-white hover:bg-[#333] hover:shadow-[0_4px_14px_-4px_rgba(255,255,255,0.3)]'
                      : 'text-gray-300 hover:text-[#43B062] hover:bg-[#43B062]/10 hover:shadow-[0_4px_14px_-4px_rgba(67,176,98,0.55)]'
                  } ${className}`}
    >
      {children}
    </button>
  );
}

// ===== BOOKING STATUS BADGE =====

/* Maps each booking status to a color set (dot, text, background, glow).
   Unknown statuses fall back to the neutral "Completed" styling. */
const BOOKING_STATUS_META = {
  Pending:   { dot: 'bg-amber-400', text: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/30',  glow: 'shadow-[0_0_10px_-2px_rgba(251,191,36,0.35)]' },
  Approved:  { dot: 'bg-[#43B062]', text: 'text-[#43B062]', bg: 'bg-[#43B062]/10 border-[#43B062]/30',  glow: 'shadow-[0_0_10px_-2px_rgba(67,176,98,0.45)]' },
  Active:    { dot: 'bg-sky-400',   text: 'text-sky-400',   bg: 'bg-sky-400/10 border-sky-400/30',      glow: 'shadow-[0_0_10px_-2px_rgba(56,189,248,0.4)]' },
  Completed: { dot: 'bg-gray-400',  text: 'text-gray-300',  bg: 'bg-gray-400/10 border-gray-400/25',    glow: '' },
  Rejected:  { dot: 'bg-[#E5604C]', text: 'text-[#E5604C]', bg: 'bg-[#E5604C]/10 border-[#E5604C]/30',  glow: 'shadow-[0_0_10px_-2px_rgba(229,96,76,0.4)]' },
};

function BookingStatusBadge({ status }) {
  const meta = BOOKING_STATUS_META[status] || BOOKING_STATUS_META.Completed;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${meta.bg} ${meta.text} ${meta.glow}`}
      style={{ animation: 'cdPopIn 0.35s ease-out' }}
    >
      {/* Blinking dot signals a "live" status */}
      <span
        className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}
        style={{ animation: 'cdBlink 2s ease-in-out infinite' }}
      />
      {status || 'Pending'}
    </span>
  );
}

/* =====================================================================
   CUSTOMER STATUS BADGE — directory row-level status derived from
   booking history (Active / Overdue / Inactive).
   ===================================================================== */
function StatusBadge({ status }) {
  const config = {
    Active: { dot: 'bg-[#43B062]', text: 'text-[#43B062]', bg: 'bg-[#43B062]/10', border: 'border-[#43B062]/30' },
    Overdue: { dot: 'bg-[#E5604C]', text: 'text-[#E5604C]', bg: 'bg-[#E5604C]/10', border: 'border-[#E5604C]/30' },
    Inactive: { dot: 'bg-gray-500', text: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/30' },
  }[status] || { dot: 'bg-gray-500', text: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/30' };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${config.text} ${config.bg} border ${config.border}`}
      style={{ animation: 'cdPopIn 0.35s ease-out' }}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`}></span>
      {status}
    </span>
  );
}

/* =====================================================================
   BOOKING DETAIL MODAL — shares the Booking Management (#14) premium
   styling. Rendered through the body-level portal so its backdrop-
   blur always covers the sidebar. Shows full booking info, a Check-Out
   action for Approved bookings, and contract PDF download.
   ===================================================================== */
function BookingDetailModal({ booking, customerIdRef, onClose, onDownload, onCheckOut, downloadingId, checkingOutId }) {
  if (!booking) return null;

  // Split the bookingId so the prefix renders in serif and the numeric
  // part renders in the accent cursive style.
  const idParts = (booking.bookingId || 'TP-Details').split('-');

  return (
    <PortalOverlay>
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md flex justify-center items-center p-4"
        style={{ animation: 'cdFadeIn 0.2s ease-out' }}
        // Block accidental closure while an async action is in flight
        onClick={() => !checkingOutId && !downloadingId && onClose()}
      >
        <div
          className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-lg border border-[#2a2a2a]
                      shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(67,176,98,0.2)]
                      max-h-[90vh] overflow-y-auto relative overflow-x-hidden cddir-scroll-y"
          style={{ animation: 'cdModalIn 0.25s cubic-bezier(0.22,1,0.36,1)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top green gradient strip */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

          <div className="absolute top-4 right-4">
            <IconAction title="Close" tone="gray" onClick={onClose}>
              <FiX size={16} />
            </IconAction>
          </div>

          {/* Header */}
          <div className="flex items-center gap-3 mb-1">
            <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
            <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
              Booking Details
            </span>
          </div>
          <div className="flex items-baseline gap-x-2 mb-4">
            <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
              {idParts[0] || 'Booking'}
            </h2>
            <span
              className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                          drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]"
            >
              {idParts.slice(1).join('-') || 'Details'}
            </span>
            <span className="ml-auto">
              <BookingStatusBadge status={booking.status} />
            </span>
          </div>

          {/* Body rows */}
          <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-4 my-5 text-sm space-y-1">
            {/* customerIdRef carries fresher customer fields when the row
                was selected from a populated customers fetch */}
            {[
              ['Customer Name', customerIdRef?.name || booking.customerId?.name || 'N/A'],
              ['Phone', customerIdRef?.phone || booking.customerId?.phone || booking.customerId?.contactNumber || 'N/A'],
              ['NIC', customerIdRef?.nic || booking.customerId?.nic || 'N/A'],
              ['Equipment', booking.equipmentId?.name || 'N/A'],
              ['Daily Rate', booking.equipmentId?.dailyRate ? `LKR ${booking.equipmentId.dailyRate.toLocaleString()}` : 'N/A'],
              ['Start Date', booking.startDate ? new Date(booking.startDate).toLocaleDateString() : 'N/A'],
              ['End Date', booking.endDate ? new Date(booking.endDate).toLocaleDateString() : 'N/A'],
            ].map(([label, value], i) => (
              <div key={i} className="flex justify-between py-2 border-b border-[#2a2a2a]/60 last:border-0">
                <span className="text-gray-400">{label}</span>
                <span className="text-white font-semibold text-right">{value}</span>
              </div>
            ))}

            {/* Total fee highlight */}
            <div className="flex justify-between pt-3 mt-2 border-t border-[#2a2a2a]">
              <span className="text-gray-300 font-bold">Total Fee</span>
              <span className="text-[#43B062] font-bold text-lg drop-shadow-[0_0_8px_rgba(67,176,98,0.4)]">
                LKR {(booking.totalFee || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Check-Out button — only for Approved bookings */}
          {booking.status === 'Approved' && (
            <ActionButton
              onClick={() => onCheckOut(booking)}
              disabled={checkingOutId === booking._id}
              iconSpinOnLoad={checkingOutId === booking._id}
              className="w-full !py-3 !text-sm mb-3"
            >
              {checkingOutId === booking._id ? (
                <>
                  <span
                    className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full inline-block"
                    style={{ animation: 'cdSpin 0.8s linear infinite' }}
                  />
                  Processing Check-Out...
                </>
              ) : (
                <>
                  <FiPackage size={15} /> Check-Out &amp; Activate
                </>
              )}
            </ActionButton>
          )}

          {/* Download Contract PDF */}
          <ActionButton
            onClick={() => onDownload(booking)}
            disabled={downloadingId === booking._id || booking.status === 'Rejected'}
            iconSpinOnLoad={downloadingId === booking._id}
            className={`w-full !py-3 !text-sm ${
              booking.status === 'Approved' ? '!bg-[#2a2a2a] !text-gray-300 hover:!text-white' : ''
            }`}
          >
            {downloadingId === booking._id ? (
              <>
                <span
                  className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full inline-block"
                  style={{ animation: 'cdSpin 0.8s linear infinite' }}
                />
                Generating PDF...
              </>
            ) : (
              <>
                <FiDownload size={15} /> Download Contract PDF
              </>
            )}
          </ActionButton>
        </div>
      </div>
    </PortalOverlay>
  );
}

/* =====================================================================
   ADD CUSTOMER MODAL — manual walk-in customer registration.
   Renders through the body-level portal (same stacking fix as above).
   Validates required fields client-side, POSTs to /api/customers, and
   surfaces backend/auth errors via toast notifications.
   ===================================================================== */
function AddCustomerModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', nic: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toastCtx = useContext(ToastContext);
  const showToast = (type, title, message) => {
    if (toastCtx && typeof toastCtx.showToast === 'function') {
      toastCtx.showToast(type, title, message);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!form.name.trim() || !form.phone.trim() || !form.nic.trim()) {
      setError('Name, Phone and NIC are required.');
      return;
    }
    setSaving(true);
    try {
      await axios.post(`${BASE_URL}/customers`, form, { headers: getAuthHeaders() });
      showToast('success', 'Customer Added!', `${form.name} has been added successfully.`);
      onSaved();
      onClose();
    } catch (err) {
      console.error('Error adding customer:', err);
      if (err.response?.status === 401) {
        showToast('error', 'Unauthorized', 'Please log in as Admin first.');
      } else {
        showToast('error', 'Failed', err.response?.data?.message || 'Could not add customer.');
      }
      setSaving(false);
    }
  };

  const inputCls =
    'w-full bg-[#131313] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-white ' +
    'placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 ' +
    'focus:ring-1 focus:ring-[#43B062]/30 transition';

  return (
    <PortalOverlay>
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md flex justify-center items-center p-4"
        style={{ animation: 'cdFadeIn 0.25s ease-out' }}
        onClick={() => !saving && onClose()}
      >
        <div
          className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-md border border-[#2a2a2a]
                      shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(67,176,98,0.2)]
                      max-h-[90vh] overflow-y-auto relative overflow-x-hidden cddir-scroll-y"
          style={{ animation: 'cdModalIn 0.3s cubic-bezier(0.22,1,0.36,1)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

          <div className="absolute top-4 right-4">
            <IconAction title="Close" tone="gray" onClick={() => !saving && onClose()}>
              <FiX size={16} />
            </IconAction>
          </div>

          <div className="flex items-center gap-3 mb-1 mt-2">
            <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
            <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
              Client Records
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 mb-1">
            <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
              Add New
            </h2>
            <span
              className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                          drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]"
            >
              Customer
            </span>
          </div>
          <p className="text-gray-500 text-xs mb-5">
            Register a <span className="text-white font-semibold">walk-in customer</span> manually.
          </p>

          {error && (
            <div
              className="bg-[#E5604C]/10 border border-[#E5604C]/30 text-[#E5604C] text-xs px-4 py-2.5 rounded-lg mb-4 flex items-center gap-2"
              style={{ animation: 'cdShake 0.4s ease-out' }}
            >
              <FiAlertTriangle size={13} className="shrink-0" /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-5 text-sm space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5 tracking-wide uppercase">
                  Full Name
                </label>
                <input name="name" value={form.name} onChange={handleChange} placeholder="e.g. Sahan Fernando" className={inputCls} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 mb-1.5 tracking-wide uppercase">
                    Phone
                  </label>
                  <input name="phone" value={form.phone} onChange={handleChange} placeholder="+94 71 234 5678" className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 mb-1.5 tracking-wide uppercase">
                    NIC
                  </label>
                  <input name="nic" value={form.nic} onChange={handleChange} placeholder="199412345678" className={inputCls} />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5 tracking-wide uppercase">
                  Email <span className="text-gray-600 normal-case tracking-normal">(Optional)</span>
                </label>
                <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="customer@example.com" className={inputCls} />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <ActionButton variant="ghost" onClick={() => !saving && onClose()} className="flex-1 !py-2.5">
                Cancel
              </ActionButton>
              <ActionButton
                type="submit"
                disabled={saving}
                iconSpinOnLoad={saving}
                className="flex-1 !py-2.5"
              >
                {saving ? (
                  <>
                    <span
                      className="w-3.5 h-3.5 border-2 border-black/30 border-t-black rounded-full inline-block"
                      style={{ animation: 'cdSpin 0.8s linear infinite' }}
                    />
                    Saving...
                  </>
                ) : (
                  <>
                    <FiUserCheck size={14} /> Save Customer
                  </>
                )}
              </ActionButton>
            </div>
          </form>
        </div>
      </div>
    </PortalOverlay>
  );
}

/* =====================================================================
   CUSTOMER HISTORY SECTION — full-width panel below the table.
   Shows the selected customer's identity plus their past rentals in an
   internally-scrolling list. Collapsing/expanding animations are driven
   by parent state. Clicking a rental opens the booking detail modal.
   ===================================================================== */
function CustomerHistorySection({
  customer, history, onClose, onDownload, onOpenBooking,
  downloading, bookingDownloadingId, collapsing, expanding,
}) {
  return (
    <div
      className={`${
        collapsing
          ? 'cddir-hist-collapsing'
          : expanding
          ? 'cddir-hist-expanding'
          : ''
      }
      bg-[#131313] border border-[#2a2a2a] rounded-xl mt-8
      shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] relative overflow-hidden`}
    >
      {/* Top green gradient strip */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#43B062]/50 to-transparent"></div>

      {/* Section header with customer identity */}
      <div
        className="p-6 pb-5 flex flex-col sm:flex-row sm:items-center gap-4"
        style={{ animation: 'cdRevealUp 0.5s cubic-bezier(0.22,1,0.36,1) backwards' }}
      >
        {/* Initials avatar */}
        <div
          className="w-14 h-14 rounded-full bg-gradient-to-br from-[#43B062]/25 to-[#43B062]/5 border border-[#43B062]/30 flex items-center justify-center shrink-0"
          style={{ animation: 'cdPopIn 0.4s ease-out 0.15s backwards' }}
        >
          <span className="text-[#43B062] font-bold text-lg">
            {customer.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-white font-bold text-lg truncate">{customer.name}</h3>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
            <p className="text-gray-400 text-xs flex items-center gap-1.5">
              <FiPhone size={10} className="text-[#43B062] shrink-0" />
              {customer.phone || '—'}
            </p>
            <p className="text-gray-500 text-xs">
              NIC: {customer.nic || '—'}
            </p>
            <p className="text-gray-500 text-xs">
              {customer.email || 'No email'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <ActionButton
            onClick={onDownload}
            disabled={downloading || history.length === 0}
            iconSpinOnLoad={downloading}
            className="!px-5 !py-2.5 !text-xs"
          >
            {downloading ? (
              <>
                <span
                  className="w-3.5 h-3.5 border-2 border-black/30 border-t-black rounded-full inline-block"
                  style={{ animation: 'cdSpin 0.8s linear infinite' }}
                />
                Preparing...
              </>
            ) : (
              <>
                <FiDownload size={13} /> Download Full History
              </>
            )}
          </ActionButton>
          {onClose && (
            <IconAction title="Close" tone="gray" onClick={onClose}>
              <FiX size={16} />
            </IconAction>
          )}
        </div>
      </div>

      {/* Past rentals list — the only part that scrolls internally */}
      <div className="px-6 pb-6">
        <p className="text-xs font-semibold text-gray-500 tracking-[0.15em] uppercase mb-4">
          Past Rentals <span className="text-gray-600 normal-case tracking-normal">(Click a rental to view booking details)</span>
        </p>

        {history.length > 0 ? (
          <div className="cddir-scroll-y max-h-[420px] pr-1 space-y-3">
            {history.map((booking, index) => (
              <div
                key={booking._id || index}
                onClick={() => onOpenBooking(booking)}
                className="bg-[#1E1E1E] border border-[#2a2a2a] rounded-xl p-4 flex items-center gap-4
                           cursor-pointer select-none group/rental
                           transition-[border-color,background-color,box-shadow] duration-300
                           hover:border-[#43B062]/40 hover:bg-[#222]
                           hover:shadow-[0_8px_20px_-10px_rgba(67,176,98,0.35)]"
                style={{ animation: `cdRevealUp 0.4s cubic-bezier(0.22,1,0.36,1) ${index * 0.07}s backwards` }}
              >
                <span className="text-gray-600 text-xs font-bold w-4 shrink-0">{index + 1}</span>

                <div className="w-10 h-10 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20 flex items-center justify-center shrink-0
                                transition-colors duration-300 group-hover/rental:bg-[#43B062]/20">
                  <FiMusic className="text-[#43B062]" size={15} />
                </div>

                {/* Booking ID + equipment */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-gray-500 font-serif text-sm">{(booking.bookingId || 'TP').split('-')[0]}</span>
                    <span className="font-['Dancing_Script'] text-[#43B062] text-lg leading-none">
                      {(booking.bookingId || 'TP-000').split('-').slice(1).join('-')}
                    </span>
                  </div>
                  <p className="text-white text-xs font-semibold mt-1 truncate">
                    {booking.equipmentId?.name || 'Unknown Equipment'}
                  </p>
                  <p className="text-gray-500 text-[11px] mt-0.5">
                    {new Date(booking.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} –{' '}
                    {new Date(booking.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>

                {/* Fee */}
                <div className="shrink-0 text-right hidden sm:block">
                  <p className="text-gray-500 text-[10px] uppercase tracking-wider">Fee</p>
                  <p className="text-[#43B062] font-bold text-sm drop-shadow-[0_0_6px_rgba(67,176,98,0.3)]">
                    LKR {(booking.totalFee || 0).toLocaleString()}
                  </p>
                </div>

                {/* Status */}
                <span className="shrink-0">
                  <BookingStatusBadge status={booking.status} />
                </span>

                {/* View chevron / download spinner */}
                <span
                  className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center
                             text-gray-600 group-hover/rental:text-[#43B062] group-hover/rental:bg-[#43B062]/10
                             transition-colors duration-300 rotate-90"
                  title="View Booking Details"
                >
                  {bookingDownloadingId === booking._id ? (
                    <span
                      className="w-3.5 h-3.5 border-2 border-[#43B062]/30 border-t-[#43B062] rounded-full inline-block"
                      style={{ animation: 'cdSpin 0.8s linear infinite' }}
                    />
                  ) : (
                    <FiChevronDown size={15} />
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : (
          /* Empty state */
          <div
            className="flex flex-col items-center justify-center py-12 text-gray-600"
            style={{ animation: 'cdFadeIn 0.4s ease-out' }}
          >
            <div
              className="w-14 h-14 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center mb-3"
              style={{ animation: 'cdPopIn 0.4s ease-out' }}
            >
              <FiMusic size={20} className="opacity-50" />
            </div>
            <p className="text-sm text-gray-500">No rentals yet</p>
            <p className="text-xs text-gray-600 mt-1">This customer hasn't booked any gear.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   MAIN COMPONENT — Screen #16: Customer Directory
   Fetches customers and bookings in parallel, derives per-customer
   status/stats from booking history, and provides search + status
   filtering, history download, and booking-level actions.
   ===================================================================== */
const CustomerDirectory = () => {
  const [customers, setCustomers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [downloading, setDownloading] = useState(false);

  /* History-section collapse/expand animation flags */
  const [histCollapsing, setHistCollapsing] = useState(false);
  const [histExpanding, setHistExpanding] = useState(false);

  /* Booking detail modal + async action states */
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [bookingDownloadingId, setBookingDownloadingId] = useState(null);
  const [checkingOutId, setCheckingOutId] = useState(null);

  const filterRef = useRef(null);

  const toastCtx = useContext(ToastContext);
  const showToast = (type, title, message) => {
    if (toastCtx && typeof toastCtx.showToast === 'function') {
      toastCtx.showToast(type, title, message);
    }
  };

  /* Selecting a customer expands the history section below the table.
     Switching between customers replays the expand animation. */
  const handleSelectCustomer = (cust) => {
    if (selectedCustomer?._id === cust._id) return;

    if (selectedCustomer) {
      setSelectedCustomer(cust);
      setHistExpanding(true);
      setTimeout(() => setHistExpanding(false), 500);
    } else {
      setHistExpanding(true);
      setSelectedCustomer(cust);
      setTimeout(() => setHistExpanding(false), 520);
    }
  };

  /* Close runs the collapse animation first, then clears state */
  const handleClosePanel = () => {
    setHistCollapsing(true);
    setTimeout(() => {
      setSelectedCustomer(null);
      setSelectedBooking(null);
      setHistCollapsing(false);
    }, 380);
  };

  /* Fetches customers and bookings together via Promise.allSettled so a
     failure on one endpoint still renders the other. If /customers is
     unavailable, customers are derived from populated booking data as a
     fallback so the directory (with history) still works. */
  const fetchData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setLoading(!isRefresh);
    try {
      const [custRes, bookRes] = await Promise.allSettled([
        axios.get(`${BASE_URL}/customers`, { headers: getAuthHeaders() }),
        axios.get(`${BASE_URL}/bookings`, { headers: getAuthHeaders() }),
      ]);

      const bookingList =
        bookRes.status === 'fulfilled'
          ? bookRes.value.data?.data || bookRes.value.data || []
          : [];
      setBookings(Array.isArray(bookingList) ? bookingList : []);

      if (custRes.status === 'fulfilled') {
        const list = custRes.value.data?.data || custRes.value.data || [];
        setCustomers(Array.isArray(list) ? list : deriveCustomersFromBookings(bookingList));
      } else {
        setCustomers(deriveCustomersFromBookings(bookingList));
      }

      setFetchError('');
      if (isRefresh) showToast('success', 'Refreshed', 'Customer data updated.');
    } catch (error) {
      console.error('Error fetching customers:', error);
      setCustomers([]);
      if (error.response?.status === 401) {
        setFetchError('Session expired or not logged in as Admin. Please log in again.');
        showToast('error', 'Unauthorized', 'Please log in as Admin to view customers.');
      } else {
        setFetchError('Could not load customers. Is the backend server running?');
        if (isRefresh) showToast('error', 'Fetch Failed', 'Could not load customer data.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* Fallback: build a customer list from the customerId fields embedded
     in bookings when the dedicated customers endpoint is unavailable. */
  const deriveCustomersFromBookings = (bookingList) => {
    const map = new Map();
    bookingList.forEach((b) => {
      const c = b.customerId;
      if (!c) return;
      const id = c._id || c;
      if (!map.has(id)) {
        map.set(id, {
          _id: id,
          name: c.name || 'Unknown',
          email: c.email || '',
          phone: c.phone || c.contactNumber || '',
          nic: c.nic || '',
        });
      }
    });
    return Array.from(map.values());
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* ESC closes the topmost open modal; attached to document so it works
     with the body-level portal modals */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (selectedBooking) setSelectedBooking(null);
        else if (showAddModal) setShowAddModal(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedBooking, showAddModal]);

  /* Close the filter dropdown on any outside click */
  useEffect(() => {
    const handler = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setShowFilterMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ===== CUSTOMER STATS =====

  /* Groups bookings per customer and derives directory stats: rental
     count plus a status of Overdue (an Active rental past its end
     date), Active (has Active or Approved bookings), or Inactive. */
  const customerStats = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      const c = b.customerId;
      const id = c?._id?.toString() || c?.toString();
      if (!id) return;
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(b);
    });

    const today = new Date();
    const result = new Map();
    customers.forEach((cust) => {
      const custBookings = map.get(cust._id?.toString()) || [];
      const history = [...custBookings].sort(
        (a, b) => new Date(b.startDate) - new Date(a.startDate)
      );
      const hasOverdue = history.some(
        (b) => b.status === 'Active' && new Date(b.endDate) < today
      );
      const hasActive = history.some((b) => b.status === 'Active' || b.status === 'Approved');
      const status = hasOverdue ? 'Overdue' : hasActive ? 'Active' : 'Inactive';
      result.set(cust._id?.toString(), { history, totalRentals: history.length, status });
    });
    return result;
  }, [customers, bookings]);

  /* Applies the search term across name/email/nic/phone and the status
     filter against the derived stats */
  const filteredCustomers = useMemo(() => {
    return customers.filter((cust) => {
      const term = searchTerm.toLowerCase();
      const matchesSearch =
        !term ||
        cust.name?.toLowerCase().includes(term) ||
        cust.email?.toLowerCase().includes(term) ||
        cust.nic?.includes(term) ||
        cust.phone?.includes(term);
      const stats = customerStats.get(cust._id?.toString());
      const matchesFilter = statusFilter === 'All' || stats?.status === statusFilter;
      return matchesSearch && matchesFilter;
    });
  }, [customers, searchTerm, statusFilter, customerStats]);

  // ===== BOOKING MODAL ACTIONS =====

  /* Opens the detail modal for a booking */
  const handleOpenBooking = (booking) => {
    setSelectedBooking(booking);
  };

  /* Downloads the contract PDF for one booking as a blob and triggers
     a browser save. */
  const handleDownloadBookingPDF = async (booking) => {
    try {
      setBookingDownloadingId(booking._id);
      const response = await axios.get(`${BASE_URL}/bookings/${booking._id}/contract`, {
        responseType: 'blob',
        headers: getAuthHeaders(),
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Contract-${booking.bookingId || booking._id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast('success', 'Contract Ready', `Contract PDF for ${booking.bookingId} downloaded successfully.`);
    } catch (err) {
      console.error('Error downloading contract:', err);
      showToast('error', 'Download Failed', 'Could not generate the contract PDF.');
    } finally {
      setBookingDownloadingId(null);
    }
  };

  /* Check-Out: moves an Approved booking to Active, meaning the
     equipment has been handed over. Updates both the bookings list and
     the open modal optimistically, then confirms via toast. */
  const handleCheckOutBooking = async (booking) => {
    try {
      setCheckingOutId(booking._id);
      await axios.put(
        `${BASE_URL}/bookings/${booking._id}/status`,
        { status: 'Active' },
        { headers: getAuthHeaders() }
      );

      setBookings((prev) =>
        prev.map((b) => (b._id === booking._id ? { ...b, status: 'Active' } : b))
      );

      setSelectedBooking((prev) =>
        prev && prev._id === booking._id ? { ...prev, status: 'Active' } : prev
      );

      showToast(
        'success',
        'Checked Out!',
        `${booking.bookingId} is now ACTIVE. The equipment has been handed over and marked as Rented.`
      );
    } catch (err) {
      console.error('Error checking out booking:', err);
      showToast(
        'error',
        'Check-Out Failed',
        err.response?.data?.message || 'Could not check out this booking.'
      );
    } finally {
      setCheckingOutId(null);
    }
  };

  /* Builds a CSV of the selected customer's rental history client-side
     and triggers a download (no backend round-trip needed). */
  const handleDownloadHistory = async () => {
    if (!selectedCustomer) return;
    setDownloading(true);
    try {
      const stats = customerStats.get(selectedCustomer._id?.toString());
      const rows = [
        ['Booking ID', 'Equipment', 'Start Date', 'End Date', 'Status', 'Total Fee (LKR)'],
        ...stats.history.map((b) => [
          b.bookingId || b._id,
          b.equipmentId?.name || '—',
          new Date(b.startDate).toISOString().split('T')[0],
          new Date(b.endDate).toISOString().split('T')[0],
          b.status,
          b.totalFee || 0,
        ]),
      ];
      // Quote every cell and escape embedded quotes for CSV safety
      const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${selectedCustomer.name.replace(/\s+/g, '_')}_Rental_History.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Download Ready', `${selectedCustomer.name}'s history downloaded.`);
    } catch {
      showToast('error', 'Download Failed', 'Could not generate the history file.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-500">
        <span
          className="w-10 h-10 border-2 border-[#2a2a2a] border-t-[#43B062] rounded-full mb-4"
          style={{ animation: 'cdSpin 0.8s linear infinite' }}
        ></span>
        <p className="text-sm tracking-wide">Loading Customers...</p>
      </div>
    );
  }

  const filterOptions = ['All', 'Active', 'Overdue', 'Inactive'];
  const selectedStats = selectedCustomer
    ? customerStats.get(selectedCustomer._id?.toString()) || { history: [], totalRentals: 0, status: 'Inactive' }
    : null;

  return (
    <div className="text-white max-w-7xl mx-auto" style={{ animation: 'cdFadeIn 0.4s ease-out' }}>
      <DirectoryStyles />

      {/* ===== PAGE HEADER ===== */}
      <div className="mb-8" style={{ animation: 'cdSlideUp 0.5s ease-out' }}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">Client Records</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">Customer</h1>
              <span
                className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                           drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]"
              >
                Directory
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-2">View registered customers and their rental history.</p>
          </div>

          <ActionButton variant="ghost" iconSpinOnLoad={refreshing} onClick={() => fetchData(true)} disabled={refreshing}>
            <FiRefreshCw size={14} /> {refreshing ? 'Refreshing...' : 'Refresh'}
          </ActionButton>
        </div>
      </div>

      {/* ===== ERROR BANNER ===== */}
      {fetchError && (
        <div
          className="bg-[#131313] border border-[#E5604C]/40 text-[#E5604C] text-xs px-4 py-3 rounded-lg mb-6 flex items-start gap-2"
          style={{ animation: 'cdSlideUp 0.4s ease-out' }}
        >
          <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      <div>
        {/* ===== TOOLBAR (search, filter, add customer) ===== */}
        <div
          className="flex flex-col sm:flex-row gap-3 mb-5"
          style={{ animation: 'cdRevealUp 0.5s cubic-bezier(0.22,1,0.36,1) 0.1s backwards' }}
        >
          {/* Search */}
          <div className="relative flex-1">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={15} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Name, Email, or NIC..."
              className="w-full bg-[#1E1E1E] border border-[#2a2a2a] rounded-xl pl-11 pr-4 py-2.5 text-sm
                         text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]
                         transition-colors duration-300 cursor-text"
            />
          </div>

          {/* Status filter dropdown (closes on outside click via filterRef) */}
          <div className="relative" ref={filterRef}>
            <button
              onClick={() => setShowFilterMenu(!showFilterMenu)}
              className="w-full sm:w-auto bg-[#1E1E1E] border border-[#2a2a2a] rounded-xl px-5 py-2.5
                         text-sm text-gray-300 flex items-center justify-center gap-2 cursor-pointer
                         hover:border-[#43B062]/40 hover:text-white transition-[border-color,color] duration-300"
            >
              <FiFilter size={14} className="text-[#43B062]" />
              {statusFilter === 'All' ? 'Filter' : statusFilter}
              <FiFilter size={10} className={`opacity-50 transition-transform duration-300 ${showFilterMenu ? 'rotate-90' : ''}`} />
            </button>
            {showFilterMenu && (
              <div
                className="absolute right-0 mt-2 w-40 bg-[#1E1E1E] border border-[#2a2a2a] rounded-xl overflow-hidden z-20
                           shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]"
                style={{ animation: 'cdModalIn 0.2s ease-out' }}
              >
                {filterOptions.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => {
                      setStatusFilter(opt);
                      setShowFilterMenu(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-xs cursor-pointer transition-colors duration-200 ${
                      statusFilter === opt
                        ? 'text-[#43B062] bg-[#43B062]/10 font-bold'
                        : 'text-gray-400 hover:bg-[#2a2a2a] hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <ActionButton onClick={() => setShowAddModal(true)}>
            <FiUserPlus size={14} /> Add Customer
          </ActionButton>
        </div>

        {/* ===== CUSTOMERS TABLE (full width) ===== */}
        <div
          className="bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden
                     transition-[border-color] duration-300 hover:border-[#43B062]/20"
          style={{ animation: 'cdRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.2s backwards' }}
        >
          {filteredCustomers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#2a2a2a]">
                    {['Customer Name', 'Contact Info', 'NIC', 'Rentals', 'Status', 'Actions'].map((h) => (
                      <th key={h} className="px-5 py-4 text-[11px] font-bold text-gray-500 tracking-[0.12em] uppercase whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((cust, index) => {
                    const stats = customerStats.get(cust._id?.toString()) || { history: [], totalRentals: 0, status: 'Inactive' };
                    const isSelected = selectedCustomer?._id === cust._id;
                    return (
                      <tr
                        key={cust._id}
                        onClick={() => handleSelectCustomer(cust)}
                        className={`border-b border-[#1e1e1e] last:border-0 cursor-pointer
                                   transition-[background-color,border-color] duration-300
                                   ${isSelected ? 'bg-[#43B062]/[0.06] border-l-2 border-l-[#43B062]' : 'hover:bg-[#1a1a1a]'}`}
                        style={{ animation: `cdSlideUp 0.4s ease-out ${0.25 + index * 0.05}s backwards` }}
                      >
                        {/* Name with initials avatar */}
                        <td className="px-5 py-4 text-sm font-semibold text-white whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#43B062]/25 to-[#43B062]/5 border border-[#43B062]/30 flex items-center justify-center shrink-0">
                              <span className="text-[#43B062] font-bold text-[11px]">
                                {cust.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                              </span>
                            </div>
                            {cust.name}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-400 whitespace-nowrap">
                          <p>{cust.email || '—'}</p>
                          <p className="text-gray-500 mt-0.5">{cust.phone || '—'}</p>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-400 whitespace-nowrap">{cust.nic || '—'}</td>
                        <td className="px-5 py-4 text-sm font-bold text-white">{stats.totalRentals}</td>
                        <td className="px-5 py-4"><StatusBadge status={stats.status} /></td>
                        {/* Actions cell: stopPropagation so the row's
                            select handler isn't triggered twice */}
                        <td className="px-5 py-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleSelectCustomer(cust)}
                            className="inline-flex items-center gap-1.5 bg-[#2a2a2a] text-gray-300
                                       rounded-xl px-4 py-1.5 text-xs font-bold cursor-pointer select-none
                                       transition-all duration-300 ease-out will-change-transform
                                       hover:text-white hover:bg-[#333]
                                       hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-8px_rgba(67,176,98,0.35)]
                                       active:scale-[0.95] active:duration-75"
                            title="View Rental History"
                          >
                            <FiEye size={12} />
                            View History
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Empty state */
            <div
              className="p-16 text-center flex flex-col items-center"
              style={{ animation: 'cdFadeIn 0.4s ease-out' }}
            >
              <div
                className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] flex items-center justify-center"
                style={{ animation: 'cdPopIn 0.4s ease-out' }}
              >
                <FiUsers className="text-gray-600" size={28} />
              </div>
              <p className="text-gray-300 font-bold text-lg">
                {searchTerm || statusFilter !== 'All' ? 'No matching customers found' : 'No customers yet'}
              </p>
              <p className="text-gray-600 text-sm mt-1 mb-5">
                {searchTerm || statusFilter !== 'All'
                  ? 'Try adjusting your search or clearing the filter.'
                  : 'New customers will appear here automatically.'}
              </p>
              {(searchTerm || statusFilter !== 'All') && (
                <ActionButton
                  variant="ghost"
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('All');
                  }}
                  className="!px-5 !py-2.5 !text-xs"
                >
                  <FiX size={13} /> Clear Filters
                </ActionButton>
              )}
            </div>
          )}
        </div>

        {/* Total count strip */}
        <p className="text-gray-600 text-xs mt-3 text-center" style={{ animation: 'cdFadeIn 0.5s ease-out 0.3s backwards' }}>
          Showing <span className="text-gray-300 font-semibold">{filteredCustomers.length}</span> of{' '}
          <span className="text-gray-300 font-semibold">{customers.length}</span> customers
        </p>

        {/* ===== CUSTOMER HISTORY SECTION (below the table) ===== */}
        {selectedCustomer && selectedStats && (
          <CustomerHistorySection
            customer={selectedCustomer}
            history={selectedStats.history}
            onClose={handleClosePanel}
            onDownload={handleDownloadHistory}
            onOpenBooking={handleOpenBooking}
            downloading={downloading}
            bookingDownloadingId={bookingDownloadingId}
            collapsing={histCollapsing}
            expanding={histExpanding}
          />
        )}
      </div>

      {/* ===== BOOKING DETAIL MODAL (portal-based, always above sidebar) ===== */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          customerIdRef={selectedCustomer}
          onClose={() => setSelectedBooking(null)}
          onDownload={handleDownloadBookingPDF}
          onCheckOut={handleCheckOutBooking}
          downloadingId={bookingDownloadingId}
          checkingOutId={checkingOutId}
        />
      )}

      {/* ===== ADD CUSTOMER MODAL (portal-based) ===== */}
      {showAddModal && (
        <AddCustomerModal
          onClose={() => setShowAddModal(false)}
          onSaved={() => fetchData()}
        />
      )}
    </div>
  );
};

export default CustomerDirectory;