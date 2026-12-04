import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiSearch, FiFilter, FiX, FiArrowRight } from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import AuthRequiredModal from '../components/AuthRequiredModal';

// Image imports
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

// Resolves the display image for an item: custom upload, local asset
// fallback by name, or a generic placeholder when nothing matches.
const getMainImage = (eq) => eq.imageUrl || imageMap[eq.name] || DEFAULT_IMAGE;

// ===== ACTION BUTTON (Self-contained NeonButton replacement) =====
// Renders a neon-green button with a hover shine sweep and click ripples.
// Ripple position is computed from the pointer coordinates at click time,
// and each ripple is removed via timeout once its animation completes.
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
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:bg-[#2a2a2a] disabled:text-gray-500 disabled:shadow-none';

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

// ===== CATALOG PAGE =====
// Public-facing equipment grid. Fetches all gear from the backend and filters
// it client-side by category and search term. Category and search are kept in
// URL search params so filtered views can be shared, bookmarked, or restored
// on refresh. Guests hitting "Book Now" are gated behind a sign-in prompt.
function Catalog() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Auth check — used to gate "Book Now" for guest visitors.
  const auth = useAuth();
  const { user } = auth || {};

  const categoryParam = searchParams.get('category') || 'All';
  const searchParam = searchParams.get('search') || '';

  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(categoryParam);
  const [searchTerm, setSearchTerm] = useState(searchParam);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);

  // Keep local state in sync when URL params change externally
  // (e.g. a shared link or Navbar search navigating to this page).
  useEffect(() => {
    setSearchTerm(searchParam);
  }, [searchParam]);

  useEffect(() => {
    setSelectedCategory(categoryParam);
  }, [categoryParam]);

  // Loads the full equipment list once on mount. Errors surface as an
  // inline message since the page cannot render without inventory data.
  useEffect(() => {
    const fetchEquipment = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_URL}/equipment`);
        setEquipment(response.data);
        setError(null);
      } catch (err) {
        setError('Backend connection failed.');
      } finally {
        setLoading(false);
      }
    };
    fetchEquipment();
  }, []);

  // Scroll-reveal via IntersectionObserver. Re-initialized on every filter or
  // search change so newly rendered cards still animate into view.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [equipment, selectedCategory, searchTerm]);

  const categories = ['All', 'Guitars & Basses', 'Keyboards & Synth', 'Drums & Percussion', 'PA & Lighting'];

  // Writes both category and search into the URL params so a filtered
  // catalog view is fully shareable and survives a page refresh.
  const updateParams = (cat, term, replace = false) => {
    const params = {};
    if (cat && cat !== 'All') params.category = cat;
    if (term && term.trim()) params.search = term.trim();
    setSearchParams(params, { replace });
  };

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    updateParams(cat, searchTerm);
  };

  // Uses the replace option while typing so the browser history is not
  // flooded with one entry per keystroke.
  const handleSearchChange = (value) => {
    setSearchTerm(value);
    updateParams(selectedCategory, value, true);
  };

  // Guests get a Sign In prompt instead of navigating to the details page.
  const handleBookNow = (item) => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    navigate(`/equipment/${item._id}`);
  };

  // Client-side filtering against the full equipment list.
  const filteredEquipment = equipment.filter((item) => {
    const matchCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const searchLower = searchTerm.toLowerCase().trim();
    const matchSearch =
      !searchLower ||
      (item.name && item.name.toLowerCase().includes(searchLower)) ||
      (item.category && item.category.toLowerCase().includes(searchLower));
    return matchCategory && matchSearch;
  });

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative">
      <Navbar />

      <div className="pt-32 pb-24 max-w-7xl mx-auto px-4 sm:px-6 flex-grow w-full">

        {/* ===== HEADER ===== */}
        <div className="mb-12 reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="h-[1px] w-8 bg-gray-600"></div>
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">Catalog</span>
            <div className="h-[1px] w-8 bg-gray-600"></div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-5 mb-4">
            <h1 className="text-4xl md:text-6xl font-serif font-normal text-white tracking-tight leading-none">
              Premium Equipment
            </h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none pb-1">
              Catalog
            </span>
          </div>

          <p className="text-gray-400 text-sm md:text-base max-w-2xl">
            Browse our complete collection of top-tier musical gear.
          </p>
        </div>

        {/* ===== FILTERS & SEARCH ===== */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-12 reveal">
          <div className="flex gap-3 overflow-x-auto pb-2 w-full lg:w-auto hide-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`px-5 py-2 rounded-full whitespace-nowrap text-sm font-medium transition-all duration-300 cursor-pointer ${selectedCategory === cat
                    ? 'bg-[#43B062] text-black shadow-[0_0_15px_rgba(67,176,98,0.3)]'
                    : 'bg-[#131313] text-gray-300 border border-[#2a2a2a] hover:border-[#43B062] hover:text-white'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80 group">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]" size={18} />
            <input
              type="text"
              placeholder="Search equipment..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg pl-12 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#43B062] transition-colors duration-300"
            />
            {searchTerm && (
              <button
                onClick={() => handleSearchChange('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
              >
                <FiX size={16} />
              </button>
            )}
          </div>
        </div>

        {/* ===== EQUIPMENT GRID ===== */}
        {loading ? (
          <Loader size="lg" text="Loading inventory" full />
        ) : error ? (
          <div className="text-center py-32 text-red-400">{error}</div>
        ) : filteredEquipment.length === 0 ? (
          <div className="text-center py-32 reveal">
            <FiFilter size={48} className="mx-auto text-gray-600 mb-4" />
            <h3 className="text-2xl text-white mb-2">No equipment found</h3>
            <p className="text-gray-400">Try adjusting your search or filters.</p>
            <div className="mt-6 flex justify-center">
              <ActionButton onClick={() => { handleSearchChange(''); handleCategoryChange('All'); }}>
                Clear All Filters
              </ActionButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
            {filteredEquipment.map((item, index) => (
              <div
                key={item._id}
                className="reveal h-full"
                style={{ transitionDelay: `${(index % 4) * 100}ms` }}
              >
                {/* The reveal wrapper sits on the outer div so the image,
                    content, and button animate together as a single box.
                    The inner card handles hover lift, neon border, and glow. */}
                <div
                  className="h-full bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden group flex flex-col
                             transition-[transform,border-color,box-shadow] duration-500 ease-out
                             hover:-translate-y-2 hover:border-[#43B062]/50
                             hover:shadow-[0_20px_40px_-15px_rgba(67,176,98,0.15)]
                             will-change-transform"
                >
                  {/* Image area — navigates to the item's details page. */}
                  <div
                    className="relative aspect-[4/3] bg-[#1a1a1a] overflow-hidden cursor-pointer"
                    onClick={() => navigate(`/equipment/${item._id}`)}
                  >
                    <img
                      src={getMainImage(item)}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000 ease-out"
                    />
                    <div className="absolute top-3 right-3">
                      <span className={`px-3 py-1 rounded-md text-xs font-semibold backdrop-blur-md ${item.status === 'Available' ? 'bg-[#43B062]/20 text-[#43B062] border border-[#43B062]/50' : 'bg-red-500/20 text-red-400 border border-red-500/50'
                        }`}>
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* ===== CARD CONTENT ===== */}
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-3">
                      <p className="text-gray-500 text-xs font-semibold tracking-wider">{item.equipmentCode}</p>
                      <span className="text-[#43B062] text-xs font-medium bg-[#43B062]/10 px-2 py-1 rounded-md">{item.category}</span>
                    </div>
                    <h3
                      className="text-white font-semibold text-lg mb-4 leading-snug flex-1 line-clamp-2 cursor-pointer hover:text-[#43B062] transition-colors duration-300"
                      onClick={() => navigate(`/equipment/${item._id}`)}
                    >
                      {item.name}
                    </h3>

                    <div className="mt-auto pt-4 border-t border-[#2a2a2a]">
                      <p className="text-[#43B062] font-semibold text-xl mb-4">
                        LKR {item.dailyRate.toLocaleString()} <span className="text-gray-500 text-sm font-normal">/ day</span>
                      </p>
                      {/* Book Now navigates to the details page via the auth gate;
                          unavailable items keep the button disabled. */}
                      <ActionButton
                        full
                        disabled={item.status !== 'Available'}
                        onClick={() => handleBookNow(item)}
                        className="rounded-lg"
                      >
                        {item.status === 'Available' ? (
                          <>
                            Book Now <FiArrowRight size={16} className="group-hover/btn:translate-x-1 transition-transform" />
                          </>
                        ) : (
                          'Unavailable'
                        )}
                      </ActionButton>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Footer />

      {/* Sign In / Sign Up prompt shown when a guest clicks Book Now. */}
      <AuthRequiredModal
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        feature="Book Now"
      />
    </div>
  );
}

export default Catalog;