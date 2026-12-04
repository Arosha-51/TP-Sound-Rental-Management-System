import { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import ToastContext from '../context/ToastContext';
import Loader from '../components/Loader';
import {
  FiUser, FiInfo, FiArrowRight, FiCalendar, FiShield,
  FiCheckCircle, FiAlertCircle, FiX, FiLoader, FiPhone
} from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

// Image Imports
import maxtoneDrumKit from '../assets/Gear_Maxtone_Drum_Kit.jpg';
import blackLesPaul from '../assets/Gear_Black_LesPaul_Guitar.jpg';
import korgMixer from '../assets/Gear_KORG_KMX8_Mixer.jpg';
import redBass from '../assets/Gear_Red_Bass_Guitar.jpg';
import chromeFlyingV from '../assets/Gear_Chrome_FlyingV_Guitar.jpg';
import washburnYellow from '../assets/Gear_Washburn_Yellow_Guitar.jpg';
import yamahaKeyboard from '../assets/Gear_Yamaha_Keyboards.jpg';
import samsonMixer from '../assets/Gear_Samson_MIX10_Mixer.jpg';

const imageMap = {
  'KORG KMX-8 Audio Mixer': korgMixer,
  'Black Les Paul Style Electric Guitar': blackLesPaul,
  'Washburn Electric Guitar': washburnYellow,
  'Chrome Flying V Electric Guitar': chromeFlyingV,
  'Maxtone Acoustic Drum Kit': maxtoneDrumKit,
  'Yamaha Electronic Keyboard': yamahaKeyboard,
  'Samson MIX-10 Audio Mixer': samsonMixer,
  'Red Sunburst Electric Bass Guitar': redBass,
};

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1000&auto=format&fit=crop';
const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

// ===== ROUTE CONFIG =====

// Route of the My Bookings / Track Booking page used by the success overlay.
const MY_BOOKINGS_PATH = '/track';

// ===== IMAGE HELPER =====

// Resolves the image shown for an item. Same source logic is used on the
// details page and in the success overlay so both views stay consistent.
const getMainImage = (eq) => eq?.imageUrl || imageMap[eq?.name] || DEFAULT_IMAGE;

// ===== GLOBAL KEYFRAMES =====
// Injects shared keyframes for the success overlay, toast stacking fix, and
// scroll reveal animations. Guarded so the style tag is only added once.
if (typeof document !== 'undefined' && !document.getElementById('tp-booking-anim-styles')) {
  const style = document.createElement('style');
  style.id = 'tp-booking-anim-styles';
  style.innerHTML = `
    @keyframes tpPopIn {
      0%   { transform: scale(0.3); opacity: 0; }
      60%  { transform: scale(1.12); opacity: 1; }
      100% { transform: scale(1); opacity: 1; }
    }
    @keyframes tpFadeUp {
      0%   { transform: translateY(24px); opacity: 0; }
      100% { transform: translateY(0); opacity: 1; }
    }
    @keyframes tpFadeDown {
      0%   { transform: translateY(-16px); opacity: 0; }
      100% { transform: translateY(0); opacity: 1; }
    }
    @keyframes tpOverlayIn {
      0%   { opacity: 0; }
      100% { opacity: 1; }
    }
    @keyframes tpGlowPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(67,176,98,0.35); }
      50%      { box-shadow: 0 0 24px 6px rgba(67,176,98,0.25); }
    }
    /* Keep toasts above the success overlay so they are not hidden by the blur. */
    .toast-fix { z-index: 9999999 !important; }
    .toast-fix > div { z-index: 9999999 !important; }

    /* ===== Reveal Animations ===== */
    .reveal {
      opacity: 0;
      transform: translateY(30px);
      transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }
    .reveal.active {
      opacity: 1;
      transform: translateY(0);
    }
    .reveal.delay-100 { transition-delay: 0.1s; }
    .reveal.delay-200 { transition-delay: 0.2s; }
    .reveal.delay-300 { transition-delay: 0.3s; }
    /* Dedicated zoom-in reveal for the product image block. */
    .reveal-img {
      opacity: 0;
      transform: translateY(30px) scale(0.96);
      transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }
    .reveal-img.active {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  `;
  document.head.appendChild(style);
}

// ===== ACTION BUTTON =====
// Self-contained replacement for the shared NeonButton: adds a hover shine
// sweep, click ripples, and consistent neon-green hover/press transitions.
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
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100';

  // Spawns a click ripple centered on the pointer position, then removes it
  // after the animation finishes.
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
      {/* Hover shine sweep */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {/* Click ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

// ===== SUCCESS OVERLAY =====
// Fullscreen confirmation popup portaled to <body>. Shows the same equipment
// photo as the booking page, a booking summary, and navigation actions.
// Light dimming plus blur keeps focus on the dialog. Acts as a modal dialog
// with aria attributes. Action buttons route to My Bookings or back to catalog.
function BookingSuccessOverlay({ data, imageUrl, onMyBookings, onRentMore }) {
  // Secondary "Rent More Gear" button with its own hover and ripple handling.
  const [rentRipples, setRentRipples] = useState([]);
  const rentBtnCls =
    'relative overflow-hidden group/rent bg-transparent text-white border border-[#2a2a2a] font-medium ' +
    'px-6 py-2.5 rounded-lg text-sm cursor-pointer select-none ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:border-[#43B062] hover:bg-[#43B062]/10 hover:text-[#43B062] ' +
    'hover:-translate-y-1 hover:scale-[1.02] hover:shadow-[0_10px_20px_-8px_rgba(67,176,98,0.4)] ' +
    'active:scale-[0.96] active:duration-75 ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]';

  const handleRentClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRentRipples((r) => [...r, ripple]);
    setTimeout(() => setRentRipples((r) => r.filter((item) => item.id !== ripple.id)), 600);
    onRentMore();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Booking confirmed"
      style={{ animation: 'tpOverlayIn 0.35s ease-out both' }}
    >
      <div
        className="max-w-lg w-full bg-[#131313] border border-[#43B062]/40 rounded-2xl p-7 md:p-10 text-center shadow-2xl shadow-black/60 max-h-[92vh] overflow-y-auto"
        style={{ animation: 'tpFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both' }}
      >
        {/* ===== EQUIPMENT PHOTO ===== */}
        {/* Round photo badge with a delayed glow pulse; the green check pops
            in overlapping the edge to signal confirmation. */}
        <div
          className="relative w-28 h-28 mx-auto mb-6"
          style={{ animation: 'tpPopIn 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s both' }}
        >
          <div
            className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#43B062]/50 shadow-[0_0_30px_rgba(67,176,98,0.25)] bg-[#1a1a1a]"
            style={{ animation: 'tpGlowPulse 2.5s ease-in-out 0.8s infinite' }}
          >
            <img
              src={imageUrl}
              alt={data.equipmentName}
              className="w-full h-full object-cover object-center"
              onError={(e) => { e.currentTarget.src = DEFAULT_IMAGE; }}
            />
          </div>
          {/* Check badge overlapping the photo */}
          <div
            className="absolute -bottom-1 -right-1 w-11 h-11 rounded-full bg-[#43B062] flex items-center justify-center border-4 border-[#131313] shadow-lg"
            style={{ animation: 'tpPopIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.5s both' }}
          >
            <FiCheckCircle className="text-black" size={20} />
          </div>
        </div>

        {/* ===== TITLE ===== */}
        <h2
          className="text-2xl md:text-3xl font-serif font-normal text-white mb-2"
          style={{ animation: 'tpFadeDown 0.5s ease-out 0.55s both' }}
        >
          Booking Requested!
        </h2>
        <p
          className="text-gray-400 text-sm mb-7"
          style={{ animation: 'tpFadeUp 0.5s ease-out 0.65s both' }}
        >
          Your request has been sent to the proprietor for approval. You'll be notified once it's confirmed.
        </p>

        {/* ===== SUMMARY CARD ===== */}
        <div
          className="bg-[#0f0f0f] border border-[#2a2a2a] rounded-xl p-5 text-left space-y-3.5 mb-7"
          style={{ animation: 'tpFadeUp 0.5s ease-out 0.75s both' }}
        >
          <div className="flex justify-between items-center gap-3">
            <span className="text-gray-500 text-[11px] tracking-wider uppercase shrink-0">Booking ID</span>
            <span className="text-[#43B062] font-bold font-mono text-sm truncate">#{data.id}</span>
          </div>
          <div className="flex justify-between items-center gap-3">
            <span className="text-gray-500 text-[11px] tracking-wider uppercase shrink-0">Equipment</span>
            <span className="text-white text-sm font-medium truncate max-w-[60%]">{data.equipmentName}</span>
          </div>
          <div className="flex justify-between items-center gap-3">
            <span className="text-gray-500 text-[11px] tracking-wider uppercase shrink-0">Dates</span>
            <span className="text-white text-sm">{data.dates}</span>
          </div>
          <div className="flex justify-between items-center gap-3 pt-3.5 border-t border-[#2a2a2a]">
            <span className="text-gray-500 text-[11px] tracking-wider uppercase shrink-0">Total (incl. deposit)</span>
            <span className="text-[#43B062] font-bold text-lg">LKR {data.amount.toLocaleString()}</span>
          </div>
        </div>

        {/* ===== ACTIONS ===== */}
        <div
          className="flex flex-col sm:flex-row gap-3 justify-center"
          style={{ animation: 'tpFadeUp 0.5s ease-out 0.9s both' }}
        >
          {/* Navigates to the My Bookings page (MY_BOOKINGS_PATH -> /track) */}
          <ActionButton onClick={onMyBookings}>
            View My Bookings <FiArrowRight size={16} />
          </ActionButton>

          {/* "Rent More Gear" with hover lift, press feedback, and ripples */}
          <button onClick={handleRentClick} className={rentBtnCls}>
            {/* Hover shine sweep */}
            <span className="absolute inset-0 pointer-events-none">
              <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-[#43B062]/20 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/rent:translate-x-[350%]"></span>
            </span>
            {/* Click ripples */}
            {rentRipples.map((r) => (
              <span
                key={r.id}
                className="absolute rounded-full bg-[#43B062]/25 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
                style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
              ></span>
            ))}
            <span className="relative z-10">Rent More Gear</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ===== BOOKING FORM PAGE =====
// Lets a customer reserve a catalog item: pre-fills dates/equipment from the
// details page (via router state) or fetches equipment by URL param, validates
// dates, computes the total fee with deposit, and posts the booking to the API.
// A fullscreen success overlay is shown after a successful submission.
function BookingForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useContext(ToastContext);

  // Dates and equipment may arrive via router state from the details page.
  const { startDate: passedStartDate, endDate: passedEndDate, equipment: passedEquipment } = location.state || {};

  const [formData, setFormData] = useState({
    customerId: user?._id || '',
    equipmentId: id || (passedEquipment ? passedEquipment._id : ''),
    startDate: passedStartDate || '',
    endDate: passedEndDate || '',
    notes: '',
  });

  const [equipment, setEquipment] = useState(passedEquipment || null);
  const [pageLoading, setPageLoading] = useState(!!id && !passedEquipment);
  const [totalFee, setTotalFee] = useState(0);
  const [days, setDays] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [bookingSuccess, setBookingSuccess] = useState(null);

  // Scroll reset on entry: navigating here may carry over the previous page's
  // scroll position. If the page loads already scrolled, reveal elements above
  // the viewport never intersect, so we always start from the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, location.state]);

  // ===== EQUIPMENT FETCH =====
  // Fetches the selected item when arriving by URL param without router
  // state. Skips fetches for already loaded items or invalid mongo IDs.
  useEffect(() => {
    const fetchEquipment = async () => {
      if (!formData.equipmentId) return;
      if (!/^[0-9a-fA-F]{24}$/.test(formData.equipmentId)) return;
      if (equipment && equipment._id === formData.equipmentId) return;

      setPageLoading(true);
      try {
        const response = await axios.get(`${API_URL}/equipment/${formData.equipmentId}`);
        setEquipment(response.data);
      } catch (error) {
        showToast('error', 'Load Failed', 'Failed to load equipment details.');
        setEquipment(null);
      } finally {
        setPageLoading(false);
      }
    };
    fetchEquipment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.equipmentId]);

  // ===== PRICE & DATE VALIDATION =====
  // Rejects past start dates and end dates before start dates, then computes
  // rental days, daily rate subtotal, and total including security deposit.
  useEffect(() => {
    let newErrors = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (formData.startDate && new Date(formData.startDate) < today) {
      newErrors.startDate = 'Start date cannot be a past date.';
    }
    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      if (end < start) newErrors.endDate = 'End date cannot be before Start date.';
    }
    setErrors(newErrors);

    if (formData.startDate && formData.endDate && equipment && Object.keys(newErrors).length === 0) {
      // Inclusive length, minimum one day.
      const calculatedDays = Math.ceil(Math.abs(new Date(formData.endDate) - new Date(formData.startDate)) / (1000 * 60 * 60 * 24)) || 1;
      const deposit = equipment.securityDeposit || 5000;
      setDays(calculatedDays);
      setTotalFee(equipment.dailyRate * calculatedDays + deposit);
    } else {
      setDays(0);
      setTotalFee(0);
    }
  }, [formData.startDate, formData.endDate, equipment]);

  // ===== REVEAL ANIMATIONS =====
  // Activates scroll-reveal transitions via IntersectionObserver. Elements
  // already above the viewport on entry are activated immediately as a safety
  // net, in case the scroll reset did not take effect.
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal, .reveal-img');

    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('active'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          // Activate elements that are visible, or already scrolled past above.
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            entry.target.classList.add('active');
          }
        });
      },
      { threshold: 0.1 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pageLoading, equipment, bookingSuccess]);

  // ===== SCROLL LOCK =====
  // Prevents background scrolling while the success overlay is open.
  // Restores the previous overflow state when the overlay unmounts.
  useEffect(() => {
    if (bookingSuccess) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [bookingSuccess]);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  // ===== SUBMIT =====
  // Client-side checks (terms accepted, logged in, dates present), then posts
  // the booking. On success opens the confirmation overlay and resets scroll;
  // on failure surfaces the backend error (e.g. double-booking) via toast.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreeTerms) {
      showToast('error', 'Terms Not Accepted', 'Please agree to the Terms & Conditions to continue.');
      return;
    }
    if (!user?._id) {
      showToast('error', 'Login Required', 'Please log in to complete your booking.');
      return;
    }

    let submitErrors = { ...errors };
    if (!formData.startDate) submitErrors.startDate = 'Start date is required.';
    if (!formData.endDate) submitErrors.endDate = 'End date is required.';
    setErrors(submitErrors);
    if (Object.keys(submitErrors).length > 0) {
      showToast('error', 'Missing Information', 'Please select your rental dates.');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/bookings`, formData);
      setBookingSuccess({
        id: response.data.bookingId || response.data._id || 'TP-2026-XXX',
        equipmentName: equipment.name,
        dates: `${new Date(formData.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(formData.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
        amount: totalFee,
      });
      showToast('success', 'Booking Requested!', 'Please wait for the proprietor approval.');
      window.scrollTo(0, 0);
    } catch (error) {
      // Double-booking and other backend validation errors arrive via message.
      const errorMsg = error.response?.data?.message || 'Booking failed. Please try again.';
      showToast('error', 'Booking Failed', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Min date for inputs: today, ISO string.
  const todayStr = new Date().toISOString().split('T')[0];

  /* Full page loading state handled by the shared Loader component. */
  if (pageLoading) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col">
        <Navbar />
        <div className="flex-grow flex items-center justify-center">
          <Loader size="lg" text="Loading booking form" full />
        </div>
        <Footer />
      </div>
    );
  }

  /* Shown when the item cannot be resolved via param or state. */
  if (!equipment) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col">
        <Navbar />
        <div className="flex-grow flex flex-col items-center justify-center text-center px-6">
          <FiAlertCircle size={48} className="text-red-400 mb-4" />
          <h2 className="text-2xl font-serif mb-2">Equipment Not Found</h2>
          <p className="text-gray-400 mb-6">This item may have been removed or the link is invalid.</p>
          <ActionButton onClick={() => navigate('/catalog')}>
            Back to Catalog <FiArrowRight size={16} />
          </ActionButton>
        </div>
        <Footer />
      </div>
    );
  }

  // ===== MODAL CONTENT =====
  // Data-driven modal definitions rendered in the shared modal shell below.
  const modalData = {
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Please review and accept our terms to continue.',
      content: (
        <div className="space-y-6 text-gray-300 text-sm leading-relaxed">
          <div><h4 className="text-white font-semibold text-base mb-2">1. Equipment Use</h4><p>You agree to use any rented or accessed equipment strictly for its intended purpose and in accordance with our user guides. Any misuse or unauthorized modification is strictly prohibited.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">2. Late Returns & Fees</h4><p>Items must be returned by the agreed-upon date and time specified in your contract. Late returns will incur an additional charge calculated based on the daily rental rate and will be deducted from the security deposit.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">3. Limitation of Liability</h4><p>To the maximum extent permitted by law, T.P. Sound & Musical Gear Rentals is not liable for any indirect, incidental, special, or consequential damages arising from the use of our equipment.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">4. Damage & Deposit</h4><p>Any damage will be assessed upon return. Repair or replacement costs will be deducted from your security deposit. If the cost exceeds the deposit, you will be billed for the difference.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">5. Cancellation</h4><p>Bookings may be cancelled up to 24 hours before the start date without penalty. Later cancellations may forfeit a portion of the security deposit.</p></div>
        </div>
      ),
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How we collect and protect your data.',
      content: (
        <div className="space-y-6 text-gray-300 text-sm leading-relaxed">
          <div><h4 className="text-white font-semibold text-base mb-2">1. Data Collection</h4><p>We collect only the information required to process your rental — your name, contact details, and booking history.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">2. Data Usage</h4><p>Your information is used solely for booking management, contract generation, and communication about your rentals. We never sell your data to third parties.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">3. Security</h4><p>All data is stored securely with encrypted passwords and access is restricted to authorized personnel only.</p></div>
        </div>
      ),
    },
    contact: {
      title: 'Contact Details',
      subtitle: 'Reach us any time during opening hours.',
      content: (
        <div className="space-y-4 text-gray-300 text-sm leading-relaxed">
          <div className="flex items-center gap-3"><FiPhone className="text-[#43B062]" /> <span>+94 77 123 4567</span></div>
          <p className="text-gray-400 text-xs">Mon - Sun, 8:00 AM - 8:00 PM · No. 45, Main Street, Kuruwita</p>
          <p className="text-gray-400 text-xs">Email: bookings@tpsound.lk</p>
        </div>
      ),
    },
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative overflow-hidden">
      <Navbar />

      <div className="pt-32 pb-24 w-full px-6 sm:px-10 lg:px-16 xl:px-20 flex-grow">

        {/* ===== HEADER ===== */}
        <div className="mb-12 reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="h-[1px] w-8 bg-gray-600"></div>
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">Booking</span>
            <div className="h-[1px] w-8 bg-gray-600"></div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-5 mb-4">
            <h1 className="text-4xl md:text-6xl font-serif font-normal text-white tracking-tight leading-none">
              Reserve Your
            </h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none pb-1">
              Gear
            </span>
          </div>

          <p className="text-gray-400 text-sm md:text-base max-w-2xl">
            Pick your dates and submit a booking request — we'll confirm availability shortly.
          </p>
        </div>

        {/* ===== BOOKING FORM ===== */}
        {/* Hidden while the success overlay is open so the form is not shown behind it. */}
        {!bookingSuccess && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">

            {/* ===== EQUIPMENT SUMMARY ===== */}
            {/* Sticky card on desktop; the image keeps its natural aspect ratio
                instead of a fixed crop, so portrait photos are never cut off.
                A max-height prevents very tall images from dominating the card. */}
            <div className="lg:col-span-2 reveal-img">
              <div className="bg-[#131313] border border-[#2a2a2a] rounded-2xl overflow-hidden sticky top-28">
                <div className="relative bg-[#1a1a1a] overflow-hidden flex items-center justify-center max-h-[420px]">
                  <img
                    src={getMainImage(equipment)}
                    alt={equipment.name}
                    className="w-full max-h-[420px] object-contain"
                    onError={(e) => { e.currentTarget.src = DEFAULT_IMAGE; }}
                  />
                  <div className="absolute top-3 right-3">
                    <span className={`px-3 py-1 rounded-md text-xs font-semibold backdrop-blur-md ${equipment.status === 'Available'
                        ? 'bg-[#43B062]/20 text-[#43B062] border border-[#43B062]/50'
                        : 'bg-red-500/20 text-red-400 border border-red-500/50'
                      }`}>
                      {equipment.status}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <p className="text-[#43B062] text-xs font-semibold tracking-wider mb-1">{equipment.category}</p>
                  <h2 className="text-white font-semibold text-xl mb-4">{equipment.name}</h2>

                  <div className="space-y-2 text-sm mb-6">
                    <div className="flex items-center gap-3 text-gray-400">
                      <FiInfo className="text-[#43B062] flex-shrink-0" size={15} />
                      <span>{equipment.brand || 'Premium brand'}</span>
                    </div>
                    <div className="flex items-center gap-3 text-gray-400">
                      <FiShield className="text-[#43B062] flex-shrink-0" size={15} />
                      <span>Security Deposit: LKR {(equipment.securityDeposit || 5000).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#2a2a2a]">
                    <p className="text-gray-500 text-xs tracking-wider uppercase mb-1">Daily Rate</p>
                    <p className="text-[#43B062] font-bold text-2xl">
                      LKR {equipment.dailyRate.toLocaleString()}
                      <span className="text-gray-500 text-sm font-normal"> / day</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ===== FORM PANEL ===== */}
            <div className="lg:col-span-3 bg-[#131313] border border-[#2a2a2a] rounded-2xl p-6 md:p-8 reveal delay-100">
              <form onSubmit={handleSubmit} className="space-y-6">

                {/* ===== RENTER INFO ===== */}
                {/* Read-only fields prefilled from the authenticated user. */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">
                      <FiUser className="inline mr-1.5 -mt-0.5" size={13} /> Renter Name
                    </label>
                    <input
                      type="text"
                      value={user?.name || 'Guest User'}
                      disabled
                      className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-gray-500 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">
                      <FiUser className="inline mr-1.5 -mt-0.5" size={13} /> Email
                    </label>
                    <input
                      type="email"
                      value={user?.email || 'Not logged in'}
                      disabled
                      className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-gray-500 cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* ===== DATE PICKERS ===== */}
                {/* End date min bound follows the chosen start date; errors show inline. */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">
                      <FiCalendar className="inline mr-1.5 -mt-0.5" size={13} /> Start Date *
                    </label>
                    <input
                      type="date"
                      name="startDate"
                      value={formData.startDate}
                      min={todayStr}
                      onChange={handleChange}
                      className={`w-full bg-[#131313] border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#43B062] transition-colors duration-300 ${errors.startDate ? 'border-red-500/60' : 'border-[#2a2a2a]'
                        }`}
                    />
                    {errors.startDate && (
                      <p className="text-red-400 text-xs mt-1.5 flex items-center gap-1">
                        <FiAlertCircle size={12} /> {errors.startDate}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">
                      <FiCalendar className="inline mr-1.5 -mt-0.5" size={13} /> End Date *
                    </label>
                    <input
                      type="date"
                      name="endDate"
                      value={formData.endDate}
                      min={formData.startDate || todayStr}
                      onChange={handleChange}
                      className={`w-full bg-[#131313] border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#43B062] transition-colors duration-300 ${errors.endDate ? 'border-red-500/60' : 'border-[#2a2a2a]'
                        }`}
                    />
                    {errors.endDate && (
                      <p className="text-red-400 text-xs mt-1.5 flex items-center gap-1">
                        <FiAlertCircle size={12} /> {errors.endDate}
                      </p>
                    )}
                  </div>
                </div>

                {/* ===== NOTES ===== */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 tracking-wide">Notes (optional)</label>
                  <textarea
                    name="notes"
                    rows="3"
                    placeholder="Any special requirements, delivery needs, or questions..."
                    value={formData.notes}
                    onChange={handleChange}
                    className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] transition-colors duration-300 resize-none"
                  />
                </div>

                {/* ===== PRICE SUMMARY ===== */}
                {/* Rendered only once both dates are valid; line items mirror the backend total. */}
                {days > 0 && (
                  <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl p-5 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">LKR {equipment.dailyRate.toLocaleString()} × {days} day{days > 1 ? 's' : ''}</span>
                      <span className="text-white">LKR {(equipment.dailyRate * days).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Security Deposit (refundable)</span>
                      <span className="text-white">LKR {(equipment.securityDeposit || 5000).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between pt-3 border-t border-[#2a2a2a]">
                      <span className="text-white font-semibold">Total Payable</span>
                      <span className="text-[#43B062] font-bold text-lg">LKR {totalFee.toLocaleString()}</span>
                    </div>
                  </div>
                )}

                {/* ===== TERMS CHECKBOX ===== */}
                <label className="flex items-start gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#43B062] cursor-pointer"
                  />
                  <span className="text-gray-400 text-sm leading-relaxed">
                    I agree to the{' '}
                    <button type="button" onClick={() => setActiveModal('terms')} className="text-[#43B062] underline underline-offset-2 hover:text-[#369a50]">Terms & Conditions</button>
                    {' '}and{' '}
                    <button type="button" onClick={() => setActiveModal('privacy')} className="text-[#43B062] underline underline-offset-2 hover:text-[#369a50]">Privacy Policy</button>.
                  </span>
                </label>

                {/* Submit via ActionButton, which doubles as the loading state. */}
                <ActionButton type="submit" disabled={loading} className="py-3 text-base w-full sm:w-auto">
                  {loading ? (
                    <>
                      <FiLoader className="tp-spin" size={16} /> Submitting...
                    </>
                  ) : (
                    <>
                      Confirm Booking <FiArrowRight size={16} className="group-hover/btn:translate-x-1 transition-transform" />
                    </>
                  )}
                </ActionButton>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* ===== SUCCESS POPUP ===== */}
      {/* Portaled overlay reusing the booking page's equipment image. */}
      {bookingSuccess && (
        <BookingSuccessOverlay
          data={bookingSuccess}
          imageUrl={getMainImage(equipment)}
          onMyBookings={() => navigate(MY_BOOKINGS_PATH)}
          onRentMore={() => navigate('/catalog')}
        />
      )}

      {/* ===== MODAL SHELL ===== */}
      {/* Single shared modal container for terms, privacy, and contact content.
          Clicking the backdrop closes; content clicks are isolated with stopPropagation. */}
      {activeModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-[#131313] border border-[#2a2a2a] rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start p-6 pb-4 border-b border-[#2a2a2a]">
              <div>
                <h3 className="text-xl font-serif text-white">{modalData[activeModal].title}</h3>
                <p className="text-gray-500 text-xs mt-1">{modalData[activeModal].subtitle}</p>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-gray-500 hover:text-white transition-colors p-1 cursor-pointer"
              >
                <FiX size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">{modalData[activeModal].content}</div>
            <div className="p-6 pt-4 border-t border-[#2a2a2a]">
              <ActionButton onClick={() => setActiveModal(null)} full>
                Understood
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default BookingForm;