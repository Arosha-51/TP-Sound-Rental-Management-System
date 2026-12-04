/* =====================================================================
   ADMIN DASHBOARD (Screen #10)
   File: frontend/src/pages/Dashboard.jsx
   ✅ API: GET /api/bookings (TC-09) | PUT /api/bookings/:id/status (TC-08)
   ✅ STYLE: AdminBookings page premium chemistry fully matched:
     • Cursive Serif headers (font-serif + Dancing Script accent)
     • ActionButton / BigActionButton / IconAction (same motion set)
     • Premium modals (dashPopIn + drop shadows + green gradient strip)
     • Toast notifications (ToastContext)
   ✅ Refresh spin only on click, stops after fetch.
   ✅ FIX: ModalsFileType dan createPortal(document.body) eken render wenawa.
     AdminLayout eke `main` element ekata `z-10` stacking context ekak
     thiyena nisa, page eke ulle thiya modal ekak (z-[9999] unata) sidebar
     ekata uda enne nahe. Portal eken body ekata giyama overlay eka
     sidebar (z-20) + header okkoma uda yanawa → blur ekata cover wenawa.
   ===================================================================== */

import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { buildAuthHeaders } from '../context/AuthContext';
import ToastContext from '../context/ToastContext';
import {
  FiActivity, FiClock, FiAlertTriangle, FiTrendingUp,
  FiSearch, FiCheck, FiX, FiDownload, FiRefreshCw,
  FiLogIn, FiArrowRight,
} from 'react-icons/fi';

const BASE_URL = 'http://localhost:5000/api';

/* =====================================================================
   LOCAL KEYFRAMES — dash- prefix (bk- prefix eka AdminBookings eke)
   ===================================================================== */
function DashboardStyles() {
  return (
    <style>{`
      @keyframes dashFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes dashSlideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes dashRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes dashPopIn {
        0% { opacity: 0; transform: scale(0.85); }
        60% { transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes dashRipple {
        from { transform: scale(0); opacity: 0.4; }
        to { transform: scale(1); opacity: 0; }
      }
      @keyframes dashSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `}</style>
  );
}

/* =====================================================================
   SHARED RIPPLE LOGIC
   ===================================================================== */
function useRipples() {
  const [ripples, setRipples] = useState([]);

  const spawnRipple = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now() + Math.random(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((item) => item.id !== ripple.id)), 600);
  };

  return { ripples, spawnRipple };
}

/* =====================================================================
   SHINE SWEEP LAYER
   ===================================================================== */
function ShineLayer({ groupClass }) {
  return (
    <span className="absolute inset-0 pointer-events-none">
      <span
        className={`absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r
                    from-transparent via-white/25 to-transparent skew-x-[-20deg]
                    transition-transform duration-700 ease-out ${groupClass}:translate-x-[350%]`}
      ></span>
    </span>
  );
}

