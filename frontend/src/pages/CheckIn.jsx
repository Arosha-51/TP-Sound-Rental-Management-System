import { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom'; // ✅ FIX: Portal renders
import axios from 'axios';
import {
  FiSearch, FiCheckCircle, FiAlertTriangle, FiClock, FiPackage,
  FiX, FiDollarSign, FiRotateCcw, FiCornerDownLeft
} from 'react-icons/fi';
// ✅ FIXED: DEFAULT import — CustomerSettings.jsx වගේම (named import crash වුනා)
import ToastContext from '../context/ToastContext';

const BASE_URL = 'http://localhost:5000/api';

/* =====================================================================
   LOCAL KEYFRAMES — Check-In page theme
   ✅ SCROLL-SWING RULES:
   1. Table/list rows වල animations නෑ — scroll area ඇතුළේ
      repaint jitter නැතුව pixel-perfect scroll.
   2. Row hover = border/color only (transform නෑ).
   3. Animations තියෙන්නේ HEADER + MODALS වලට විතරයි.
   4. List එක fixed-height internal scroll area එකක් —
      scroll කරද්දී මුළු page එකම එකට scroll වෙනවා (swing නෑ).
   5. ✅ BLUR RULES (UPDATED): Modal open වෙද්දී සම්පුර්ණ app එක
      (sidebar + main content) එකට blur වෙනවා.
      ✅ Z-STACKING FIX: Overlay + Modal දෙකම createPortal එකෙන්
      document.body එකට render වෙනවා — AdminLayout එකේ
      `main { relative z-10 }` stacking context එකෙන් ඇරිලවා,
      sidebar (z-20) එකත් blur එකේ යටින් යනවා.
      Layout එකේ dropdown portals (z-9999) මේ දෙකට වඩා උඩින් —
      ඒවා modal-open වෙද්දී අතට එන්නේ නැති නිසා conflict නෑ.
   ===================================================================== */
function CheckInStyles() {
  return (
    <style>{`
      @keyframes ckFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes ckSlideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes ckRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes ckPopIn {
        0% { opacity: 0; transform: scale(0.85); }
        60% { transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes ckBlurIn {
        from { opacity: 0; backdrop-filter: blur(0px); -webkit-backdrop-filter: blur(0px); }
        to { opacity: 1; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
      }
      @keyframes ckRipple {
        from { transform: scale(0); opacity: 0.4; }
        to { transform: scale(1); opacity: 0; }
      }
      @keyframes ckSuccessPop {
        0% { opacity: 0; transform: scale(0.5); }
        70% { transform: scale(1.1); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes ckMoneyPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(67, 176, 98, 0.35); }
        50% { box-shadow: 0 0 0 12px rgba(67, 176, 98, 0); }
      }
      @keyframes ckCountUp {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes ckOverdueGlow {
        0%, 100% { box-shadow: 0 0 8px -2px rgba(229, 96, 76, 0.4); }
        50% { box-shadow: 0 0 16px -2px rgba(229, 96, 76, 0.7); }
      }

      /* ============================================================
         ✅ SCROLL FIX — Internal scroll area (swing/jitter නැති වෙන්න)
         ============================================================ */
      .ck-scroll-list {
        overflow-y: auto;
        overscroll-behavior: contain;
        scroll-behavior: smooth;
        scrollbar-gutter: stable;
        -webkit-overflow-scrolling: touch;
        transform: translateZ(0);
        backface-visibility: hidden;
      }
      .ck-scroll-list::-webkit-scrollbar { width: 6px; }
      .ck-scroll-list::-webkit-scrollbar-track {
        background: #131313;
        border-radius: 3px;
      }
      .ck-scroll-list::-webkit-scrollbar-thumb {
        background: #2f2f2f;
        border-radius: 3px;
      }
      .ck-scroll-list::-webkit-scrollbar-thumb:hover {
        background: rgba(67, 176, 98, 0.5);
      }
      /* Firefox */
      .ck-scroll-list {
        scrollbar-width: thin;
        scrollbar-color: #2f2f2f #131313;
      }

      /* ============================================================
         ✅ FULL-PAGE BLUR OVERLAY — z-index 9000
         AdminLayout එකේ sidebar (z-20) සහ main (z-10) දෙකටම වඩා උඩින්.
         මේක createPortal එකෙන් body එකට යන නිසා parent stacking
         context එකෙන් isolate වෙලා — ප්‍රශ්නයක් නෑ.
         ============================================================ */
      .ck-fullpage-blur {
        position: fixed;
        inset: 0;
        z-index: 9000;
        background: rgba(0, 0, 0, 0.45);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        animation: ckBlurIn 0.25s ease-out forwards;
        pointer-events: auto; /* sidebar උඩ clicks block වෙනවා */
      }
    `}</style>
  );
}

/* =====================================================================
   ⭐ FULL-PAGE BLUR OVERLAY — ✅ PORTAL RENDER (body එකට)
   AdminLayout එකේ main { relative z-10 } stacking context එක
   bypass කරලා sidebar ඇතුළුව ඔක්කොම උඩින් එනවා.
   ===================================================================== */
function PageBlurOverlay() {
  return createPortal(
    <div className="ck-fullpage-blur" aria-hidden="true"></div>,
    document.body
  );
}

/* =====================================================================
   ⭐ UNIFIED BUTTON HOOK — ripple logic එක එක තැනකින් manage කරන්න
   ===================================================================== */
function useRipple() {
  const [ripples, setRipples] = useState([]);

  const addRipple = (e) => {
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

  const rippleLayer = ripples.map((r) => (
    <span
      key={r.id}
      className="absolute rounded-full bg-white/30 pointer-events-none"
      style={{
        width: r.size,
        height: r.size,
        left: r.x,
        top: r.y,
        animation: 'ckRipple 0.6s ease-out forwards',
      }}
    ></span>
  ));

  return { addRipple, rippleLayer };
}

/* =====================================================================
   ⭐ UNIFIED ACTION BUTTON — variants: primary | ghost | danger
   ===================================================================== */
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', size = 'md', fullWidth = false, className = '', ...props
}) {
  const { addRipple, rippleLayer } = useRipple();

  const variants = {
    primary:
      'bg-[#43B062] text-black shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#2a2a2a] text-gray-300 border border-[#2a2a2a] ' +
      'hover:bg-[#333] hover:text-white hover:border-[#43B062]/40 ' +
      'hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.6)]',
    danger:
      'bg-[#E5604C]/10 text-[#E5604C] border border-[#E5604C]/40 ' +
      'hover:bg-[#E5604C]/20 hover:text-[#ff7a63] ' +
      'hover:shadow-[0_8px_20px_-8px_rgba(229,96,76,0.5)]',
  };

  const sizes = {
    sm: 'px-3.5 py-1.5 text-[11px] rounded-lg',
    md: 'px-5 py-2 text-xs rounded-xl',
    lg: 'px-6 py-2.5 text-sm rounded-xl',
    xl: 'px-8 py-3 text-sm rounded-xl',
  };

  const base =
    'relative overflow-hidden group inline-flex items-center justify-center gap-2 ' +
    'font-bold cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] ' +
    'active:scale-[0.96] active:translate-y-0 active:duration-75 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none ' +
    'disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:active:scale-100';

  const handleClick = (e) => {
    if (disabled) return;
    addRipple(e);
    if (onClick) onClick(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-[350%]"></span>
      </span>
      {rippleLayer}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* =====================================================================
   ⭐ BIG ACTION BUTTON — Settlement / Confirm buttons (full width)
   ===================================================================== */
function BigActionButton({ children, onClick, type = 'button', disabled = false, className = '' }) {
  const { addRipple, rippleLayer } = useRipple();

  const handleClick = (e) => {
    if (disabled) return;
    addRipple(e);
    if (onClick) onClick(e);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      disabled={disabled}
      className={`relative overflow-hidden group w-full bg-[#43B062] text-black font-bold py-3 rounded-lg
                  cursor-pointer select-none
                  transition-all duration-300 ease-out will-change-transform
                  hover:bg-[#4dc76f] hover:-translate-y-1 hover:scale-[1.02]
                  hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.6),0_0_0_1px_rgba(67,176,98,0.4)]
                  active:scale-[0.96] active:translate-y-0 active:duration-75
                  disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none
                  disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:active:scale-100 ${className}`}
    >
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-[350%]"></span>
      </span>
      {rippleLayer}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 text-sm">{children}</span>
    </button>
  );
}

/* =====================================================================
   ⭐ SPINNER — loading state වලට common එකක්
   ===================================================================== */
function ButtonSpinner({ dark = true, size = 'w-3.5 h-3.5' }) {
  return (
    <span
      className={`${size} border-2 rounded-full animate-spin ${
        dark ? 'border-black/30 border-t-black' : 'border-[#2a2a2a] border-t-[#43B062]'
      }`}
    />
  );
}

/* =====================================================================
   STATUS BADGE HELPERS — Overdue / Due Today / On Time
   ===================================================================== */
const getReturnStatus = (endDate) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(endDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((due - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      key: 'overdue',
      days: Math.abs(diffDays),
      label: `${Math.abs(diffDays)} Day${Math.abs(diffDays) !== 1 ? 's' : ''} Overdue`,
    };
  }
  if (diffDays === 0) {
    return { key: 'today', days: 0, label: 'Due Today' };
  }
  return { key: 'ontime', days: 0, label: 'On Time' };
};

function ReturnStatusBadge({ endDate }) {
  const status = getReturnStatus(endDate);

  const styles = {
    overdue: 'bg-[#E5604C]/10 text-[#E5604C] border-[#E5604C]/40',
    today: 'bg-amber-500/10 text-amber-400 border-amber-500/40',
    ontime: 'bg-[#43B062]/10 text-[#43B062] border-[#43B062]/40',
  };
  const icons = {
    overdue: <FiAlertTriangle size={11} />,
    today: <FiClock size={11} />,
    ontime: <FiCheckCircle size={11} />,
  };

  return (
    <span
      className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors duration-200 ${styles[status.key]}`}
      style={status.key === 'overdue' ? { animation: 'ckOverdueGlow 2.5s ease-in-out infinite' } : undefined}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status.key === 'overdue' ? 'bg-[#E5604C]' : status.key === 'today' ? 'bg-amber-400' : 'bg-[#43B062]'
        }`}
      ></span>
      {icons[status.key]}
      {status.label}
    </span>
  );
}

/* =====================================================================
   ✅ BODY SCROLL LOCK HOOK — modal වලදී background scroll නැති වෙනවා
   ===================================================================== */
function useBodyScrollLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isLocked]);
}

