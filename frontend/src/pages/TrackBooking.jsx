import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  FiDownload,
  FiEye,
  FiSearch,
  FiX,
  FiXCircle,
  FiClock,
  FiCheckCircle,
  FiCalendar,
  FiShield,
  FiFileText,
  FiAlertTriangle, // Cancel confirmation dialog icon
  FiTrash2,       // Cancel button icon
} from 'react-icons/fi';
// Note: react-hot-toast is not used directly — Glass toasts come via useToast()
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';

// ===== LOCAL ACTION BUTTON =====
// Same button as Profile.jsx with variants: 'primary' (green),
// 'ghost' (neutral dark), 'danger' (red outline), 'danger-solid' (solid red).
function ActionButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  full = false,
  variant = 'primary',
  className = '',
  ...props
}) {
  const [ripples, setRipples] = useState([]);

  const variants = {
    primary:
      'bg-[#43B062] text-black hover:bg-[#4dc76f] ' +
      'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#1a1a1a] border border-[#2a2a2a] text-gray-300 hover:text-white hover:border-white/40 ' +
      'shadow-none hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)]',
    danger:
      'bg-red-500/10 border border-red-500/40 text-red-400 hover:bg-red-500 hover:text-white hover:border-red-500 ' +
      'shadow-none hover:shadow-[0_12px_28px_-8px_rgba(239,68,68,0.5)]',
    'danger-solid':
      'bg-red-500 text-white hover:bg-red-600 ' +
      'shadow-[0_4px_14px_-4px_rgba(239,68,68,0.5)] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(239,68,68,0.65)]',
  };

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-medium rounded-lg px-5 py-2.5 text-sm cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:shadow-none';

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
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {/* Hover shine sweep (solid variants only) */}
      {variant === 'primary' || variant === 'danger-solid' ? (
        <span className="absolute inset-0 pointer-events-none">
          <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
        </span>
      ) : null}
      {/* Click ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-current/30 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

// ===== EQUIPMENT IMAGE FALLBACKS =====
// Local images mapped by equipment name; used when the item has no imageUrl.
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

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1000&auto=format&fit=crop';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

// ===== STATIC REVEAL DELAY CLASSES =====
// Tailwind JIT purges dynamically built class names, so these stay as
// literal strings and get cycled with index % 4.
const REVEAL_DELAY_CLASSES = ['delay-100', 'delay-200', 'delay-300', 'delay-400'];

// ===== TOKEN HELPER =====
// Reads the 'token' key first, then falls back to the 'userInfo' object —
// older sessions may still store the token inside it.
const getStoredToken = () => {
  const direct = localStorage.getItem('token');
  if (direct) return direct;

  try {
    const storedUser = JSON.parse(localStorage.getItem('userInfo') || 'null');
    return storedUser?.token || null;
  } catch {
    return null;
  }
};

const TrackBooking = () => {
  const { success, error, info } = useToast() || {};
  const auth = useAuth();
  const { user } = auth || {};

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('All Bookings');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  // Cancel booking state (FR-06) plus a busy flag for the confirm dialog
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // ===== FETCH BOOKINGS =====
  // Loads the logged-in customer's bookings from the JWT-protected
  // /bookings/my endpoint once on mount.
  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const token = getStoredToken();

        const response = await axios.get(`${API_URL}/bookings/my`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        setBookings(response.data);
      } catch (err) {
        console.error('Error loading bookings:', err);
        error?.('Load Failed', 'Failed to load your bookings. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== SCROLL REVEAL ANIMATIONS =====
  // Marks elements as visible when they enter the viewport. Runs again
  // whenever the rendered list changes (loading, filter, or search).
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('active'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('active');
          }
        });
      },
      { threshold: 0.1 }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [loading, filter, searchTerm]);

  // ===== ESCAPE KEY LAYERING =====
  // Closes only the topmost dialog. Previously, Escape on the cancel
  // modal also closed the details modal behind it; now they behave
  // like proper stacked layers.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;

      if (cancelTarget) {
        if (!cancelling) setCancelTarget(null);
        return; // topmost layer handled — don't touch the modal below
      }

      if (selectedBooking) setSelectedBooking(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBooking, cancelTarget, cancelling]);

  // Locks body scroll while any modal dialog is open
  useEffect(() => {
    const isModalOpen = Boolean(selectedBooking || cancelTarget);
    document.body.style.overflow = isModalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedBooking, cancelTarget]);

  // ===== DOWNLOAD CONTRACT PDF =====
  // Fetches the protected contract endpoint as a blob and triggers a
  // browser download named after the booking ID.
  const handleDownloadPDF = async (id, bookingId) => {
    try {
      setDownloadingId(id);
      info?.('Preparing Contract', 'Your rental contract PDF is being generated...');

      // Contract endpoint is a protected route — always send the token
      const token = getStoredToken();

      const response = await axios.get(`${API_URL}/bookings/${id}/contract`, {
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');

      link.href = url;
      link.setAttribute('download', `Contract-${bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      success?.('Contract Downloaded!', `Rental contract ${bookingId} saved to your device.`);
    } catch (err) {
      console.error('Error downloading contract:', err);
      error?.('Download Failed', 'Could not download the PDF contract. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  // ===== CANCEL BOOKING (FR-06 / UC-13) =====
  // Backend: PUT /api/bookings/:id/cancel (own JWT).
  // Rules: Pending bookings only; ownership enforced server-side;
  // cancelling frees the booking's date range for new reservations.
  const handleCancelBooking = async () => {
    if (!cancelTarget) return;

    try {
      setCancelling(true);

      const token = getStoredToken();

      await axios.put(
        `${API_URL}/bookings/${cancelTarget._id}/cancel`,
        {},
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );

      // Update the list without a page reload
      setBookings((prev) =>
        prev.map((booking) =>
          booking._id === cancelTarget._id
            ? { ...booking, status: 'Cancelled' }
            : booking
        )
      );

      // If the details modal is showing this same booking,
      // update its status live as well
      setSelectedBooking((prev) =>
        prev && prev._id === cancelTarget._id
          ? { ...prev, status: 'Cancelled' }
          : prev
      );

      success?.(
        'Booking Cancelled!',
        `${cancelTarget.bookingId} has been cancelled. The selected dates are now free.`
      );

      setCancelTarget(null);
    } catch (err) {
      console.error('Error cancelling booking:', err);
      // Surfaced from the API: 409 "already Approved", 403 "only your own bookings", etc.
      error?.(
        'Cancel Failed',
        err.response?.data?.message ||
          'Could not cancel this booking. Please try again.'
      );
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  // Safety filter: only show the logged-in customer's bookings client-side too
  const myBookings = user
    ? bookings.filter((booking) => {
        const customerId = booking.customerId?._id || booking.customerId;
        return String(customerId) === String(user._id || user.id);
      })
    : bookings;

  const filteredBookings = myBookings.filter((booking) => {
    const bookingId = booking.bookingId?.toLowerCase() || '';
    const equipmentName = booking.equipmentId?.name?.toLowerCase() || '';
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      bookingId.includes(search) || equipmentName.includes(search);

    let matchesFilter = true;
    if (filter === 'Pending') matchesFilter = booking.status === 'Pending';
    if (filter === 'Approved') {
      matchesFilter =
        booking.status === 'Approved' || booking.status === 'Active';
    }
    if (filter === 'Completed') matchesFilter = booking.status === 'Completed';
    if (filter === 'Rejected') matchesFilter = booking.status === 'Rejected';
    if (filter === 'Cancelled') matchesFilter = booking.status === 'Cancelled';

    return matchesSearch && matchesFilter;
  });

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';

    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const calculateDays = (start, end) => {
    if (!start || !end) return 0;

    const difference = Math.abs(new Date(end) - new Date(start));
    return Math.ceil(difference / (1000 * 60 * 60 * 24)) || 1;
  };

  const getBookingImage = (booking) =>
    booking.equipmentId?.imageUrl ||
    imageMap[booking.equipmentId?.name] ||
    DEFAULT_IMAGE;

  const isDownloadable = (booking) =>
    booking.status === 'Approved' || booking.status === 'Active';

  // Maps a booking status to its badge icon and Tailwind color classes
  const getStatusDetails = (status) => {
    if (status === 'Approved' || status === 'Active') {
      return {
        Icon: FiCheckCircle,
        className: 'bg-green-500/10 text-green-400 border-green-500/20',
      };
    }

    if (status === 'Pending') {
      return {
        Icon: FiClock,
        className: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
      };
    }

    if (status === 'Rejected' || status === 'Cancelled') {
      return {
        Icon: FiXCircle,
        className: 'bg-red-500/10 text-red-400 border-red-500/20',
      };
    }

    return {
      Icon: FiClock,
      className: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    };
  };

  return (
    <div
      className="min-h-screen bg-[#0f0f0f] text-white flex flex-col w-full"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      <Navbar />

      <main className="pt-32 pb-20 w-full px-6 sm:px-12 lg:px-20 flex-grow max-w-7xl mx-auto">
        {/* ===== PAGE HEADING ===== */}
        <div className="mb-10 reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="h-px w-8 bg-gray-600" />
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">
              My Rentals
            </span>
            <div className="h-px w-8 bg-gray-600" />
          </div>

          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-5">
            <h1 className="text-4xl md:text-6xl font-serif font-normal tracking-tight leading-none">
              My
            </h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none pb-1">
              Bookings
            </span>
          </div>

          <p className="text-gray-400 text-sm md:text-base max-w-2xl mt-3">
            Manage your past, current, and upcoming rental requests.
          </p>
        </div>

        {/* ===== FILTER TABS & SEARCH ===== */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8 reveal delay-100">
          <div className="flex gap-2 overflow-x-auto pb-2 w-full lg:w-auto hide-scrollbar">
            {/* Cancelled tab added for the FR-06 cancel feature */}
            {['All Bookings', 'Pending', 'Approved', 'Completed', 'Rejected', 'Cancelled'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-5 py-2 rounded-full whitespace-nowrap text-sm font-medium transition-all duration-300 ${
                  filter === tab
                    ? 'bg-[#43B062] text-black shadow-[0_0_15px_rgba(67,176,98,0.3)]'
                    : 'bg-[#131313] text-gray-300 border border-[#2a2a2a] hover:border-[#43B062] hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80 group">
            <FiSearch
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]"
              size={18}
            />
            <input
              type="text"
              placeholder="Search by Booking ID or equipment..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg pl-12 pr-10 py-2.5 text-sm text-white focus:outline-none focus:border-[#43B062] transition-colors duration-300"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              >
                <FiX size={16} />
              </button>
            )}
          </div>
        </div>

        {/* ===== BOOKING LIST ===== */}
        {loading ? (
          <Loader open={loading} full size="lg" text="Loading your bookings..." />
        ) : filteredBookings.length === 0 ? (
          <div className="text-center py-20 bg-[#131313] border border-[#2a2a2a] rounded-2xl">
            <FiClock size={48} className="mx-auto text-gray-600 mb-4" />
            <h3 className="text-xl text-white font-medium mb-2">
              No bookings found
            </h3>
            <p className="text-gray-500">
              Try adjusting your search or filter.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredBookings.map((booking, index) => {
              const { Icon: StatusIcon, className: statusColor } =
                getStatusDetails(booking.status);

              // Static literal class from the array — no purging issues
              const delayClass = REVEAL_DELAY_CLASSES[index % 4];

              return (
                <article
                  key={booking._id}
                  className={`bg-[#131313] border border-[#2a2a2a] rounded-2xl p-5 flex flex-col md:flex-row items-center gap-6 hover:border-[#43B062]/40 transition-all duration-300 group reveal ${delayClass}`}
                >
                  {/* Clickable equipment image */}
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(booking)}
                    aria-label={`View details for ${booking.equipmentId?.name || 'booking'}`}
                    className="w-full md:w-40 h-32 bg-[#0a0a0a] rounded-xl overflow-hidden flex-shrink-0 relative border border-[#2a2a2a] cursor-pointer"
                  >
                    <img
                      src={getBookingImage(booking)}
                      alt={booking.equipmentId?.name || 'Equipment'}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                    <span className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
                      <FiEye size={22} className="text-[#43B062]" />
                    </span>
                  </button>

                  <div className="flex-1 w-full flex flex-col justify-between py-1">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-3 mb-2 flex-wrap">
                          <p className="text-xs font-mono text-gray-500 bg-[#1a1a1a] border border-[#2a2a2a] px-2 py-1 rounded">
                            ID: {booking.bookingId}
                          </p>
                          <span
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusColor}`}
                          >
                            <StatusIcon size={12} />
                            {booking.status}
                          </span>
                        </div>

                        {/* Clickable equipment title */}
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(booking)}
                          className="text-left text-xl font-bold text-white mb-1 cursor-pointer group-hover:text-[#43B062] hover:underline decoration-[#43B062]/50 underline-offset-4 transition-colors"
                          aria-label={`View details for ${booking.equipmentId?.name || 'booking'}`}
                        >
                          {booking.equipmentId?.name || 'Unknown Equipment'}
                        </button>

                        <p className="text-sm text-gray-400 flex items-center gap-2">
                          <FiClock size={14} />
                          {formatDate(booking.startDate)}
                          <span>—</span>
                          {formatDate(booking.endDate)}
                        </p>
                      </div>

                      <div className="text-left md:text-right">
                        <p className="text-xs text-gray-500 mb-1">Total Amount</p>
                        <p className="text-xl font-black text-[#43B062]">
                          LKR {booking.totalFee?.toLocaleString() || '0'}
                        </p>
                      </div>
                    </div>

                    {/* ===== CARD ACTIONS ===== */}
                    <div className="flex flex-wrap gap-3 mt-auto pt-4 border-t border-[#2a2a2a]">
                      <ActionButton
                        variant="ghost"
                        onClick={() => setSelectedBooking(booking)}
                      >
                        <FiEye size={16} />
                        View Details
                      </ActionButton>

                      {isDownloadable(booking) && (
                        <ActionButton
                          variant="primary"
                          disabled={downloadingId === booking._id}
                          onClick={() =>
                            handleDownloadPDF(booking._id, booking.bookingId)
                          }
                        >
                          <FiDownload size={16} />
                          {downloadingId === booking._id
                            ? 'Downloading...'
                            : 'Download Contract'}
                        </ActionButton>
                      )}

                      {/* Cancel — Pending bookings only (FR-06.1 / UC-13) */}
                      {booking.status === 'Pending' && (
                        <ActionButton
                          variant="danger"
                          onClick={() => setCancelTarget(booking)}
                        >
                          <FiTrash2 size={16} />
                          Cancel Booking
                        </ActionButton>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer />

      {/* ===== BOOKING DETAILS MODAL ===== */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center px-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedBooking(null);
            }
          }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-details-title"
            className="relative bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
          >
            {/* Modal header */}
            <div className="px-6 py-5 border-b border-[#2a2a2a] flex justify-between items-center">
              <div>
                <h2
                  id="booking-details-title"
                  className="text-xl font-semibold text-white tracking-tight"
                >
                  Booking Details
                </h2>
                <p className="text-gray-500 text-xs mt-1 font-mono">
                  ID: {selectedBooking.bookingId}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking details"
                className="bg-[#131313] border border-[#2a2a2a] text-gray-400 hover:text-white hover:border-white/40 p-2 rounded-full transition-all"
              >
                <FiX size={20} />
              </button>
            </div>

            {/* Modal content */}
            <div className="p-6 sm:p-8 overflow-y-auto custom-scrollbar flex-grow">
              {/* ===== EQUIPMENT SUMMARY ===== */}
              <div className="flex flex-col sm:flex-row gap-5 items-center bg-[#131313] p-4 rounded-xl border border-[#2a2a2a] mb-6">
                <img
                  src={getBookingImage(selectedBooking)}
                  alt={selectedBooking.equipmentId?.name || 'Equipment'}
                  className="w-24 h-24 object-cover rounded-xl border border-[#2a2a2a]"
                />
                <div className="text-center sm:text-left">
                  <p className="text-xs text-[#43B062] font-bold uppercase tracking-wider mb-1">
                    {selectedBooking.equipmentId?.category || 'Equipment'}
                  </p>
                  <h3 className="text-xl font-semibold text-white mb-1">
                    {selectedBooking.equipmentId?.name || 'Unknown Equipment'}
                  </h3>
                  <p className="text-gray-500 text-sm font-mono">
                    {selectedBooking.equipmentId?.equipmentCode || ''}
                  </p>
                </div>
              </div>

              {/* ===== STATUS BANNER ===== */}
              <div
                className={`p-4 rounded-xl border mb-6 flex items-center gap-3 ${
                  selectedBooking.status === 'Approved' ||
                  selectedBooking.status === 'Active'
                    ? 'bg-green-500/10 border-green-500/30 text-green-400'
                    : selectedBooking.status === 'Pending'
                      ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
                      : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
              >
                {selectedBooking.status === 'Pending' ? (
                  <FiClock size={24} />
                ) : selectedBooking.status === 'Approved' ||
                  selectedBooking.status === 'Active' ? (
                  <FiCheckCircle size={24} />
                ) : (
                  <FiXCircle size={24} />
                )}

                <div>
                  <p className="font-semibold text-sm">
                    Booking Status: {selectedBooking.status}
                  </p>
                  <p className="text-xs opacity-80 mt-0.5">
                    Last updated:{' '}
                    {formatDate(selectedBooking.updatedAt || new Date())}
                  </p>
                </div>
              </div>

              {/* ===== RENTAL DATES ===== */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-[#131313] p-4 rounded-xl border border-[#2a2a2a]">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                    <FiCalendar size={14} className="text-[#43B062]" />
                    Start Date
                  </div>
                  <p className="text-white font-medium">
                    {formatDate(selectedBooking.startDate)}
                  </p>
                </div>

                <div className="bg-[#131313] p-4 rounded-xl border border-[#2a2a2a]">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                    <FiCalendar size={14} className="text-[#43B062]" />
                    End Date
                  </div>
                  <p className="text-white font-medium">
                    {formatDate(selectedBooking.endDate)}
                  </p>
                </div>
              </div>

              {/* ===== PAYMENT SUMMARY ===== */}
              <div className="bg-[#131313] p-5 rounded-xl border border-[#2a2a2a] mb-6">
                <h4 className="text-sm font-semibold text-gray-300 mb-4 border-b border-[#2a2a2a] pb-2">
                  Payment Summary
                </h4>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between text-gray-400">
                    <span>Daily Rate</span>
                    <span className="text-white">
                      LKR{' '}
                      {selectedBooking.equipmentId?.dailyRate?.toLocaleString() ||
                        'N/A'}
                    </span>
                  </div>

                  <div className="flex justify-between text-gray-400">
                    <span>Duration</span>
                    <span className="text-white">
                      {calculateDays(
                        selectedBooking.startDate,
                        selectedBooking.endDate
                      )}{' '}
                      Days
                    </span>
                  </div>

                  <div className="flex justify-between text-gray-400">
                    <span className="flex items-center gap-1">
                      <FiShield size={14} />
                      Security Deposit
                    </span>
                    <span className="text-white">
                      LKR{' '}
                      {selectedBooking.equipmentId?.securityDeposit?.toLocaleString() ||
                        '5,000'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-[#2a2a2a] mt-2">
                    <span className="text-white font-semibold">Total Amount</span>
                    <span className="text-xl font-black text-[#43B062]">
                      LKR {selectedBooking.totalFee?.toLocaleString() || '0'}
                    </span>
                  </div>
                </div>
              </div>

              {/* ===== OPTIONAL NOTES ===== */}
              {selectedBooking.notes && (
                <div className="bg-[#131313] p-4 rounded-xl border border-[#2a2a2a]">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
                    <FiFileText size={14} className="text-[#43B062]" />
                    Special Requests / Notes
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">
                    {selectedBooking.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Modal actions */}
            <div className="px-6 py-4 border-t border-[#2a2a2a] flex flex-col sm:flex-row gap-3">
              <ActionButton variant="ghost" full onClick={() => setSelectedBooking(null)}>
                Close
              </ActionButton>

              {isDownloadable(selectedBooking) && (
                <ActionButton
                  variant="primary"
                  full
                  disabled={downloadingId === selectedBooking._id}
                  onClick={() =>
                    handleDownloadPDF(
                      selectedBooking._id,
                      selectedBooking.bookingId
                    )
                  }
                >
                  <FiDownload size={18} />
                  {downloadingId === selectedBooking._id
                    ? 'Downloading...'
                    : 'Download PDF Contract'}
                </ActionButton>
              )}

              {/* Cancel — opens the confirmation dialog (Pending only) */}
              {selectedBooking?.status === 'Pending' && (
                <ActionButton
                  variant="danger"
                  full
                  onClick={() => setCancelTarget(selectedBooking)}
                >
                  <FiTrash2 size={18} />
                  Cancel Booking
                </ActionButton>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===== CANCEL CONFIRMATION DIALOG (Screen #20) =====
          "Are you sure?" glass modal, layered above the details modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center px-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !cancelling) {
              setCancelTarget(null);
            }
          }}
        >
          {/* Darker overlay — sits above the details modal, two layers deep */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-confirm-title"
            className="relative bg-[#1a1a1a] border border-red-500/30 rounded-2xl w-full max-w-md shadow-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              {/* Warning icon */}
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-5 shadow-[0_0_20px_-5px_rgba(239,68,68,0.4)]">
                <FiAlertTriangle size={30} className="text-red-400" />
              </div>

              {/* Title & message */}
              <h2
                id="cancel-confirm-title"
                className="text-xl font-semibold text-white mb-2"
              >
                Cancel this booking?
              </h2>
              <p className="text-gray-400 text-sm leading-relaxed mb-2">
                You are about to cancel{' '}
                <span className="font-mono text-[#43B062]">
                  {cancelTarget.bookingId}
                </span>{' '}
                —{' '}
                <span className="text-gray-300 font-medium">
                  {cancelTarget.equipmentId?.name || 'this equipment'}
                </span>
                .
              </p>
              <p className="text-gray-500 text-xs mb-6">
                ({formatDate(cancelTarget.startDate)} —{' '}
                {formatDate(cancelTarget.endDate)})<br />
                This action cannot be undone and the request will be
                permanently withdrawn. The selected dates will be released.
              </p>

              {/* Confirm / dismiss actions */}
              <div className="flex gap-3 w-full">
                <ActionButton
                  variant="ghost"
                  full
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                >
                  Keep Booking
                </ActionButton>

                <ActionButton
                  variant="danger-solid"
                  full
                  disabled={cancelling}
                  onClick={handleCancelBooking}
                >
                  <FiTrash2 size={16} />
                  {cancelling ? 'Cancelling...' : 'Yes, Cancel It'}
                </ActionButton>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default TrackBooking;