import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import {
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiShield,
  FiChevronRight,
  FiChevronLeft,
  FiArrowRight,
  FiAlertCircle,
  FiZoomIn,
  FiZoomOut,
  FiX,
} from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AuthRequiredModal from '../components/AuthRequiredModal';

// Local fallback images per equipment item
import maxtoneDrumKit from '../assets/Gear_Maxtone_Drum_Kit.jpg';
import blackLesPaul from '../assets/Gear_Black_LesPaul_Guitar.jpg';
import korgMixer from '../assets/Gear_KORG_KMX8_Mixer.jpg';
import redBass from '../assets/Gear_Red_Bass_Guitar.jpg';
import chromeFlyingV from '../assets/Gear_Chrome_FlyingV_Guitar.jpg';
import washburnYellow from '../assets/Gear_Washburn_Yellow_Guitar.jpg';
import yamahaKeyboard from '../assets/Gear_Yamaha_Keyboards.jpg';
import samsonMixer from '../assets/Gear_Samson_MIX10_Mixer.jpg';

// Maps equipment names to their local fallback images; used when no imageUrl exists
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

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1000&auto=format&fit=crop';

// Resolves the best available image: backend URL, local fallback by name, then a generic default
const getMainImage = (eq) => eq.imageUrl || imageMap[eq.name] || DEFAULT_IMAGE;

const getTodayString = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
};

// ===== DATE HELPERS =====

// Converts a "YYYY-MM-DD" string into a local Date for safe date-only comparisons
const toDateOnly = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Inclusive overlap check so same-day bookings are treated as valid conflicts
const rangesOverlap = (aStart, aEnd, bStart, bEnd) => {
  return toDateOnly(aStart) <= toDateOnly(bEnd) && toDateOnly(aEnd) >= toDateOnly(bStart);
};

// ===== CATEGORY-SPECIFIC FEATURES =====
// The "What's Included & Features" section shows features that match the
// equipment's category, so a drum kit never displays guitar-only items like
// "fresh strings". Resolution order:
//   1. Backend-provided item.features array (used as-is)
//   2. Keyword match against category/name
//   3. Generic defaults when nothing matches
const FEATURES_BY_CATEGORY = [
  {
    keywords: ['drum', 'percussion'],
    features: [
      'Full drum head set installed',
      'Drum sticks & tuning key included',
      'Hardware & cymbals included',
      'Fully tuned & stage-ready',
    ],
  },
  {
    keywords: ['guitar', 'bass'],
    features: [
      'Fresh strings installed',
      'Deluxe gig bag / hard case included',
      'Instrument cable & strap included',
      'Fully tested & tuned',
    ],
  },
  {
    keywords: ['keyboard', 'synth', 'piano'],
    features: [
      'Power adapter included',
      'Sustain pedal included',
      'Adjustable keyboard stand included',
      'Fully tested & factory reset',
    ],
  },
  {
    keywords: ['mixer', 'pa ', 'pa system', 'audio', 'sound', 'speaker', 'amplifier', 'amp'],
    features: [
      'XLR & TRS cables included',
      'Power supply included',
      'All channels tested & clean',
      'Rack-mount ready hardware',
    ],
  },
];

// Used when the category and name match none of the keyword groups
const DEFAULT_FEATURES = [
  'Fully tested & quality checked',
  'All essential accessories included',
  'Cleaned & sanitized before pickup',
  'Ready for gigs & studio sessions',
];

// Picks the feature list for an item based on the priority order described above
const getFeaturesForItem = (item) => {
  // Backend-provided features take priority
  if (Array.isArray(item?.features) && item.features.length > 0) {
    return item.features.filter(Boolean).slice(0, 4);
  }

  // Otherwise match by category + name keywords
  const haystack = `${item?.category || ''} ${item?.name || ''}`.toLowerCase();
  const matched = FEATURES_BY_CATEGORY.find((group) =>
    group.keywords.some((kw) => haystack.includes(kw))
  );

  return matched ? matched.features : DEFAULT_FEATURES;
};