/* =====================================================================
   PREMIUM CHECK-IN SETTLEMENT CONFIRMATION MODAL (Screen #19)
   ✅ PORTAL RENDER (body එකට) + z-[9001]
   Blur overlay (z-9000) එකට වලංගු උඩින් යනවා, layout එකෙන්
   සම්පූර්ණයෙන් isolate වෙලා — sidebar blur වී, modal sharp.
   ===================================================================== */
function CheckInSettlementModal({ booking, settlement, onConfirm, onCancel, processing }) {
  useBodyScrollLock(true);

  return createPortal(
    <div
      className="fixed inset-0 flex justify-center items-center z-[9001] p-4"
      style={{ animation: 'ckFadeIn 0.2s ease-out' }}
      onClick={onCancel}
    >
      <div
        className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-md border border-[#43B062]/30 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.9),0_0_40px_-10px_rgba(67,176,98,0.35)] relative overflow-hidden"
        style={{ animation: 'ckPopIn 0.25s ease-out' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-70"></div>

        <button
          onClick={onCancel}
          className="absolute top-4 right-4 text-gray-500 hover:text-white cursor-pointer transition-colors duration-300"
        >
          <FiX size={18} />
        </button>

        <div className="flex flex-col items-center mb-5">
          <div
            className="w-16 h-16 rounded-full bg-[#43B062]/10 border border-[#43B062]/40 flex items-center justify-center text-[#43B062]"
            style={{ animation: 'ckMoneyPulse 2s ease-out infinite' }}
          >
            <FiDollarSign size={28} />
          </div>
        </div>

        <div className="flex flex-col items-center mb-2">
          <div className="flex items-center gap-3 mb-1">
            <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
            <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
              Check-In Settlement
            </span>
            <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
          </div>
          <div className="flex items-baseline gap-x-2">
            <h2 className="text-2xl font-serif font-normal text-white tracking-tight">Confirm</h2>
            <span
              className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                         drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]"
            >
              Return?
            </span>
          </div>
        </div>

        <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-4 my-5 space-y-2 text-sm max-h-[240px] overflow-y-auto ck-scroll-list">
          <div className="flex justify-between">
            <span className="text-gray-400">Booking:</span>
            <span className="text-white font-semibold font-mono">{booking?.bookingId}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Overdue:</span>
            <span className="text-[#E5604C] font-semibold">{settlement.overdueDays} day(s)</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Late Fee:</span>
            <span className="text-[#E5604C] font-semibold">LKR {settlement.lateFee.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Damage Charges:</span>
            <span className="text-[#E5604C] font-semibold">LKR {settlement.damage.toLocaleString()}</span>
          </div>
          <div className="border-t border-[#2a2a2a] pt-2 mt-2 flex justify-between">
            <span className="text-white font-bold">Net Settlement:</span>
            {settlement.netRefund >= 0 ? (
              <span className="text-[#43B062] font-bold">Refund LKR {settlement.netRefund.toLocaleString()}</span>
            ) : (
              <span className="text-[#E5604C] font-bold">Customer owes LKR {Math.abs(settlement.netRefund).toLocaleString()}</span>
            )}
          </div>
        </div>

        <p className="text-gray-500 text-xs text-center mb-5">
          Confirming will mark this rental as <span className="text-white font-semibold">Completed</span> and return
          the equipment to <span className="text-[#43B062] font-semibold">Available</span> stock.
        </p>

        <div className="flex gap-3">
          <ActionButton
            variant="ghost"
            size="lg"
            onClick={onCancel}
            disabled={processing}
            className="flex-1"
          >
            Cancel
          </ActionButton>
          <ActionButton
            variant="primary"
            size="lg"
            onClick={onConfirm}
            disabled={processing}
            className="flex-1"
          >
            {processing ? (
              <>
                <ButtonSpinner /> Processing...
              </>
            ) : (
              <>
                <FiCheckCircle size={14} /> Confirm Settlement
              </>
            )}
          </ActionButton>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =====================================================================
   MAIN CHECK-IN COMPONENT (Screen #15 — Quick Check-In & Penalty)
   ===================================================================== */
const CheckIn = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [activeRentals, setActiveRentals] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const [damageCharges, setDamageCharges] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  const toastCtx = useContext(ToastContext);
  const showToast = (type, title, message) => {
    if (toastCtx && typeof toastCtx.showToast === 'function') {
      toastCtx.showToast(type, title, message);
    }
  };

  /* ---------- Fetch current active rentals on page load ---------- */
  const fetchActiveRentals = async () => {
    try {
      setInitialLoading(true);
      const res = await axios.get(`${BASE_URL}/bookings`);
      const active = (res.data || []).filter((b) => b.status === 'Active');
      setActiveRentals(active);
    } catch (err) {
      console.error('Error fetching active rentals:', err);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveRentals();
  }, []);

  /* ---------- Search ---------- */
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery) return;
    setSearching(true);
    setError('');
    setSelectedBooking(null);
    setResult(null);
    setSearchResults([]);

    try {
      const response = await axios.get(`${BASE_URL}/bookings/search?query=${encodeURIComponent(searchQuery)}`);
      setSearchResults(response.data);
      if (response.data.length === 0) {
        setError('No active bookings found for this query.');
        showToast('error', 'Not Found', 'No active bookings match your search.');
      } else {
        showToast('success', 'Bookings Found', `${response.data.length} active booking(s) found.`);
      }
    } catch (err) {
      setError('Search failed. Please try again.');
      showToast('error', 'Search Failed', 'Could not search bookings. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  /* ---------- Select booking ---------- */
  const handleSelectBooking = (booking) => {
    setSelectedBooking(booking);
    setSearchResults([]);
    setDamageCharges('');
    setResult(null);
    setError('');
    showToast('info', 'Booking Selected', `${booking.bookingId} ready for return processing.`);
  };

  /* ---------- Live settlement preview (frontend calculation) ---------- */
  const getLiveSettlement = (booking, damage) => {
    const status = getReturnStatus(booking.endDate);
    const overdueDays = status.days;
    const dailyRate = booking.equipmentId?.dailyRate || 0;
    const lateFee = overdueDays * dailyRate;
    const deposit = booking.securityDeposit || 5000;
    const damageCost = Number(damage) || 0;
    const netRefund = deposit - lateFee - damageCost;
    return { overdueDays, lateFee, damage: damageCost, deposit, netRefund };
  };

  /* ---------- Open settlement confirmation modal (Screen #19) ---------- */
  const openSettlementModal = () => {
    if (!selectedBooking) return;
    setConfirmModalOpen(true);
  };

  /* ---------- Process Check-In (after modal confirm) ---------- */
  const handleCheckIn = async () => {
    setLoading(true);
    setProcessing(true);
    setError('');

    try {
      const response = await axios.put(`${BASE_URL}/bookings/${selectedBooking._id}/check-in`, {
        damageCharges: Number(damageCharges) || 0,
      });
      setResult(response.data.data);
      setSelectedBooking(null);
      setConfirmModalOpen(false);
      showToast('success', 'Check-In Complete', 'Equipment returned and settlement finalized.');
      fetchActiveRentals();
    } catch (err) {
      const msg = err.response?.data?.message || 'Check-In failed.';
      setError(msg);
      showToast('error', 'Check-In Failed', msg);
    } finally {
      setLoading(false);
      setProcessing(false);
    }
  };

  /* ---------- Cancel settlement modal ---------- */
  const cancelSettlement = () => {
    setConfirmModalOpen(false);
  };

  /* ---------- Which list to show ---------- */
  const listToShow = searchResults.length > 0 ? searchResults : activeRentals;
  const isSearchMode = searchResults.length > 0;

  return (
    <div className="text-white max-w-6xl mx-auto" style={{ animation: 'ckFadeIn 0.4s ease-out' }}>
      <CheckInStyles />

      {/* NOTE: PageBlurOverlay + Modal දෙකම දැන් PORTAL render වෙනවා (body එකට) —
          මෙතන conditional render කරන්නේ අනවශ්‍ය නෑ. Conditions:
            • confirmModalOpen && <PageBlurOverlay/>'          → PageBlurOverlay ඇතුළේම
            • confirmModalOpen && selectedBooking && <Modal/>  → CheckInSettlementModal ඇතුළේම
          මේ components තුළා පාලේ portal වලින් mounted වෙනවා නිසා
          AdminLayout එකේ sidebar (z-20) + main (z-10) දෙකටම blur එක උඩින් යනවා. */}

      {confirmModalOpen && <PageBlurOverlay />}

      {/* ============ Cursive Welcome Header ============ */}
      <div className="mb-10" style={{ animation: 'ckSlideUp 0.5s ease-out' }}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">
                Returns &amp; Penalties
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">Quick</h1>
              <span
                className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                           drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]"
              >
                Check-In
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-2">Process equipment returns and calculate final settlements.</p>
          </div>
        </div>
      </div>

      {/* ============ Search Bar ============ */}
      <div className="mb-8" style={{ animation: 'ckRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.15s backwards' }}>
        <form onSubmit={handleSearch} className="flex gap-3 max-w-3xl">
          <div className="relative flex-1">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#131313] border border-[#2a2a2a] rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
              placeholder="Enter Booking ID or Customer Phone Number..."
              required
            />
          </div>
          <ActionButton type="submit" size="xl" disabled={searching}>
            {searching ? (
              <>
                <ButtonSpinner /> Searching...
              </>
            ) : (
              <>
                <FiSearch size={15} /> Search
              </>
            )}
          </ActionButton>
          {isSearchMode && (
            <ActionButton
              variant="ghost"
              size="xl"
              onClick={() => {
                setSearchResults([]);
                setSearchQuery('');
                setError('');
              }}
            >
              <FiRotateCcw size={14} /> Clear
            </ActionButton>
          )}
        </form>
        {error && !selectedBooking && (
          <p className="text-[#E5604C] text-sm mt-3 flex items-center gap-2">
            <FiAlertTriangle size={14} /> {error}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ================= LEFT — Active Rentals List ================= */}
        <div className="lg:col-span-2" style={{ animation: 'ckRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.3s backwards' }}>
          <div className="bg-[#131313] border border-[#2a2a2a] rounded-xl flex flex-col max-h-[560px]">
            <div className="p-5 border-b border-[#2a2a2a] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-white">
                {isSearchMode ? 'Search Results' : 'Current Active Rentals'}
              </h3>
              <span className="text-xs text-gray-500 bg-[#1a1a1a] border border-[#2a2a2a] px-3 py-1 rounded-full">
                {listToShow.length} booking{listToShow.length !== 1 ? 's' : ''}
              </span>
            </div>

            {initialLoading ? (
              <div className="flex flex-col items-center justify-center flex-1 py-20 text-gray-500">
                <ButtonSpinner dark={false} size="w-8 h-8" />
                <p className="text-sm mt-4">Loading active rentals...</p>
              </div>
            ) : listToShow.length > 0 ? (
              <div className="ck-scroll-list flex-1 divide-y divide-[#2a2a2a]">
                {listToShow.map((booking) => {
                  const isSelected = selectedBooking?._id === booking._id;
                  return (
                    <div
                      key={booking._id}
                      onClick={() => handleSelectBooking(booking)}
                      className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 cursor-pointer transition-colors duration-200 ${
                        isSelected
                          ? 'bg-[#43B062]/5 border-l-2 border-l-[#43B062]'
                          : 'border-l-2 border-l-transparent hover:bg-[#1a1a1a]'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-bold font-mono text-sm">{booking.bookingId}</p>
                        <p className="text-gray-400 text-xs mt-0.5 truncate">
                          {booking.customerId?.name} • {booking.equipmentId?.name}
                        </p>
                      </div>

                      <div className="text-xs text-gray-400 whitespace-nowrap sm:w-24">
                        {new Date(booking.endDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>

                      <ReturnStatusBadge endDate={booking.endDate} />

                      <div className="sm:w-24 sm:text-right">
                        <span
                          className={`inline-block text-xs font-bold px-4 py-1.5 rounded-lg border transition-colors duration-200 ${
                            isSelected
                              ? 'bg-[#43B062] border-[#43B062] text-black'
                              : 'border-[#2a2a2a] text-gray-300 hover:border-[#43B062]/60 hover:text-[#43B062]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Select'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center flex-1 py-20 text-gray-500">
                <FiSearch size={36} className="mb-4 opacity-40" />
                <p className="text-sm">Search by Booking ID or Phone Number to start.</p>
                <p className="text-xs text-gray-600 mt-1">
                  {searchQuery
                    ? 'No matches found — try a different query.'
                    : 'Active rentals will appear here automatically.'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ================= RIGHT — Return Settlement Panel ================= */}
        <div style={{ animation: 'ckRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.45s backwards' }}>
          <div className="bg-[#131313] border border-[#2a2a2a] rounded-xl p-6 sticky top-6">
            <h3 className="text-base font-bold text-white mb-4 border-b border-[#2a2a2a] pb-4 flex items-center gap-2">
              <FiDollarSign className="text-[#43B062]" size={16} /> Return Settlement
            </h3>

            {selectedBooking ? (
              (() => {
                const live = getLiveSettlement(selectedBooking, damageCharges);
                return (
                  <div className="space-y-4" style={{ animation: 'ckSlideUp 0.3s ease-out' }}>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Booking ID:</span>
                        <span className="text-white font-semibold font-mono">{selectedBooking.bookingId}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Customer:</span>
                        <span className="text-white">{selectedBooking.customerId?.name}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-gray-400 shrink-0">Equipment:</span>
                        <span className="text-white text-right truncate">{selectedBooking.equipmentId?.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Due Date:</span>
                        <span className={live.overdueDays > 0 ? 'text-[#E5604C] font-semibold' : 'text-white font-semibold'}>
                          {new Date(selectedBooking.endDate).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Security Deposit:</span>
                        <span className="text-white">LKR {live.deposit.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Overdue Days:</span>
                        <span className={live.overdueDays > 0 ? 'text-[#E5604C] font-bold' : 'text-gray-300 font-bold'}>
                          {live.overdueDays}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Late Fee (Rate × Days):</span>
                        <span className={live.lateFee > 0 ? 'text-[#E5604C] font-bold' : 'text-gray-300 font-bold'}>
                          LKR {live.lateFee.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#2a2a2a]">
                      <label className="block text-gray-400 text-xs mb-2">Damage Charges (LKR)</label>
                      <input
                        type="number"
                        value={damageCharges}
                        onChange={(e) => setDamageCharges(e.target.value)}
                        className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                        placeholder="Enter 0 if no damage"
                        min="0"
                      />
                    </div>

                    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-4">
                      <div className="flex justify-between items-baseline">
                        <span className="text-white font-bold text-sm">Net Refund:</span>
                        <span
                          className={`font-bold text-xl ${live.netRefund >= 0 ? 'text-[#43B062]' : 'text-[#E5604C]'}`}
                          style={{ animation: 'ckCountUp 0.3s ease-out' }}
                        >
                          LKR {live.netRefund >= 0 ? '' : '-'}
                          {Math.abs(live.netRefund).toLocaleString()}
                        </span>
                      </div>
                      {live.netRefund < 0 && (
                        <p className="text-[#E5604C] text-xs mt-1 text-right">
                          (Customer Owes LKR {Math.abs(live.netRefund).toLocaleString()})
                        </p>
                      )}
                    </div>

                    <BigActionButton onClick={openSettlementModal} disabled={loading}>
                      {loading ? (
                        <>
                          <ButtonSpinner /> Processing...
                        </>
                      ) : (
                        <>
                          <FiCheckCircle size={16} /> Process Return &amp; Finalize
                        </>
                      )}
                    </BigActionButton>

                    <ActionButton
                      variant="ghost"
                      size="md"
                      fullWidth
                      onClick={() => setSelectedBooking(null)}
                    >
                      Cancel
                    </ActionButton>
                  </div>
                );
              })()
            ) : result ? (
              <div className="text-center space-y-4" style={{ animation: 'ckPopIn 0.35s ease-out' }}>
                <div className="flex justify-center text-[#43B062]">
                  <FiCheckCircle
                    size={52}
                    className="drop-shadow-[0_0_12px_rgba(67,176,98,0.5)]"
                    style={{ animation: 'ckSuccessPop 0.5s ease-out' }}
                  />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-[#43B062]">Return Complete!</h4>
                  <p className="text-gray-500 text-xs mt-1">Equipment returned to available stock.</p>
                </div>
                <div className="bg-[#1a1a1a] border border-[#2a2a2a] p-4 rounded-lg text-sm space-y-2 text-left">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Overdue Days:</span>
                    <span className="text-[#E5604C] font-bold">{result.overdueDays}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Late Fee:</span>
                    <span className="text-[#E5604C] font-bold">LKR {result.lateFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Damage:</span>
                    <span className="text-[#E5604C] font-bold">LKR {(result.damage || 0).toLocaleString()}</span>
                  </div>
                  <div className="border-t border-[#2a2a2a] pt-2 mt-2 flex justify-between items-baseline">
                    <span className="text-white font-bold">Net Refund:</span>
                    {result.netRefund >= 0 ? (
                      <span className="text-[#43B062] font-bold text-lg">LKR {result.netRefund.toLocaleString()}</span>
                    ) : (
                      <span className="text-[#E5604C] font-bold text-lg">LKR {result.netRefund.toLocaleString()}</span>
                    )}
                  </div>
                  {result.netRefund < 0 && (
                    <p className="text-[#E5604C] text-xs text-right">
                      (Customer Owes LKR {Math.abs(result.netRefund).toLocaleString()})
                    </p>
                  )}
                </div>
                <BigActionButton onClick={() => setResult(null)}>
                  <FiCornerDownLeft size={15} /> Process Another Return
                </BigActionButton>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                <FiPackage size={32} className="mb-3 opacity-40" />
                <p className="text-sm text-center px-4">Select a booking from the left to process return.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ Screen #19 — Settlement Confirmation Modal ============
          Modal එක ඇතුළේම PORTAL වලින් render වෙනවා —
          එනිසා මෙතන දැනටමත් portal-mount වී ඇති component එක condition eken
          mount/unmount කරන්න පුළුවන් (clean animation lifecycle එකට). */}
      {confirmModalOpen && selectedBooking && (
        <CheckInSettlementModal
          booking={selectedBooking}
          settlement={getLiveSettlement(selectedBooking, damageCharges)}
          onConfirm={handleCheckIn}
          onCancel={cancelSettlement}
          processing={processing}
        />
      )}
    </div>
  );
};

export default CheckIn;