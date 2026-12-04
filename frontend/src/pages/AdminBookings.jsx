/* =====================================================================
   ALL BOOKINGS MANAGEMENT PAGE (Screen #14)
   File: frontend/src/pages/AdminBookings.jsx
   ✅ API: GET /api/bookings (Test Report TC-09 verified endpoint)
   ✅ STYLE: AdminInventory page premium chemistry matched:
     • Cursive Serif headers (font-serif + Dancing Script accent)
     • ActionButton / BigActionButton / IconAction (same motion set)
     • Premium modals (pop-in + drop shadows + gradient strips)
     • Toast notifications (ToastContext)
   ✅ SCROLL-SWING FIX: no transform animations on table rows —
     entrance animations only on sections.
   ✅ STATUS TAB FIX: entrance pop-in + hover lift/scale animations
     removed (only hover lift animation kept, click ripple +
     active press effect still present).
   ✅ REFRESH SPIN FIX: FiRefreshCw icon spins only with onClick —
     stops after fetch completes.
   🆕 CHECK-OUT FIX (UC-06): Approved booking → "Check-Out & Activate"
     button → Active + Equipment "Rented". Customer can then
     check-in later (fixes "Only Active rentals" error).
   🆕 MODAL LAYERING FIX (this edit):
     • Modal now renders via ReactDOM.createPortal(<body>)
     • Moved to z-[9999] → always above Admin Layout sidebar
     • Backdrop uses backdrop-blur-md → sidebar + page content
       behind popup get a real frosted-glass blur
     • Popup stays always in front (agal penena widihata)
   ===================================================================== */