// ===== GLOBAL KEYFRAMES =====
// Shared animation styles (scroll reveal, hero entrance, pulse indicator),
// injected once and guarded by an id so re-renders never duplicate them
if (typeof document !== 'undefined' && !document.getElementById('tp-itemdetails-anim-styles')) {
  const style = document.createElement('style');
  style.id = 'tp-itemdetails-anim-styles';
  style.innerHTML = `
    .reveal {
      opacity: 0;
      transform: translateY(38px);
      transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }
    .reveal.active {
      opacity: 1;
      transform: translateY(0);
    }
    .delay-100 { transition-delay: 0.1s; }
    .delay-200 { transition-delay: 0.2s; }
    .delay-300 { transition-delay: 0.3s; }

    @keyframes ripple {
      from { transform: scale(0); opacity: 0.6; }
      to { transform: scale(1); opacity: 0; }
    }
    @keyframes heroFadeDown {
      0% { opacity: 0; transform: translateY(-26px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes heroFadeUp {
      0% { opacity: 0; transform: translateY(30px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    .hero-down { animation: heroFadeDown 0.7s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .hero-up { animation: heroFadeUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .hero-up-1 { animation: heroFadeUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both; }
    .hero-up-2 { animation: heroFadeUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.3s both; }

    @keyframes pulseDot {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(0.85); }
    }
    .pulse-dot { animation: pulseDot 1.4s ease-in-out infinite; }
  `;
  document.head.appendChild(style);
}