/* =====================================================================
   ACTION BUTTON — AdminBookings motion set exactly
   ===================================================================== */
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', className = '', ...props
}) {
  const { ripples, spawnRipple } = useRipples();

  const variants = {
    primary:
      'bg-[#43B062] text-black shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    danger:
      'bg-transparent text-[#E5604C] border border-[#E5604C]/60 ' +
      'hover:bg-[#E5604C]/10 hover:shadow-[0_8px_20px_-8px_rgba(229,96,76,0.5),0_0_0_1px_rgba(229,96,76,0.4)]',
    dangerSolid:
      'bg-[#E5604C] text-white shadow-[0_4px_14px_-4px_rgba(229,96,76,0.5)] ' +
      'hover:bg-[#ef6f5c] hover:shadow-[0_12px_28px_-8px_rgba(229,96,76,0.65),0_0_0_1px_rgba(229,96,76,0.4)]',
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
    spawnRipple(e);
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
      <ShineLayer groupClass="group-hover/btn" />
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{
            width: r.size, height: r.size, left: r.x, top: r.y,
            animation: 'dashRipple 0.6s ease-out forwards',
          }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* =====================================================================
   BIG ACTION BUTTON — sidebar portal links
   ===================================================================== */
function BigActionButton({ children, onClick, disabled = false, className = '' }) {
  const { ripples, spawnRipple } = useRipples();

  const handleClick = (e) => {
    if (disabled) return;
    spawnRipple(e);
    if (onClick) onClick(e);
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={`relative overflow-hidden group/bigbtn w-full bg-[#2a2a2a] text-[#43B062] font-bold py-3.5 rounded-lg
                  border border-[#43B062]/30 cursor-pointer select-none
                  transition-all duration-300 ease-out will-change-transform
                  hover:bg-[#43B062] hover:text-black hover:border-[#43B062]
                  hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.5)]
                  active:scale-[0.97] active:duration-75
                  disabled:opacity-50 disabled:cursor-not-allowed
                  disabled:hover:bg-[#2a2a2a] disabled:hover:text-[#43B062]
                  disabled:hover:translate-y-0 disabled:hover:shadow-none ${className}`}
    >
      <ShineLayer groupClass="group-hover/bigbtn" />
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{
            width: r.size, height: r.size, left: r.x, top: r.y,
            animation: 'dashRipple 0.6s ease-out forwards',
          }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 text-sm">{children}</span>
    </button>
  );
}

/* =====================================================================
   ICON ACTION — AdminBookings table/header icon button style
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
   PREMIUM MODAL OVERLAY — ✅ PORTAL FIX
   -----------------------------------------------------------------
   • createPortal(document.body) → AdminLayout eke `main` (z-10 stacking
     context) eken pitama yanawa. Ithin sidebar (z-20) saha header (z-10)
     okkoma overlay ekata PITIPASSE paint wenawa → backdrop-blur-md eken
     dekama lassanata blur wenawa. (Notification dropdown eke wage —
     eva already portal nisa ewa hariyata wada.)
   • Escape key + backdrop click → close
   ===================================================================== */
function ModalOverlay({ children, onClose }) {
  // Escape key → close
  useEffect(() => {
    const handleEsc = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md
                 flex justify-center items-center p-4"
      style={{ animation: 'dashFadeIn 0.2s ease-out' }}
      onClick={onClose}
    >
      {children}
    </div>,
    document.body
  );
}

/* =====================================================================
   MAIN DASHBOARD COMPONENT
   ===================================================================== */
function Dashboard() {
  const navigate = useNavigate();
  const { showToast } = useContext(ToastContext);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [spinRefresh, setSpinRefresh] = useState(false);
  const [statsData, setStatsData] = useState({
    activeRentals: 0,
    pendingApprovals: 0,
    overdueReturns: 0,
    totalRevenue: 0,
  });

  // Generate Contract Popup (Screen #18)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Approve / Reject Confirmation Dialog (Screen #20)
  const [confirmAction, setConfirmAction] = useState(null); // { booking, status }

  // Quick Check-In search
  const [checkInQuery, setCheckInQuery] = useState('');
  const [checkInResult, setCheckInResult] = useState(null);
  const [checkInError, setCheckInError] = useState('');

  const stats = [
    { title: 'Active Rentals', value: statsData.activeRentals, color: 'text-[#43B062]', icon: <FiActivity className="text-[#43B062]" size={18} /> },
    { title: 'Pending Approvals', value: statsData.pendingApprovals, color: 'text-white', icon: <FiClock className="text-amber-400" size={18} /> },
    { title: 'Overdue Returns', value: statsData.overdueReturns, color: 'text-[#E5604C]', icon: <FiAlertTriangle className="text-[#E5604C]" size={18} /> },
    { title: 'Monthly Revenue', value: `LKR ${statsData.totalRevenue.toLocaleString()}`, color: 'text-[#43B062]', icon: <FiTrendingUp className="text-[#43B062]" size={18} /> },
  ];

  /* ------------------------- Data fetching ------------------------- */

  const fetchBookings = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const response = await axios.get(`${BASE_URL}/bookings`, {
        headers: buildAuthHeaders(),
      });
      setBookings(response.data.filter((b) => b.status === 'Pending'));
    } catch (error) {
      console.error('Error fetching bookings:', error);
      if (!silent) showToast('error', 'Load Failed', 'Could not load pending bookings from the server.');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${BASE_URL}/bookings/stats/dashboard`, {
        headers: buildAuthHeaders(),
      });
      setStatsData(res.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  useEffect(() => {
    fetchBookings();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Refresh spin fix — click karahama witharai spin, fetch scan ekedi stop */
  const handleRefreshClick = async () => {
    if (spinRefresh) return;
    setSpinRefresh(true);
    const minSpin = new Promise((resolve) => setTimeout(resolve, 600));
    try {
      await Promise.all([fetchBookings(true), fetchStats(), minSpin]);
    } finally {
      setSpinRefresh(false);
    }
  };

  /* ------------------------- Actions ------------------------- */

  const openConfirmDialog = (booking, status) => setConfirmAction({ booking, status });

  const handleStatusUpdate = async () => {
    const { booking, status } = confirmAction;
    try {
      setProcessingId(booking._id);
      await axios.put(`${BASE_URL}/bookings/${booking._id}/status`, { status }, {
        headers: buildAuthHeaders(),
      });
      setBookings((prev) => prev.filter((b) => b._id !== booking._id));
      fetchStats();
      setConfirmAction(null);
      showToast(
        'success',
        status === 'Approved' ? 'Booking Approved!' : 'Booking Rejected',
        `${booking.bookingId} for ${booking.customerId?.name || 'customer'} has been ${status.toLowerCase()}.`
      );
    } catch (error) {
      console.error('Error updating status:', error);
      setConfirmAction(null);
      showToast(
        'error',
        'Update Failed',
        error.response?.data?.message || 'Could not update the booking status.'
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedBooking) return;
    try {
      setProcessingId(selectedBooking._id);
      const response = await axios.get(
        `${BASE_URL}/bookings/${selectedBooking._id}/contract`,
        { responseType: 'blob', headers: buildAuthHeaders() }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Contract-${selectedBooking.bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      setIsModalOpen(false);
      showToast('success', 'Contract Ready', `Contract PDF for ${selectedBooking.bookingId} downloaded successfully.`);
    } catch (error) {
      console.error('Error downloading PDF:', error);
      showToast('error', 'Download Failed', 'Could not generate the contract PDF.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCheckInSearch = async (e) => {
    e.preventDefault();
    if (!checkInQuery.trim()) return;
    setCheckInError('');
    setCheckInResult(null);
    try {
      const res = await axios.get(
        `${BASE_URL}/bookings/search?query=${encodeURIComponent(checkInQuery.trim())}`,
        { headers: buildAuthHeaders() }
      );
      const active = res.data?.find?.((b) => b.status === 'Active') || res.data;
      if (!active) {
        setCheckInError('No active rental found for that Booking ID / Phone.');
        return;
      }
      setCheckInResult(active);
    } catch (error) {
      console.error('Check-in search failed:', error);
      setCheckInError('Search failed. Please try again.');
    }
  };

  /* ------------------------- Helpers ------------------------- */

  const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const calcLateFee = (booking) => {
    const overdueDays = Math.max(
      0,
      Math.ceil((Date.now() - new Date(booking.endDate)) / 86400000)
    );
    const dailyRate = booking.equipmentId?.dailyRate || 0;
    return { overdueDays, lateFee: overdueDays * dailyRate };
  };

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <div className="text-white" style={{ animation: 'dashFadeIn 0.4s ease-out' }}>
      <DashboardStyles />

      {/* ============ Cursive Welcome Header ============ */}
      <div className="mb-10" style={{ animation: 'dashSlideUp 0.5s ease-out' }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
          <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">
            Proprietor Dashboard
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">
            Welcome back,
          </h1>
          <span className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                          drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]">
            Tony Prabath
          </span>
        </div>
        <p className="text-gray-400 text-sm mt-2">
          Here's what's happening at T.P. Sound today.
        </p>
      </div>

      {/* ============ Stats Cards (4 — staggered) ============ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="bg-[#131313] border border-[#2a2a2a] rounded-xl p-6 hover:border-[#43B062]/40 hover:-translate-y-1 transition-all duration-300 cursor-default"
            style={{ animation: `dashSlideUp 0.5s ease-out ${0.05 + index * 0.08}s backwards` }}
          >
            <div className="flex justify-between items-start mb-5">
              <p className="text-gray-400 text-sm font-medium">{stat.title}</p>
              <span className="opacity-90">{stat.icon}</span>
            </div>
            <p className={`text-3xl font-bold tracking-tight ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ============ LOKU CARD 1 — Pending Requests Table ============ */}
        <div
          className="lg:col-span-2 bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden"
          style={{ animation: 'dashRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.45s backwards' }}
        >
          <div className="flex justify-between items-center px-6 py-5 border-b border-[#2a2a2a]">
            <h3 className="text-lg font-bold text-white">Pending Booking Requests</h3>
            <div className="flex items-center gap-3">
              {/* Refresh — spin only on click */}
              <IconAction
                title={spinRefresh ? 'Refreshing...' : 'Refresh'}
                tone="green"
                onClick={handleRefreshClick}
                disabled={spinRefresh}
              >
                <FiRefreshCw
                  size={15}
                  style={spinRefresh ? { animation: 'dashSpin 0.8s linear infinite' } : undefined}
                />
              </IconAction>
              {bookings.length > 0 && (
                <span className="bg-amber-400/15 text-amber-400 text-xs font-bold px-3 py-1.5 rounded-full">
                  {bookings.length} Awaiting
                </span>
              )}
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-12 bg-[#1a1a1a] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-12 text-center">
              <FiCheck
                className="mx-auto text-[#43B062] mb-3"
                style={{ animation: 'dashPopIn 0.4s ease-out' }}
                size={32}
              />
              <p className="text-gray-400 font-medium">All caught up! No pending requests.</p>
              <p className="text-gray-600 text-sm mt-1">New booking requests will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#2a2a2a] text-xs uppercase tracking-wider text-gray-500 bg-[#1a1a1a]">
                    <th className="px-6 py-4 font-medium">Customer Name</th>
                    <th className="px-6 py-4 font-medium">Item Selected</th>
                    <th className="px-6 py-4 font-medium">Rental Dates</th>
                    <th className="px-6 py-4 font-medium">Total Fee</th>
                    <th className="px-6 py-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr
                      key={booking._id}
                      className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#1a1a1a] transition-colors"
                    >
                      <td className="px-6 py-4 text-white font-semibold">
                        {booking.customerId?.name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-gray-400 max-w-[160px]">
                        {booking.equipmentId?.name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-gray-400 text-sm whitespace-nowrap">
                        {fmtDate(booking.startDate)} – {fmtDate(booking.endDate)}
                      </td>
                      <td className="px-6 py-4 text-white font-bold whitespace-nowrap">
                        LKR {booking.totalFee?.toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <ActionButton
                            onClick={() => openConfirmDialog(booking, 'Approved')}
                            disabled={processingId === booking._id}
                            variant="primary"
                            className="!px-4 !py-1.5 !rounded-full"
                          >
                            <FiCheck size={13} /> Approve
                          </ActionButton>
                          <ActionButton
                            onClick={() => openConfirmDialog(booking, 'Rejected')}
                            disabled={processingId === booking._id}
                            variant="danger"
                            className="!px-4 !py-1.5 !rounded-full"
                          >
                            <FiX size={13} /> Reject
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ============ LOKU CARD 2 — Quick Check-In Sidebar ============ */}
        <div
          className="space-y-6"
          style={{ animation: 'dashRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.55s backwards' }}
        >
          <div className="bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#2a2a2a]">
              <h3 className="text-lg font-bold text-white">Quick Check-In & Penalty Calculator</h3>
            </div>

            <div className="p-6 space-y-5">
              <form onSubmit={handleCheckInSearch} className="relative">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  type="text"
                  value={checkInQuery}
                  onChange={(e) => setCheckInQuery(e.target.value)}
                  placeholder="Enter Booking ID or Phone Number"
                  className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg pl-10 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition"
                />
              </form>

              {checkInError && (
                <p
                  className="text-[#E5604C] text-xs font-medium bg-[#E5604C]/10 border border-[#E5604C]/20 rounded-lg px-3 py-2"
                  style={{ animation: 'dashSlideUp 0.3s ease-out' }}
                >
                  {checkInError}
                </p>
              )}

              {checkInResult && (
                <div
                  className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg overflow-hidden text-sm"
                  style={{ animation: 'dashSlideUp 0.35s ease-out' }}
                >
                  {[
                    ['Booking ID:', checkInResult.bookingId, 'text-[#43B062] font-bold'],
                    ['Customer:', checkInResult.customerId?.name || 'N/A', 'text-white font-semibold'],
                    ['Item:', checkInResult.equipmentId?.name || 'N/A', 'text-white font-semibold'],
                    ['Due Date:', new Date(checkInResult.endDate).toLocaleDateString(), 'text-white'],
                  ].map(([label, value, cls], i) => (
                    <div key={i} className="flex justify-between px-4 py-2.5 border-b border-[#2a2a2a] last:border-0">
                      <span className="text-gray-400">{label}</span>
                      <span className={cls}>{value}</span>
                    </div>
                  ))}
                  {(() => {
                    const { overdueDays, lateFee } = calcLateFee(checkInResult);
                    const deposit = 5000;
                    const netRefund = Math.max(0, deposit - lateFee);
                    return (
                      <>
                        <div className="flex justify-between px-4 py-2.5 border-b border-[#2a2a2a]">
                          <span className="text-gray-400">Delay:</span>
                          <span className={overdueDays > 0 ? 'text-[#E5604C] font-bold' : 'text-[#43B062] font-bold'}>
                            {overdueDays > 0 ? `${overdueDays} Day${overdueDays > 1 ? 's' : ''} Late` : 'On Time'}
                          </span>
                        </div>
                        <div className="flex justify-between px-4 py-2.5 border-b border-[#2a2a2a]">
                          <span className="text-gray-400">Late Fee:</span>
                          <span className="text-[#E5604C] font-bold">LKR {lateFee.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between px-4 py-2.5 border-b border-[#2a2a2a]">
                          <span className="text-gray-400">Security Deposit:</span>
                          <span className="text-white">LKR {deposit.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between px-4 py-2.5">
                          <span className="text-gray-400">Net Refund:</span>
                          <span className="text-white font-bold">LKR {netRefund.toLocaleString()}</span>
                        </div>
                      </>
                    );
                  })()}
                  <div className="px-4 pb-4 pt-2">
                    <BigActionButton onClick={() => navigate('/admin/check-in')}>
                      Process Return & Finalize Contract <FiArrowRight size={16} />
                    </BigActionButton>
                  </div>
                </div>
              )}

              {!checkInResult && !checkInError && (
                <BigActionButton onClick={() => navigate('/admin/check-in')}>
                  <FiLogIn size={16} /> Go to Full Check-In Portal
                </BigActionButton>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================
          APPROVE / REJECT CONFIRMATION DIALOG (Screen #20)
          ✅ createPortal → body level ekata yanawa → sidebar + header blur
         ================================================================ */}
      {confirmAction && (
        <ModalOverlay onClose={() => setConfirmAction(null)}>
          <div
            className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-sm border border-[#2a2a2a]
                        shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(67,176,98,0.2)]
                        max-h-[90vh] overflow-y-auto relative overflow-x-hidden"
            style={{ animation: 'dashPopIn 0.25s ease-out' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top green gradient strip (AdminBookings style) */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

            {/* Close X — IconAction style */}
            <div className="absolute top-4 right-4">
              <IconAction
                title="Close"
                tone="gray"
                onClick={() => setConfirmAction(null)}
              >
                <FiX size={16} />
              </IconAction>
            </div>

            {/* Cursive header pairing (small label + serif + script) */}
            <div className="flex items-center gap-3 mb-1 mt-2">
              <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
                Confirmation
              </span>
            </div>
            <div className="flex items-baseline gap-x-2 mb-4">
              <h2 className="text-xl font-serif font-normal text-white tracking-tight">
                {confirmAction.status === 'Approved' ? 'Approve' : 'Reject'}
              </h2>
              <span className="font-['Dancing_Script'] text-[#43B062] text-2xl leading-none
                              drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]">
                this booking?
              </span>
            </div>

            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 ${
                confirmAction.status === 'Approved'
                  ? 'bg-[#43B062]/15 text-[#43B062]'
                  : 'bg-[#E5604C]/15 text-[#E5604C]'
              }`}
              style={{ animation: 'dashPopIn 0.35s ease-out 0.1s backwards' }}
            >
              {confirmAction.status === 'Approved' ? <FiCheck size={22} /> : <FiX size={22} />}
            </div>
            <p className="text-gray-400 text-sm text-center mb-6">
              {confirmAction.booking.customerId?.name} —{' '}
              <span className="text-[#43B062] font-semibold font-mono">{confirmAction.booking.bookingId}</span>
              {confirmAction.status === 'Rejected' && ' This cannot be easily undone.'}
            </p>
            <div className="flex gap-3">
              <ActionButton
                variant="ghost"
                onClick={() => setConfirmAction(null)}
                className="flex-1 !py-2.5"
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant={confirmAction.status === 'Approved' ? 'primary' : 'dangerSolid'}
                onClick={handleStatusUpdate}
                disabled={processingId === confirmAction.booking._id}
                className="flex-1 !py-2.5"
              >
                {processingId === confirmAction.booking._id ? (
                  <>
                    <span
                      className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full inline-block"
                      style={{ animation: 'dashSpin 0.8s linear infinite' }}
                    />
                    Processing...
                  </>
                ) : (
                  'Yes, Confirm'
                )}
              </ActionButton>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ================================================================
          GENERATE CONTRACT POPUP (Screen #18)
          ✅ createPortal → body level ekata yanawa → sidebar + header blur
         ================================================================ */}
      {isModalOpen && selectedBooking && (
        <ModalOverlay onClose={() => setIsModalOpen(false)}>
          <div
            className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-lg border border-[#2a2a2a]
                        shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(67,176,98,0.2)]
                        max-h-[90vh] overflow-y-auto relative overflow-x-hidden"
            style={{ animation: 'dashPopIn 0.25s ease-out' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top green gradient strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

            {/* Close X — IconAction style */}
            <div className="absolute top-4 right-4">
              <IconAction
                title="Close"
                tone="gray"
                onClick={() => setIsModalOpen(false)}
              >
                <FiX size={18} />
              </IconAction>
            </div>

            {/* Cursive header pairing: "Generate" + script "Rental Contract" */}
            <div className="flex items-center gap-3 mb-1 mt-2">
              <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
                Contract
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 mb-1">
              <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
                Generate Rental
              </h2>
              <span className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                              drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]">
                Contract
              </span>
            </div>
            <p className="text-gray-500 text-xs mb-5">
              for <span className="text-white font-semibold">{selectedBooking.customerId?.name}</span>
            </p>

            {/* Modal body rows — AdminBookings details-card style */}
            <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-4 my-2 text-sm space-y-1">
              {[
                ['Booking ID', selectedBooking.bookingId],
                ['Customer Name', selectedBooking.customerId?.name || 'N/A'],
                ['Phone', selectedBooking.customerId?.phone || 'N/A'],
                ['Equipment', selectedBooking.equipmentId?.name || 'N/A'],
                ['Rental Dates', `${fmtDate(selectedBooking.startDate)} – ${fmtDate(selectedBooking.endDate)}`],
              ].map(([label, value], i) => (
                <div
                  key={i}
                  className="flex justify-between py-2 border-b border-[#2a2a2a]/60 last:border-0"
                >
                  <span className="text-gray-400">{label}</span>
                  <span className="text-white font-semibold text-right font-mono">{value}</span>
                </div>
              ))}

              {/* Total fee highlight (green glow) */}
              <div className="flex justify-between pt-3 mt-2 border-t border-[#2a2a2a]">
                <span className="text-gray-300 font-bold">Total Fee</span>
                <span className="text-[#43B062] font-bold text-lg drop-shadow-[0_0_8px_rgba(67,176,98,0.4)]">
                  LKR {selectedBooking.totalFee?.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Footer action — BigActionButton */}
            <div className="mt-6">
              <BigActionButton
                onClick={handleDownloadPDF}
                disabled={processingId === selectedBooking._id}
              >
                {processingId === selectedBooking._id ? (
                  <>
                    <span
                      className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full inline-block"
                      style={{ animation: 'dashSpin 0.8s linear infinite' }}
                    />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <FiDownload size={16} /> Generate &amp; Download PDF
                  </>
                )}
              </BigActionButton>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

export default Dashboard;