import React, { useState, useEffect, useMemo, useCallback, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import {
  FiSearch, FiEye, FiFileText, FiCalendar, FiChevronLeft, FiChevronRight,
  FiX, FiDownload, FiRefreshCw, FiFilter, FiInbox, FiClock, FiDollarSign,
  FiPackage,
} from 'react-icons/fi';
import ToastContext from '../context/ToastContext';

const BASE_URL = 'http://localhost:5000/api';

/* =====================================================================
   LOCAL KEYFRAMES — bk- prefix (avoids keyframe clash with other pages)
   ===================================================================== */
function AdminBookingsStyles() {
  return (
    <style>{`
      @keyframes bkFadeIn { from { opacity: 0 } to { opacity: 1 } }
      @keyframes bkSlideUp {
        from { opacity: 0; transform: translateY(20px) }
        to { opacity: 1; transform: translateY(0) }
      }
      @keyframes bkRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98) }
        to { opacity: 1; transform: translateY(0) scale(1) }
      }
      @keyframes bkPopIn {
        0% { opacity: 0; transform: scale(0.85) }
        60% { transform: scale(1.03) }
        100% { opacity: 1; transform: scale(1) }
      }
      @keyframes bkRipple {
        from { transform: scale(0); opacity: 0.4 }
        to { transform: scale(1); opacity: 0 }
      }
      @keyframes bkSpin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
      @keyframes bkBlink {
        0%, 100% { opacity: 1 }
        50% { opacity: 0.35 }
      }
    `}</style>
  );
}

/* =====================================================================
   ACTION BUTTON — same animation set as AdminInventory
   ===================================================================== */
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', className = '', ...props
}) {
  const [ripples, setRipples] = useState([]);

  const variants = {
    primary:
      'bg-[#43B062] text-black shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#2a2a2a] text-gray-300 hover:bg-[#333] hover:text-white',
  };

  const motion =
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] ' +
    'active:scale-[0.96] active:translate-y-0 active:duration-75 ' +
    'disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:will-change-auto';

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-bold rounded-xl px-5 py-2 text-xs cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now() + Math.random(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((i) => i.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${motion} ${variants[variant]} ${className}`}
      {...props}
    >
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y, animation: 'bkRipple 0.6s ease-out forwards' }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* =====================================================================
   STATUS TAB BUTTON — FIXED (animations removed, ripple + press only)
   ===================================================================== */
function StatusTab({ label, count, active, onClick }) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now() + Math.random(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((i) => i.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  return (
    <button
      onClick={handleClick}
      className={`relative overflow-hidden inline-flex items-center gap-2
                  rounded-full px-4 py-2 text-xs font-bold cursor-pointer select-none
                  transition-[background-color,color,border-color,box-shadow] duration-300 ease-out
                  active:scale-[0.95] active:duration-75
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]
                  ${
                    active
                      ? 'bg-[#43B062] text-black shadow-[0_6px_18px_-6px_rgba(67,176,98,0.6)]'
                      : 'bg-[#1e1e1e] text-gray-400 border border-[#2a2a2a] hover:text-white hover:border-[#43B062]/40'
                  }`}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y, animation: 'bkRipple 0.6s ease-out forwards' }}
        />
      ))}
      <span className="relative z-10">
        {label}
        <span className={`ml-1.5 ${active ? 'text-black/70' : 'text-gray-600'}`}>
          {count ?? 0}
        </span>
      </span>
    </button>
  );
}

/* =====================================================================
   ICON ACTION (table + headers)
   ===================================================================== */
function IconAction({ children, onClick, tone = 'green', title, disabled = false, className = '' }) {
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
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

/* =====================================================================
   STATUS BADGE
   ===================================================================== */
const STATUS_META = {
  Pending:   { dot: 'bg-amber-400', text: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/30',  glow: 'shadow-[0_0_10px_-2px_rgba(251,191,36,0.35)]' },
  Approved:  { dot: 'bg-[#43B062]', text: 'text-[#43B062]', bg: 'bg-[#43B062]/10 border-[#43B062]/30',  glow: 'shadow-[0_0_10px_-2px_rgba(67,176,98,0.45)]' },
  Active:    { dot: 'bg-sky-400',   text: 'text-sky-400',   bg: 'bg-sky-400/10 border-sky-400/30',      glow: 'shadow-[0_0_10px_-2px_rgba(56,189,248,0.4)]' },
  Completed: { dot: 'bg-gray-400',  text: 'text-gray-300',  bg: 'bg-gray-400/10 border-gray-400/25',    glow: '' },
  Rejected:  { dot: 'bg-[#E5604C]', text: 'text-[#E5604C]', bg: 'bg-[#E5604C]/10 border-[#E5604C]/30',  glow: 'shadow-[0_0_10px_-2px_rgba(229,96,76,0.4)]' },
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.Completed;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${meta.bg} ${meta.text} ${meta.glow}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}
        style={{ animation: 'bkBlink 2s ease-in-out infinite' }}
      />
      {status || 'Pending'}
    </span>
  );
}

/* =====================================================================
   🆕 BOOKING DETAILS MODAL — PORTAL VERSION (Separate Component)
   Rendered via createPortal(document.body) → escapes the Admin
   Layout's stacking context entirely → always ABOVE sidebar.
   Backdrop: bg-black/80 + backdrop-blur-md → sidebar behind popup
   also gets the frosted-glass blur.
   ===================================================================== */
function BookingDetailsModal({
  selectedBooking, setSelectedBooking, handleDownloadPDF, handleCheckOut,
  downloadingId, checkingOutId,
}) {
  /* Modal eka open weddi page scroll eka lock karanawa */
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = original; };
  }, []);

  /* ESC key → close */
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setSelectedBooking(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSelectedBooking]);

  if (!selectedBooking) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md
                 flex justify-center items-center p-4"
      style={{ animation: 'bkFadeIn 0.2s ease-out' }}
      onClick={() => setSelectedBooking(null)}
    >
      <div
        className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-lg border border-[#2a2a2a]
                    shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(67,176,98,0.2)]
                    max-h-[90vh] overflow-y-auto relative overflow-x-hidden"
        style={{ animation: 'bkPopIn 0.25s ease-out' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top green gradient strip */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

        <button
          onClick={() => setSelectedBooking(null)}
          className="absolute top-4 right-4 text-gray-500 hover:text-white cursor-pointer transition-colors duration-300"
        >
          <FiX size={18} />
        </button>

        {/* Header — Inventory style cursive pairing */}
        <div className="flex items-center gap-3 mb-1">
          <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
          <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
            Booking Details
          </span>
        </div>
        <div className="flex items-baseline gap-x-2 mb-4">
          <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
            {selectedBooking.bookingId?.split('-')[0] || 'Booking'}
          </h2>
          <span className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                          drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]">
            {selectedBooking.bookingId?.split('-').slice(1).join('-') || 'Details'}
          </span>
          <span className="ml-auto">
            <StatusBadge status={selectedBooking.status} />
          </span>
        </div>

        {/* Modal Body rows */}
        <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-4 my-5 text-sm space-y-1">
          {[
            ['Customer Name', selectedBooking.customerId?.name || 'N/A'],
            ['Phone', selectedBooking.customerId?.phone || 'N/A'],
            ['NIC', selectedBooking.customerId?.nic || 'N/A'],
            ['Equipment', selectedBooking.equipmentId?.name || 'N/A'],
            ['Daily Rate', `LKR ${selectedBooking.equipmentId?.dailyRate?.toLocaleString() || 'N/A'}`],
            ['Start Date', new Date(selectedBooking.startDate).toLocaleDateString()],
            ['End Date', new Date(selectedBooking.endDate).toLocaleDateString()],
          ].map(([label, value], i) => (
            <div
              key={i}
              className="flex justify-between py-2 border-b border-[#2a2a2a]/60 last:border-0"
            >
              <span className="text-gray-400">{label}</span>
              <span className="text-white font-semibold text-right">{value}</span>
            </div>
          ))}

          {/* Total fee highlight */}
          <div className="flex justify-between pt-3 mt-2 border-t border-[#2a2a2a]">
            <span className="text-gray-300 font-bold">Total Fee</span>
            <span className="text-[#43B062] font-bold text-lg drop-shadow-[0_0_8px_rgba(67,176,98,0.4)]">
              LKR {selectedBooking.totalFee?.toLocaleString()}
            </span>
          </div>
        </div>

        {/* 🆕 CHECK-OUT button — only visible for Approved bookings */}
        {selectedBooking.status === 'Approved' && (
          <ActionButton
            onClick={() => handleCheckOut(selectedBooking)}
            disabled={checkingOutId === selectedBooking._id}
            className="w-full !py-3 !text-sm mb-3"
          >
            {checkingOutId === selectedBooking._id ? (
              <>
                <span
                  className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full inline-block"
                  style={{ animation: 'bkSpin 0.8s linear infinite' }}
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

        {/* Footer action */}
        <ActionButton
          onClick={() => handleDownloadPDF(selectedBooking)}
          disabled={downloadingId === selectedBooking._id}
          className={`w-full !py-3 !text-sm ${selectedBooking.status === 'Approved' ? '!bg-[#2a2a2a] !text-gray-300 hover:!text-white' : ''}`}
        >
          {downloadingId === selectedBooking._id ? (
            <>
              <span
                className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full inline-block"
                style={{ animation: 'bkSpin 0.8s linear infinite' }}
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
    </div>,
    document.body
  );
}

/* =====================================================================
   MAIN ADMIN BOOKINGS COMPONENT
   ===================================================================== */
const AdminBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [spinRefresh, setSpinRefresh] = useState(false);
  const spinTimeoutRef = useRef(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  // Detail modal + PDF
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  // 🆕 CHECK-OUT state
  const [checkingOutId, setCheckingOutId] = useState(null);

  const { showToast } = useContext(ToastContext);

  /* ------------------------- Fetch ------------------------- */
  const fetchBookings = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/bookings`);
      setBookings(res.data);
      setError('');
    } catch (err) {
      console.error('Error fetching bookings:', err);
      setError('Failed to load bookings. Please refresh.');
      showToast('error', 'Load Failed', 'Could not load bookings from the server.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchBookings();
    return () => {
      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    };
  }, [fetchBookings]);

  /* ------------------------- Refresh Handler ------------------------- */
  const handleRefreshClick = async () => {
    if (spinRefresh) return;
    setSpinRefresh(true);
    const minSpin = new Promise((resolve) => {
      spinTimeoutRef.current = setTimeout(resolve, 600);
    });
    try {
      await Promise.all([fetchBookings(true), minSpin]);
    } finally {
      setSpinRefresh(false);
    }
  };

  /* ------------------------- Filtering ------------------------- */
  const filtered = useMemo(() => {
    let list = [...bookings];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.bookingId?.toLowerCase().includes(q) ||
          b.customerId?.name?.toLowerCase().includes(q) ||
          b.customerId?.phone?.toLowerCase().includes(q) ||
          b.equipmentId?.name?.toLowerCase().includes(q)
      );
    }

    if (statusFilter !== 'All') {
      list = list.filter((b) => b.status === statusFilter);
    }

    if (dateFrom) {
      list = list.filter((b) => new Date(b.startDate) >= new Date(dateFrom));
    }
    if (dateTo) {
      list = list.filter((b) => new Date(b.endDate) <= new Date(dateTo));
    }

    list.sort(
      (a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate)
    );
    return list;
  }, [bookings, search, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => setPage(1), [search, statusFilter, dateFrom, dateTo]);

  /* ------------------------- Actions ------------------------- */
  const handleDownloadPDF = async (booking) => {
    try {
      setDownloadingId(booking._id);
      const response = await axios.get(`${BASE_URL}/bookings/${booking._id}/contract`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Contract-${booking.bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast('success', 'Contract Ready', `Contract PDF for ${booking.bookingId} downloaded successfully.`);
    } catch (err) {
      console.error('Error downloading contract:', err);
      showToast('error', 'Download Failed', 'Could not generate the contract PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  /* ================================================================
     🆕 CHECK-OUT HANDLER — Approved → Active + Equipment → Rented
     Must be clicked before handing over the gear when the customer
     arrives at the shop. After that, settlement can be done via the
     Quick Check-In page (fixes the "Only Active rentals" error).
     ================================================================ */
  const handleCheckOut = async (booking) => {
    try {
      setCheckingOutId(booking._id);
      const res = await axios.put(`${BASE_URL}/bookings/${booking._id}/status`, {
        status: 'Active',
      });

      // Update the object inside the modal (so the status changes live)
      setSelectedBooking((prev) =>
        prev && prev._id === booking._id ? { ...prev, status: 'Active' } : prev
      );

      // Update the local list (no refresh banner needed)
      setBookings((prev) =>
        prev.map((b) => (b._id === booking._id ? { ...b, status: 'Active' } : b))
      );

      showToast(
        'success',
        'Checked Out!',
        `${booking.bookingId} is now ACTIVE. The equipment has been handed over and marked as Rented.`
      );
      console.log('Checked out:', res.data);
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

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const filtersActive = search.trim() || statusFilter !== 'All' || dateFrom || dateTo;

  const statusTabs = ['All', 'Pending', 'Approved', 'Active', 'Completed', 'Rejected'];

  const statusCounts = useMemo(() => {
    const counts = { All: bookings.length };
    ['Pending', 'Approved', 'Active', 'Completed', 'Rejected'].forEach((s) => {
      counts[s] = bookings.filter((b) => b.status === s).length;
    });
    return counts;
  }, [bookings]);

  const totalRevenue = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'Approved' || b.status === 'Active' || b.status === 'Completed')
        .reduce((sum, b) => sum + (b.totalFee || 0), 0),
    [bookings]
  );

  const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <div className="text-white" style={{ animation: 'bkFadeIn 0.4s ease-out' }}>
      <AdminBookingsStyles />

      {/* ============ Cursive Welcome Header (Inventory style) ============ */}
      <div className="mb-10" style={{ animation: 'bkSlideUp 0.5s ease-out' }}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">
                Booking Management
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">
                All
              </h1>
              <span className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                              drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]">
                Bookings
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-2">
              Manage and track every rental transaction in one place.
            </p>
          </div>

          {/* Header stats mini-cards */}
          <div className="flex gap-3">
            <div
              className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl px-4 py-3 flex items-center gap-3"
              style={{ animation: `bkSlideUp 0.5s ease-out ${0.1}s backwards` }}
            >
              <div className="w-9 h-9 rounded-lg bg-[#43B062]/10 flex items-center justify-center text-[#43B062]">
                <FiInbox size={16} />
              </div>
              <div>
                <p className="text-lg font-bold text-white leading-none">{bookings.length}</p>
                <p className="text-gray-500 text-[10px] uppercase tracking-wider mt-0.5">Bookings</p>
              </div>
            </div>
            <div
              className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl px-4 py-3 flex items-center gap-3"
              style={{ animation: `bkSlideUp 0.5s ease-out ${0.18}s backwards` }}
            >
              <div className="w-9 h-9 rounded-lg bg-[#43B062]/10 flex items-center justify-center text-[#43B062]">
                <FiDollarSign size={16} />
              </div>
              <div>
                <p className="text-lg font-bold text-white leading-none">
                  LKR {totalRevenue.toLocaleString()}
                </p>
                <p className="text-gray-500 text-[10px] uppercase tracking-wider mt-0.5">Revenue</p>
              </div>
            </div>
            <div
              className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl px-4 py-3 flex items-center gap-3"
              style={{ animation: `bkSlideUp 0.5s ease-out ${0.26}s backwards` }}
            >
              <div className="w-9 h-9 rounded-lg bg-amber-400/10 flex items-center justify-center text-amber-400">
                <FiClock size={16} />
              </div>
              <div>
                <p className="text-lg font-bold text-white leading-none">{statusCounts.Pending ?? 0}</p>
                <p className="text-gray-500 text-[10px] uppercase tracking-wider mt-0.5">Pending</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============ Toolbar: Search + Refresh ============ */}
      <div
        className="flex flex-wrap items-center gap-3 mb-5"
        style={{ animation: 'bkSlideUp 0.5s ease-out 0.12s backwards' }}
      >
        <div className="relative flex-1 min-w-[240px] max-w-md group/search">
          <FiSearch
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within/search:text-[#43B062] transition-colors"
            size={16}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Booking ID, Customer Name, or Phone..."
            className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg pl-11 pr-10 py-3 text-sm
                       text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60
                       focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors cursor-pointer"
              title="Clear search"
            >
              <FiX size={15} />
            </button>
          )}
        </div>

        <ActionButton
          variant={showFilters || filtersActive ? 'primary' : 'ghost'}
          onClick={() => setShowFilters((v) => !v)}
          className="!px-5 !py-2.5 !text-sm"
        >
          <FiFilter size={14} /> Filters
          {filtersActive && <span className="w-2 h-2 rounded-full bg-black/60 animate-pulse" />}
        </ActionButton>

        <IconAction
          title={spinRefresh ? 'Refreshing...' : 'Refresh bookings'}
          onClick={handleRefreshClick}
          tone="gray"
          disabled={spinRefresh}
        >
          <FiRefreshCw
            size={15}
            style={spinRefresh ? { animation: 'bkSpin 0.8s linear infinite' } : undefined}
          />
        </IconAction>
      </div>

      {/* ============ Status Tabs (live counts) ============ */}
      <div
        className="flex flex-wrap gap-2 mb-5"
        style={{ animation: 'bkSlideUp 0.5s ease-out 0.18s backwards' }}
      >
        {statusTabs.map((s) => (
          <StatusTab
            key={s}
            label={s}
            count={statusCounts[s]}
            active={statusFilter === s}
            onClick={() => setStatusFilter(s)}
          />
        ))}
      </div>

      {/* ============ Expandable Date Filters ============ */}
      {showFilters && (
        <div
          className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl p-4 mb-5 flex flex-wrap items-end gap-4"
          style={{ animation: 'bkSlideUp 0.3s ease-out' }}
        >
          <div>
            <label className="block text-gray-500 text-xs font-semibold mb-1.5 uppercase tracking-wider">
              From Date
            </label>
            <div className="relative">
              <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-[#131313] border border-[#2a2a2a] rounded-lg pl-9 pr-3 py-2.5 text-sm text-white
                           focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
              />
            </div>
          </div>
          <div>
            <label className="block text-gray-500 text-xs font-semibold mb-1.5 uppercase tracking-wider">
              To Date
            </label>
            <div className="relative">
              <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-[#131313] border border-[#2a2a2a] rounded-lg pl-9 pr-3 py-2.5 text-sm text-white
                           focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
              />
            </div>
          </div>
          {filtersActive && (
            <ActionButton variant="ghost" onClick={resetFilters} className="!px-5 !py-2.5 !text-sm">
              <FiX size={13} /> Clear Filters
            </ActionButton>
          )}
        </div>
      )}

      {/* ============ Error Banner ============ */}
      {error && (
        <div
          className="mb-5 text-[#E5604C] text-sm font-medium bg-[#E5604C]/10 border border-[#E5604C]/25 rounded-xl px-4 py-3"
          style={{ animation: 'bkSlideUp 0.3s ease-out' }}
        >
          {error}
        </div>
      )}

      {/* ============ Main Table Card ============ */}
      <div
        className="bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden shadow-[0_20px_60px_-30px_rgba(0,0,0,0.8)]"
        style={{ animation: 'bkRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.25s backwards' }}
      >
        {loading ? (
          /* Skeleton loading */
          <div className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="h-14 bg-[#1a1a1a] rounded-xl animate-pulse"
                style={{ animationDelay: `${i * 0.08}s` }}
              />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          /* Empty state */
          <div className="p-16 text-center">
            <div
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] flex items-center justify-center"
              style={{ animation: 'bkPopIn 0.4s ease-out' }}
            >
              <FiInbox className="text-gray-600" size={28} />
            </div>
            <p className="text-gray-300 font-bold text-lg">
              {filtersActive ? 'No matching bookings found' : 'No bookings yet'}
            </p>
            <p className="text-gray-600 text-sm mt-1 mb-5">
              {filtersActive
                ? 'Try adjusting your search or clearing the filters.'
                : 'New booking requests will appear here automatically.'}
            </p>
            {filtersActive && (
              <ActionButton variant="ghost" onClick={resetFilters} className="!px-5 !py-2.5 !text-sm">
                <FiX size={13} /> Clear Filters
              </ActionButton>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-[#1a1a1a] text-gray-500 text-xs uppercase tracking-wider">
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Booking ID</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Customer</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Equipment</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Rental Dates</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Total Fee</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium">Status</th>
                    <th className="p-4 border-b border-[#2a2a2a] font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((booking) => (
                    <tr
                      key={booking._id}
                      className="text-sm group/row hover:bg-[#1a1a1a] transition-colors duration-200 cursor-pointer"
                      onClick={() => setSelectedBooking(booking)}
                    >
                      <td className="p-4 border-b border-[#2a2a2a] whitespace-nowrap">
                        <span className="text-[#43B062] font-bold group-hover/row:text-[#5dd67f] transition-colors font-mono">
                          {booking.bookingId}
                        </span>
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a] whitespace-nowrap">
                        <div>
                          <p className="text-white font-semibold">{booking.customerId?.name || 'N/A'}</p>
                          <p className="text-gray-600 text-xs">{booking.customerId?.phone || ''}</p>
                        </div>
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a] text-gray-300 max-w-[200px]">
                        <span className="truncate block">{booking.equipmentId?.name || 'N/A'}</span>
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a] text-gray-400 text-sm whitespace-nowrap">
                        {fmtDate(booking.startDate)} – {fmtDate(booking.endDate)}
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a] text-white font-bold whitespace-nowrap">
                        LKR {booking.totalFee?.toLocaleString()}
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a]">
                        <StatusBadge status={booking.status} />
                      </td>
                      <td className="p-4 border-b border-[#2a2a2a] text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-2">
                          <IconAction
                            title="View Details"
                            onClick={() => setSelectedBooking(booking)}
                            tone="gray"
                          >
                            <FiEye size={16} />
                          </IconAction>

                          {/* 🆕 CHECK-OUT: only for Approved bookings */}
                          {booking.status === 'Approved' && (
                            <IconAction
                              title="Check-Out (Hand over gear — Booking goes Active)"
                              onClick={() => handleCheckOut(booking)}
                              tone="green"
                              disabled={checkingOutId === booking._id}
                            >
                              {checkingOutId === booking._id ? (
                                <span
                                  className="w-3.5 h-3.5 border-2 border-[#43B062]/30 border-t-[#43B062] rounded-full inline-block"
                                  style={{ animation: 'bkSpin 0.8s linear infinite' }}
                                />
                              ) : (
                                <FiPackage size={16} />
                              )}
                            </IconAction>
                          )}

                          <IconAction
                            title="Download Contract PDF"
                            onClick={() => handleDownloadPDF(booking)}
                            tone="green"
                            disabled={downloadingId === booking._id}
                          >
                            {downloadingId === booking._id ? (
                              <span
                                className="w-3.5 h-3.5 border-2 border-[#43B062]/30 border-t-[#43B062] rounded-full inline-block"
                                style={{ animation: 'bkSpin 0.8s linear infinite' }}
                              />
                            ) : (
                              <FiFileText size={16} />
                            )}
                          </IconAction>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between px-4 py-4 border-t border-[#2a2a2a] bg-[#161616] gap-3">
              <p className="text-gray-500 text-sm">
                Showing{' '}
                <span className="text-white font-semibold">
                  {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                </span>{' '}
                of <span className="text-white font-semibold">{filtered.length}</span> results
              </p>
              <div className="flex items-center gap-3">
                <span className="text-gray-500 text-sm">
                  Page <span className="text-white font-semibold">{currentPage}</span> of{' '}
                  <span className="text-white font-semibold">{totalPages}</span>
                </span>
                <div className="flex gap-2">
                  <IconAction
                    title="Previous page"
                    tone="gray"
                    disabled={currentPage === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <FiChevronLeft size={16} />
                  </IconAction>
                  <IconAction
                    title="Next page"
                    tone="gray"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <FiChevronRight size={16} />
                  </IconAction>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ================================================================
          🆕 BOOKING DETAILS MODAL — now a Portal component
          (renders to document.body, z-[9999], sidebar blur included)
         ================================================================ */}
      <BookingDetailsModal
        selectedBooking={selectedBooking}
        setSelectedBooking={setSelectedBooking}
        handleDownloadPDF={handleDownloadPDF}
        handleCheckOut={handleCheckOut}
        downloadingId={downloadingId}
        checkingOutId={checkingOutId}
      />
    </div>
  );
};

export default AdminBookings;