// ===== ACTION BUTTON =====
// Button with a Material-style ripple on click plus a hover shine sweep;
// ripple cleanup is handled via a timeout so state never grows unbounded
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
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:bg-[#2a2a2a] disabled:text-gray-500 disabled:shadow-none';

  const handleClick = (e) => {
    if (disabled) return;
    // Spawn a ripple centered on the click point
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
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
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

// ===== SCROLL REVEAL WRAPPER =====
// Reveals children when they enter the viewport; falls back to always-visible
// when IntersectionObserver is unsupported
function Reveal({ children, delay = '', className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!('IntersectionObserver' in window)) {
      el.classList.add('active');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('active');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${delay} ${className}`}>
      {children}
    </div>
  );
}

// ===== GALLERY HELPERS =====
const MIN_IMAGES = 3;
// Predefined zoom points used to synthesize "close-up" slides when the
// item has fewer than MIN_IMAGES real photos
const CLOSE_UP_VIEWS = [
  { label: 'Close-up', scale: 1.8, x: 28, y: 35 },
  { label: 'Detail', scale: 2.1, x: 72, y: 68 },
  { label: 'Side detail', scale: 1.8, x: 80, y: 25 },
];

// Builds the slide list: real photos first, then synthesized close-ups as needed
function buildGallery(item, mainSrc) {
  const realPhotos = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  const sources = realPhotos.length > 0 ? realPhotos : [mainSrc];

  const slides = sources.map((src, i) => ({ src, scale: 1, x: 50, y: 50, label: `Photo ${i + 1}` }));

  let n = 0;
  while (slides.length < MIN_IMAGES) {
    slides.push({ src: sources[0], ...CLOSE_UP_VIEWS[n % CLOSE_UP_VIEWS.length] });
    n += 1;
  }
  return slides;
}

// Renders a single slide, applying its preset zoom/origin and an optional hover scale
function SlideImage({ slide, alt, className = '', hoverScale = 1, transition = false }) {
  const effectiveScale = slide.scale * hoverScale;
  return (
    <img
      src={slide.src}
      alt={alt}
      draggable={false}
      className={`${className} ${transition ? 'transition-transform duration-700 ease-in-out' : ''}`}
      style={{
        transform: `scale(${effectiveScale})`,
        transformOrigin: `${slide.x}% ${slide.y}%`,
      }}
    />
  );
}

// ===== FULLSCREEN IMAGE VIEWER =====
// Portaled lightbox with zoom (buttons, wheel, click-to-zoom, mouse/touch
// panning), keyboard shortcuts, swipe navigation, and a thumbnail strip
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const CLICK_ZOOM = 2.5;

function ImageLightbox({ slides, index, onChange, onClose, name }) {
  const total = slides.length;
  const slide = slides[index];

  const [zoom, setZoom] = useState(1);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const touchStartX = useRef(null);

  // Reset zoom when switching images
  useEffect(() => {
    setZoom(1);
  }, [index]);

  const go = useCallback((dir) => onChange((index + dir + total) % total), [index, total, onChange]);

  const changeZoom = useCallback((delta) => {
    setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + delta)));
  }, []);

  // Keyboard shortcuts; also lock background scrolling while open
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') changeZoom(ZOOM_STEP);
      else if (e.key === '-') changeZoom(-ZOOM_STEP);
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [go, changeZoom, onClose]);

  // Maps a pointer position to the zoom origin (clamped to 0-100%) for natural panning
  const updateOrigin = (clientX, clientY, el) => {
    const rect = el.getBoundingClientRect();
    setOrigin({
      x: Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)),
    });
  };

  const handleImageClick = (e) => {
    e.stopPropagation();
    if (zoom > 1) {
      setZoom(1);
    } else {
      updateOrigin(e.clientX, e.clientY, e.currentTarget);
      setZoom(CLICK_ZOOM);
    }
  };

  const handleMouseMove = (e) => {
    if (zoom > 1) updateOrigin(e.clientX, e.clientY, e.currentTarget);
  };
  const handleTouchMove = (e) => {
    if (zoom > 1) updateOrigin(e.touches[0].clientX, e.touches[0].clientY, e.currentTarget);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  // Swipe detection only when not zoomed, so panning doesn't trigger navigation
  const handleTouchEnd = (e) => {
    if (zoom > 1 || touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    touchStartX.current = null;
  };

  const handleWheel = (e) => changeZoom(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);

  const iconBtn = 'w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed';
  const arrowBtn = 'absolute z-20 w-12 h-12 rounded-full bg-white/10 hover:bg-[#43B062] hover:text-black text-white flex items-center justify-center transition-colors';

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`${name} image viewer`}
      onClick={onClose}
    >
      {/* ===== TOP BAR ===== */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <p className="font-semibold truncate">{name}</p>
          <p className="text-xs text-gray-400">
            {index + 1} / {total} · {slide.label} · {Math.round(zoom * 100)}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button aria-label="Zoom out" className={iconBtn} disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(-ZOOM_STEP)}>
            <FiZoomOut size={18} />
          </button>
          <button aria-label="Zoom in" className={iconBtn} disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(ZOOM_STEP)}>
            <FiZoomIn size={18} />
          </button>
          <button
            aria-label="Close viewer"
            onClick={onClose}
            className="w-10 h-10 ml-2 rounded-full bg-white/10 hover:bg-[#43B062] hover:text-black flex items-center justify-center transition-colors"
          >
            <FiX size={20} />
          </button>
        </div>
      </div>

      {/* ===== MAIN IMAGE ===== */}
      <div className="flex-1 relative flex items-center justify-center min-h-0 px-4" onClick={onClose}>
        <button aria-label="Previous image" className={`${arrowBtn} left-3 sm:left-8`} onClick={(e) => { e.stopPropagation(); go(-1); }}>
          <FiChevronLeft size={24} />
        </button>

        <div
          className="overflow-hidden rounded-xl"
          onClick={handleImageClick}
          onMouseMove={handleMouseMove}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div style={{ transform: `scale(${slide.scale})`, transformOrigin: `${slide.x}% ${slide.y}%` }}>
            <img
              src={slide.src}
              alt={`${name} - ${slide.label}`}
              draggable={false}
              className={`block max-h-[72vh] max-w-[92vw] object-contain select-none transition-transform duration-200 ease-out ${
                zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
              style={{ transform: `scale(${zoom})`, transformOrigin: `${origin.x}% ${origin.y}%` }}
            />
          </div>
        </div>

        <button aria-label="Next image" className={`${arrowBtn} right-3 sm:right-8`} onClick={(e) => { e.stopPropagation(); go(1); }}>
          <FiChevronRight size={24} />
        </button>
      </div>

      {/* ===== THUMBNAILS ===== */}
      <div className="px-4 py-4 flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex gap-3 overflow-x-auto max-w-full">
          {slides.map((s, i) => (
            <button
              key={i}
              aria-label={`Show image ${i + 1}`}
              onClick={() => onChange(i)}
              className={`w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 transition-all ${
                i === index ? 'border-[#43B062]' : 'border-white/10 opacity-60 hover:opacity-100'
              }`}
            >
              <SlideImage slide={s} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-500 text-center">
          Click image to zoom · Scroll to adjust · ← → to switch · Esc to close
        </p>
      </div>
    </div>,
    document.body
  );
}

// ===== PRODUCT GALLERY =====
// Main image carousel with prev/next arrows, status badge, thumbnails,
// and a lightbox toggle; notifies the page so overlays (like the navbar) can hide
function ImageGallery({ slides, name, status, setIsLightboxOpen }) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const total = slides.length;

  const next = () => setIndex((i) => (i + 1) % total);
  const prev = () => setIndex((i) => (i - 1 + total) % total);

  const handleOpen = () => {
    setLightboxOpen(true);
    setIsLightboxOpen(true);
  };
  const handleClose = () => {
    setLightboxOpen(false);
    setIsLightboxOpen(false);
  };

  const arrowCls = 'absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white opacity-0 group-hover:opacity-100 hover:bg-[#43B062] hover:text-black transition-all';

  return (
    <div className="flex flex-col gap-5">
      {/* ===== MAIN IMAGE ===== */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Open image viewer"
        onClick={handleOpen}
        onKeyDown={(e) => e.key === 'Enter' && handleOpen()}
        className="bg-[#131313] border border-white/5 rounded-3xl overflow-hidden relative w-full aspect-square sm:aspect-[4/3] group shadow-2xl shadow-black/50 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]"
      >
        <SlideImage
          slide={slides[index]}
          alt={name}
          hoverScale={1.08}
          transition
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
        <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur-md text-white text-xs font-medium px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <FiZoomIn /> Click to zoom
        </div>
        <div className="absolute top-5 right-5 z-10">
          <span className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md shadow-lg ${status === 'Available' ? 'bg-[#43B062]/90 text-black shadow-[#43B062]/20' : 'bg-red-500/90 text-white shadow-red-500/20'}`}>
            {status}
          </span>
        </div>

        <button aria-label="Previous image" className={`${arrowCls} left-3`} onClick={(e) => { e.stopPropagation(); prev(); }}>
          <FiChevronLeft size={20} />
        </button>
        <button aria-label="Next image" className={`${arrowCls} right-3`} onClick={(e) => { e.stopPropagation(); next(); }}>
          <FiChevronRight size={20} />
        </button>
      </div>

      {/* ===== THUMBNAILS ===== */}
      <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-1">
        {slides.map((slide, i) => (
          <button
            key={i}
            aria-label={`Show image ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`w-20 h-20 sm:w-24 sm:h-24 shrink-0 bg-[#131313] rounded-2xl overflow-hidden cursor-pointer group border-2 transition-all duration-300 ${i === index ? 'border-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.2)]' : 'border-white/5 hover:border-white/20'}`}
          >
            <SlideImage slide={slide} alt={`${name} thumbnail ${i + 1}`} className={`w-full h-full object-cover ${i !== index ? 'opacity-60 group-hover:opacity-100' : ''}`} />
          </button>
        ))}
      </div>

      {lightboxOpen && (
        <ImageLightbox
          slides={slides}
          index={index}
          onChange={setIndex}
          onClose={handleClose}
          name={name}
        />
      )}
    </div>
  );
}

// ===== AVAILABILITY LOGIC =====

// Bookings that actually block new dates
const BLOCKING_STATUSES = ['Pending', 'Approved', 'Active', 'Checked Out'];

// Client-side fallback: checks overlap against the raw bookings list when the
// dedicated availability endpoint is unreachable. Uses inclusive date comparison
// so same-day conflicts are caught correctly.
const checkAvailabilityLocally = (allBookings, equipmentId, startDate, endDate) => {
  const conflicts = (allBookings || []).filter(
    (b) =>
      b &&
      (b.equipmentId?._id || b.equipmentId) === equipmentId &&
      BLOCKING_STATUSES.includes(b.status) &&
      b.startDate &&
      b.endDate &&
      rangesOverlap(startDate, endDate, b.startDate.split('T')[0], b.endDate.split('T')[0])
  );
  return conflicts.length === 0;
};

// ===== ITEM DETAILS PAGE =====
function ItemDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { error: toastError } = useToast() || {};

  const auth = useAuth();
  const { user } = auth || {};

  const [item, setItem] = useState(null);
  const [similarItems, setSimilarItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateErrors, setDateErrors] = useState({});

  // Availability Check States
  const [isAvailable, setIsAvailable] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [checkError, setCheckError] = useState('');

  // Guards against stale availability responses when dates change rapidly
  const availabilityRequestId = useRef(0);

  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);

  // Fetches the full equipment list and picks the current item plus up to four
  // similar items from the same category
  useEffect(() => {
    const fetchItemDetails = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_URL}/equipment`);
        const allEquipment = response.data;
        const foundItem = allEquipment.find((eq) => eq._id === id);

        if (foundItem) {
          setItem(foundItem);
          setSimilarItems(
            allEquipment
              .filter((eq) => eq.category === foundItem.category && eq._id !== id)
              .slice(0, 4)
          );
        } else {
          setError('Equipment not found.');
        }
      } catch (err) {
        setError('Failed to load equipment details.');
      } finally {
        setLoading(false);
      }
    };

    fetchItemDetails();
    window.scrollTo(0, 0);
  }, [id]);

  // ===== DATE VALIDATION =====
  // Same-day bookings (Start === End) count as a valid 1-day rental. The only
  // hard error is an end date earlier than the start date, plus past start dates.
  useEffect(() => {
    const errors = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (startDate && toDateOnly(startDate) < today) {
      errors.startDate = 'Start date cannot be a past date.';
    }
    if (startDate && endDate && toDateOnly(endDate) < toDateOnly(startDate)) {
      errors.endDate = 'End date cannot be before Start date.';
    }
    setDateErrors(errors);
  }, [startDate, endDate]);

  // ===== AVAILABILITY CHECK =====
  // Runs a debounced availability check whenever the dates are valid.
  // Rules:
  //   1. Keep the UI clean when the equipment is available - only real
  //      conflicts or genuine errors show a message.
  //   2. If the dedicated endpoint fails, fall back to a client-side overlap
  //      check against GET /api/bookings (works for same-day bookings too).
  //   3. If the fallback also fails, show a soft warning without blocking the
  //      booking - the backend re-checks at confirmation time.
  // A request id plus a 500ms debounce prevent stale or excess responses.
  useEffect(() => {
    const hasValidDates =
      startDate &&
      endDate &&
      !dateErrors.startDate &&
      !dateErrors.endDate &&
      item;

    if (!hasValidDates) {
      availabilityRequestId.current += 1;
      setIsChecking(false);
      setIsAvailable(true);
      setCheckError('');
      return;
    }

    const requestId = ++availabilityRequestId.current;

    const timer = setTimeout(async () => {
      setIsChecking(true);
      setCheckError('');

      try {
        // Attempt 1: dedicated availability endpoint
        const response = await axios.post(`${API_URL}/bookings/check-availability`, {
          equipmentId: item._id,
          startDate,
          endDate,
        });

        if (requestId !== availabilityRequestId.current) return;

        const serverSaysUnavailable = response.data && response.data.available === false;

        if (serverSaysUnavailable) {
          setIsAvailable(false);
          setCheckError(
            response.data.message ||
              'This equipment is already booked for the selected dates.'
          );
        } else {
          // Available - keep the UI clean and just enable the button
          setIsAvailable(true);
          setCheckError('');
        }
        setIsChecking(false);
      } catch (endpointErr) {
        if (requestId !== availabilityRequestId.current) return;

        console.warn(
          'check-availability endpoint failed, falling back to bookings list',
          endpointErr?.response?.status || endpointErr
        );

        // Attempt 2: client-side fallback via GET /api/bookings
        try {
          const fallback = await axios.get(`${API_URL}/bookings`);
          if (requestId !== availabilityRequestId.current) return;

          const available = checkAvailabilityLocally(
            fallback.data,
            item._id,
            startDate,
            endDate
          );

          if (available) {
            setIsAvailable(true);
            setCheckError('');
          } else {
            setIsAvailable(false);
            setCheckError('This equipment is already booked for the selected dates.');
          }
          setIsChecking(false);
        } catch (fallbackErr) {
          if (requestId !== availabilityRequestId.current) return;

          console.error('Availability fallback also failed', fallbackErr);
          // Soft warning only - do not block the booking
          setIsAvailable(true);
          setCheckError(
            'Could not verify availability right now — it will be re-checked when you confirm.'
          );
          setIsChecking(false);
        }
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [startDate, endDate, dateErrors, item]);

  const slides = useMemo(() => (item ? buildGallery(item, getMainImage(item)) : []), [item]);

  // Category-specific features, computed once the item has loaded
  const itemFeatures = useMemo(() => (item ? getFeaturesForItem(item) : []), [item]);

  const canBook =
    item?.status === 'Available' &&
    Object.keys(dateErrors).length === 0 &&
    startDate &&
    endDate &&
    isAvailable &&
    !isChecking;

  // Validates booking preconditions, prompts guests to sign in, then
  // navigates to the booking form with the selected equipment and dates
  const handleBooking = () => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }

    if (Object.keys(dateErrors).length > 0) {
      toastError?.('Date Error', 'Please fix the date errors before proceeding.');
      return;
    }
    if (!startDate || !endDate) {
      toastError?.('Missing Dates', 'Please select both Start and End dates.');
      return;
    }
    if (!isAvailable) {
      toastError?.('Already Booked', 'This equipment is already booked for these dates.');
      return;
    }

    navigate('/book', {
      state: { equipmentId: item._id, equipment: item, startDate, endDate },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <Loader size="lg" text="Loading details..." full />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex flex-col items-center justify-center text-white">
        <h2 className="text-2xl mb-4">{error || 'Item not found'}</h2>
        <Link to="/catalog" className="text-[#43B062] hover:underline flex items-center gap-1">
          Go back to Catalog <FiChevronRight />
        </Link>
      </div>
    );
  }

  // Date input styling: red accents on error/unavailable, green on focus otherwise
  const dateInputCls = (hasError) =>
    `w-full bg-[#0a0a0a] border rounded-xl py-3 px-4 text-sm text-white focus:outline-none transition-all [color-scheme:dark] cursor-pointer ${
      hasError || !isAvailable
        ? 'border-red-500 focus:border-red-500 focus:shadow-[0_0_15px_rgba(239,68,68,0.15)]'
        : 'border-[#2a2a2a] hover:border-[#43B062]/50 focus:border-[#43B062] focus:shadow-[0_0_15px_rgba(67,176,98,0.15)]'
    }`;

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-[#43B062] rounded-full blur-[150px] opacity-[0.07] pointer-events-none"></div>

      {!isLightboxOpen && <Navbar />}

      <div className="pt-32 pb-24 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-grow relative z-10">

        {/* ===== BREADCRUMBS ===== */}
        <div className="hero-down flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-8 font-medium tracking-wide uppercase">
          <Link to="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <Link to="/catalog" className="hover:text-white transition-colors">Catalog</Link>
          <span>/</span>
          <Link to={`/catalog?category=${encodeURIComponent(item.category)}`} className="hover:text-[#43B062] transition-colors cursor-pointer">
            {item.category}
          </Link>
          <span>/</span>
          <span className="text-[#43B062] truncate max-w-[200px]">{item.name}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">

          {/* ===== GALLERY ===== */}
          <div className="lg:col-span-6 hero-up">
            <ImageGallery key={item._id} slides={slides} name={item.name} status={item.status} setIsLightboxOpen={setIsLightboxOpen} />
          </div>

          {/* ===== DETAILS COLUMN ===== */}
          <div className="lg:col-span-6 flex flex-col pt-2">

            {/* ===== TITLE BLOCK ===== */}
            <div className="hero-up-1 mb-4">
              <span className="inline-block text-[#43B062] text-[10px] font-bold bg-[#43B062]/10 px-3 py-1.5 rounded-lg border border-[#43B062]/30 uppercase tracking-widest mb-3 shadow-[0_0_10px_rgba(67,176,98,0.1)]">
                {item.category}
              </span>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-serif text-white leading-tight">{item.name}</h1>
            </div>

            <p className="hero-up-1 text-gray-400 text-sm mb-6 font-medium">
              Item Code: <span className="text-gray-300 font-mono bg-white/5 px-2 py-1 rounded">{item.equipmentCode}</span>
            </p>

            <div className="hero-up-2 mb-6 flex items-baseline gap-2">
              <p className="text-[#43B062] text-4xl md:text-5xl font-black drop-shadow-[0_0_15px_rgba(67,176,98,0.2)]">
                LKR {item.dailyRate.toLocaleString()}
              </p>
              <span className="text-gray-500 text-lg font-medium">/ day</span>
            </div>

            <p className="hero-up-2 text-gray-400 text-sm md:text-base leading-relaxed mb-8 pb-8 border-b border-white/10">
              {item.description || 'High-quality rental equipment. Fully tested, tuned, and ready for your next gig or studio session. Experience premium sound with our top-tier gear.'}
            </p>

            {/* ===== BOOKING CARD ===== */}
            <Reveal>
              <div className="bg-[#131313]/80 backdrop-blur-xl border border-white/10 p-6 lg:p-8 rounded-3xl shadow-2xl relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#43B062] blur-[60px] opacity-20 pointer-events-none"></div>

                <h3 className="text-white text-lg font-bold mb-6 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#43B062]/10 flex items-center justify-center">
                    <FiCalendar className="text-[#43B062]" />
                  </div>
                  Select Rental Dates
                </h3>

                <div className="flex flex-col sm:flex-row gap-4 items-start mb-6">
                  <div className="flex-1 w-full">
                    <label className="text-[11px] text-gray-400 mb-2 block uppercase tracking-wider font-bold">Start Date</label>
                    <input
                      type="date"
                      value={startDate}
                      min={getTodayString()}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={dateInputCls(dateErrors.startDate)}
                    />
                    {dateErrors.startDate && (
                      <p className="text-red-500 text-[11px] mt-1.5 flex items-center gap-1">
                        <FiAlertCircle /> {dateErrors.startDate}
                      </p>
                    )}
                  </div>

                  <div className="flex-1 w-full">
                    <label className="text-[11px] text-gray-400 mb-2 block uppercase tracking-wider font-bold">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate || getTodayString()}
                      onChange={(e) => setEndDate(e.target.value)}
                      className={dateInputCls(dateErrors.endDate)}
                    />
                    {dateErrors.endDate && (
                      <p className="text-red-500 text-[11px] mt-1.5 flex items-center gap-1">
                        <FiAlertCircle /> {dateErrors.endDate}
                      </p>
                    )}
                  </div>
                </div>

                {/* Checking indicator */}
                {isChecking && (
                  <div className="mb-6 bg-[#43B062]/5 border border-[#43B062]/20 p-3 rounded-lg flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-[#43B062] pulse-dot shrink-0"></span>
                    <p className="text-[#43B062] text-xs font-medium">Checking availability for these dates...</p>
                  </div>
                )}

                {/* Error shown only for real conflicts or genuine verification failures */}
                {!isChecking && checkError && (
                  <div className="mb-6 bg-red-500/10 border border-red-500/30 p-3 rounded-lg flex items-start gap-2">
                    <FiAlertCircle className="text-red-400 shrink-0 mt-0.5" size={16} />
                    <p className="text-red-400 text-xs font-medium leading-relaxed">{checkError}</p>
                  </div>
                )}

                <ActionButton
                  onClick={handleBooking}
                  disabled={!canBook}
                  full
                  className="py-4 text-base rounded-xl"
                >
                  {item.status !== 'Available'
                    ? 'Unavailable'
                    : isChecking
                      ? 'Checking Availability...'
                      : !startDate || !endDate
                        ? 'Select Dates First'
                        : !isAvailable
                          ? 'Already Booked'
                          : 'Book Now'}
                  {canBook && <FiArrowRight className="group-hover/btn:translate-x-1 transition-transform" />}
                </ActionButton>

                <div className="mt-5 flex items-start gap-2 bg-[#0a0a0a] p-3 rounded-lg border border-white/5">
                  <FiShield className="text-[#43B062] text-sm shrink-0 mt-0.5" />
                  <p className="text-gray-400 text-[11px] leading-relaxed">
                    Includes LKR {item.securityDeposit?.toLocaleString() || '5,000'} refundable security deposit. Payment is collected upon pickup.
                  </p>
                </div>
              </div>
            </Reveal>

            {/* ===== FEATURES ===== */}
            <Reveal delay="delay-100" className="pt-10">
              <h3 className="text-white font-bold mb-5 text-lg">What's Included &amp; Features</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-gray-300">
                {itemFeatures.map((feature) => (
                  <div key={feature} className="flex items-center gap-3 bg-[#131313]/50 p-3.5 rounded-xl border border-white/5 hover:border-[#43B062]/30 transition-colors">
                    <div className="w-5 h-5 rounded-full bg-[#43B062]/10 flex items-center justify-center shrink-0">
                      <FiCheck className="text-[#43B062] text-xs" />
                    </div>
                    <span className="font-medium">{feature}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>

        {/* ===== SIMILAR ITEMS ===== */}
        {similarItems.length > 0 && (
          <Reveal>
            <div className="mt-24 pt-12 border-t border-white/10">
              <div className="flex justify-between items-end mb-8">
                <div>
                  <h2 className="text-2xl md:text-3xl font-serif text-white mb-2">Similar Gear You May Like</h2>
                  <p className="text-gray-400 text-sm">Explore more equipment from the {item.category} category.</p>
                </div>
                <Link to="/catalog" className="text-[#43B062] hover:text-[#369a50] text-sm font-bold flex items-center gap-1 transition-colors mb-1 uppercase tracking-wider">
                  View All <FiChevronRight />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {similarItems.map((simItem) => (
                  <div
                    key={simItem._id}
                    onClick={() => navigate(`/equipment/${simItem._id}`)}
                    className="bg-[#131313] border border-white/5 rounded-2xl overflow-hidden cursor-pointer group hover:border-[#43B062]/50 transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_15px_30px_rgba(67,176,98,0.1)]"
                  >
                    <div className="aspect-[4/3] bg-[#1a1a1a] overflow-hidden relative">
                      <img src={getMainImage(simItem)} alt={simItem.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out" />
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors duration-500"></div>
                    </div>
                    <div className="p-5">
                      <p className="text-[#43B062] text-[10px] font-bold uppercase tracking-wider mb-2">{simItem.category}</p>
                      <h4 className="text-white font-semibold text-sm line-clamp-2 mb-3 group-hover:text-[#43B062] transition-colors leading-snug">{simItem.name}</h4>
                      <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                        <p className="text-white font-black text-base">LKR {simItem.dailyRate.toLocaleString()}</p>
                        <span className="text-[#43B062] text-xs font-medium bg-[#43B062]/10 px-2 py-1 rounded">Book</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        )}
      </div>

      <Footer />

      {/* Guest "Book Now" click triggers a Sign In / Sign Up prompt */}
      <AuthRequiredModal
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        feature="Book Now"
      />
    </div>
  );
}

export default ItemDetails;