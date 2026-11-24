import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FiHelpCircle,
  FiPhone,
  FiMail,
  FiMapPin,
  FiChevronDown,
  FiMessageCircle,
  FiArrowRight,
  FiClock,
  FiShield,
  FiCreditCard,
  FiPackage,
  FiCheck,
} from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const API_WHATSAPP = '94770000000'; // 👈 oyage number eka dahanna

/* =====================================================================
   NEON ACTION BUTTON (ripple + shine sweep + hover lift)
   ===================================================================== */
function ActionButton({ children, onClick, className = '', full = false, ...props }) {
  const [ripples, setRipples] = useState([]);

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'bg-[#43B062] text-black font-bold rounded-xl py-3.5 text-sm cursor-pointer ' +
    'select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] hover:bg-[#4dc76f] ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]';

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
    <button onClick={handleClick} className={`${base} ${full ? 'w-full' : ''} ${className}`} {...props}>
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

/* =====================================================================
   GHOST BUTTON (secondary outline style with hover fill sweep)
   ===================================================================== */
const GhostButton = ({ children, ...props }) => (
  <button
    {...props}
    className="relative overflow-hidden group/ghost bg-transparent border border-white/20 text-white font-bold px-8 py-4 rounded-xl
               hover:border-[#43B062] hover:text-[#43B062] hover:-translate-y-0.5
               transition-all duration-300 active:scale-[0.96] cursor-pointer"
  >
    <span className="absolute inset-0 bg-[#43B062]/10 translate-y-full group-hover/ghost:translate-y-0 transition-transform duration-300 ease-out"></span>
    <span className="relative z-10">{children}</span>
  </button>
);

/* =====================================================================
   PAGE LOADER
   ===================================================================== */
const PageLoader = () => (
  <div className="min-h-[80vh] flex flex-col items-center justify-center gap-6">
    {/* Spinning vinyl record 🎵 */}
    <div className="relative w-16 h-16 animate-[spin_1.1s_linear_infinite]">
      <div className="absolute inset-0 rounded-full border-4 border-[#43B062]/20"></div>
      <div className="absolute inset-0 rounded-full border-t-4 border-[#43B062] border-r-4 border-transparent"></div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-2.5 h-2.5 rounded-full bg-[#43B062] shadow-[0_0_12px_rgba(67,176,98,0.8)]"></div>
      </div>
    </div>
    <p className="text-[#43B062] text-sm font-semibold tracking-widest uppercase animate-pulse">
      Loading Help Center...
    </p>
  </div>
);

/* =====================================================================
   DATA
   ===================================================================== */
const FAQs = [
  {
    category: 'Booking',
    question: 'How do I book equipment?',
    answer:
      'Browse our Catalog, open the gear you want, select your Start and End rental dates, then click "Book Now". The system automatically checks availability for your selected dates before you confirm the booking.',
  },
  {
    category: 'Booking',
    question: 'Can I check if equipment is available for my dates?',
    answer:
      "Yes! Simply pick your rental dates on any equipment page. Our system instantly verifies availability in real time — if the gear is already booked for those dates, you'll see a message before you can proceed.",
  },
  {
    category: 'Booking',
    question: 'Can I extend my rental period?',
    answer:
      "Rental extensions are possible if the equipment hasn't been reserved by another customer. Contact us at least 24 hours before your return date and we'll update your booking based on availability.",
  },
  {
    category: 'Payments',
    question: 'How much is the security deposit?',
    answer:
      'Each item has a refundable security deposit (e.g., LKR 5,000 for most instruments). The deposit is collected upon pickup and fully refunded when the equipment is returned in its original condition.',
  },
  {
    category: 'Payments',
    question: 'When and how do I pay?',
    answer:
      'Payment is collected upon pickup. We accept cash and card payments at our Kuruwita location. The total is calculated based on your rental duration (daily rate × number of days).',
  },
  {
    category: 'Payments',
    question: 'What happens if I return equipment late?',
    answer:
      "Late returns are charged at the standard daily rate for each additional day. If you know you'll be late, notify us in advance — we'll do our best to arrange an extension if the gear isn't booked.",
  },
  {
    category: 'Equipment',
    question: 'Is the equipment tested and ready to use?',
    answer:
      'Absolutely! Every item is fully tested, tuned, and sanitized before each rental. Guitars come with fresh strings, and all packages include the necessary cables and cases.',
  },
  {
    category: 'Equipment',
    question: 'What if equipment gets damaged during my rental?',
    answer:
      'Minor wear from normal use is fine. However, significant damage or loss is covered by your security deposit. If damage exceeds the deposit, additional charges may apply. Please inspect the gear with our staff at pickup.',
  },
  {
    category: 'Pickup & Return',
    question: 'Where do I pick up and return equipment?',
    answer:
      'All pickups and returns happen at our Kuruwita store. Please bring your booking confirmation and a valid ID. Return the equipment clean and in its original case/carrier.',
  },
  {
    category: 'Pickup & Return',
    question: 'Can I cancel or change my booking?',
    answer:
      'Yes, bookings can be cancelled or rescheduled before the pickup date at no charge. Contact us via phone, WhatsApp, or visit the store with your booking reference.',
  },
];

const QuickHelp = [
  {
    icon: FiPackage,
    title: 'Booking Issues',
    desc: 'Problems selecting dates or confirming a reservation?',
    link: '/catalog',
    linkText: 'Browse Catalog',
  },
  {
    icon: FiCreditCard,
    title: 'Payments & Deposits',
    desc: 'Questions about rates, deposits, or refunds?',
    link: '/contact',
    linkText: 'Contact Us',
  },
  {
    icon: FiShield,
    title: 'Damage & Safety',
    desc: 'Report damage or ask about equipment care.',
    link: '/contact',
    linkText: 'Get in Touch',
  },
];

/* =====================================================================
   HELP & SUPPORT PAGE
   ===================================================================== */
const HelpSupport = () => {
  const navigate = useNavigate();
  const [openIndex, setOpenIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageLoading, setPageLoading] = useState(true);

  /* ----- Page loading animation (simulated boot, like other pages' Loader) ----- */
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = setTimeout(() => setPageLoading(false), 700);
    return () => clearTimeout(t);
  }, []);

  /* ----- Reveal Animations (IntersectionObserver — same as Settings page) ----- */
  useEffect(() => {
    if (pageLoading) return;
    const elements = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('active'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('active');
        });
      },
      { threshold: 0.1 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pageLoading]);

  const openWhatsApp = useCallback(() => {
    window.open(
      `https://wa.me/${API_WHATSAPP}?text=${encodeURIComponent('Hi! I need help with my rental.')}`,
      '_blank'
    );
  }, []);

  const categories = ['All', ...new Set(FAQs.map((f) => f.category))];

  const filteredFAQs = FAQs.filter((faq) => {
    const matchesCategory = activeCategory === 'All' || faq.category === activeCategory;
    const matchesSearch =
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  if (pageLoading) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] text-white">
        <Navbar />
        <PageLoader />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative overflow-hidden">
      {/* Ambient glows */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-[#43B062] rounded-full blur-[150px] opacity-[0.07] pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-[#43B062] rounded-full blur-[120px] opacity-[0.05] pointer-events-none"></div>

      <Navbar />

      <div className="pt-32 pb-24 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-grow relative z-10">
        {/* ============ HERO (Settings-page header style) ============ */}
        <div className="text-center mb-16 reveal">
          <div className="flex items-center justify-center gap-4 mb-5">
            <div className="h-[1px] w-8 bg-gray-600"></div>
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">
              We're Here For You
            </span>
            <div className="h-[1px] w-8 bg-gray-600"></div>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-5 mb-5">
            <h1 className="text-4xl md:text-6xl font-serif font-normal text-white tracking-tight leading-none">
              Help &
            </h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none">
              Support
            </span>
          </div>

          <p className="text-gray-400 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            Questions about bookings, payments, or our gear? Search our FAQs or
            reach out directly — we typically respond within a few hours.
          </p>
        </div>

        {/* ============ SEARCH BAR ============ */}
        <div className="max-w-2xl mx-auto mb-14 reveal delay-100">
          <div className="relative group">
            <FiMessageCircle
              className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062] transition-colors"
              size={20}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search help articles... (e.g. deposit, cancel, pickup)"
              className="w-full bg-[#131313]/80 backdrop-blur-xl border border-white/10 rounded-2xl py-4 pl-14 pr-5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#43B062] focus:shadow-[0_0_25px_rgba(67,176,98,0.15)] focus:scale-[1.02] transition-all duration-300"
            />
          </div>
        </div>

        {/* ============ QUICK HELP CARDS (staggered reveal) ============ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          {QuickHelp.map((card, i) => (
            <div
              key={card.title}
              onClick={() => navigate(card.link)}
              className={`reveal delay-${(i + 1) * 100} bg-[#131313]/80 backdrop-blur-xl border border-white/10 p-7 rounded-3xl cursor-pointer group hover:border-[#43B062]/50 hover:-translate-y-2 hover:shadow-[0_15px_40px_rgba(67,176,98,0.1)] transition-all duration-300 relative overflow-hidden`}
            >
              <div className="absolute -top-8 -right-8 w-28 h-28 bg-[#43B062] blur-[50px] opacity-0 group-hover:opacity-20 pointer-events-none transition-opacity duration-500"></div>
              <div className="w-12 h-12 rounded-2xl bg-[#43B062]/10 border border-[#43B062]/20 flex items-center justify-center mb-5 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
                <card.icon className="text-[#43B062]" size={22} />
              </div>
              <h3 className="text-white text-lg font-bold mb-2 group-hover:text-[#43B062] transition-colors">{card.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed mb-4">{card.desc}</p>
              <span className="text-[#43B062] text-sm font-bold flex items-center gap-2 group-hover:gap-3 transition-all">
                {card.linkText} <FiArrowRight size={14} />
              </span>
            </div>
          ))}
        </div>

        {/* ============ FAQ SECTION ============ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: heading + contact info */}
          <div className="lg:col-span-4 lg:sticky lg:top-32 reveal">
            <div className="flex flex-col md:flex-row md:items-end gap-2 md:gap-3 mb-4">
              <h2 className="text-3xl md:text-4xl font-serif text-white leading-none">Frequently Asked</h2>
            </div>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-3xl md:text-4xl leading-none block mb-4">
              Questions
            </span>
            <p className="text-gray-400 text-sm leading-relaxed mb-8">
              Everything you need to know about renting from T.P. Sound & Musical Gear Rentals.
            </p>

            {/* Contact info card */}
            <div className="bg-[#131313]/80 backdrop-blur-xl border border-white/10 p-6 rounded-3xl space-y-4">
              <h3 className="text-white font-bold mb-2">Still need help?</h3>
              <a href="tel:+94770000000" className="flex items-center gap-3 text-gray-300 hover:text-[#43B062] hover:translate-x-1 transition-all text-sm">
                <span className="w-9 h-9 rounded-xl bg-[#43B062]/10 flex items-center justify-center shrink-0">
                  <FiPhone className="text-[#43B062]" size={15} />
                </span>
                +94 77 000 0000
              </a>
              <a href="mailto:support@tpsound.lk" className="flex items-center gap-3 text-gray-300 hover:text-[#43B062] hover:translate-x-1 transition-all text-sm">
                <span className="w-9 h-9 rounded-xl bg-[#43B062]/10 flex items-center justify-center shrink-0">
                  <FiMail className="text-[#43B062]" size={15} />
                </span>
                support@tpsound.lk
              </a>
              <div className="flex items-center gap-3 text-gray-300 text-sm">
                <span className="w-9 h-9 rounded-xl bg-[#43B062]/10 flex items-center justify-center shrink-0">
                  <FiMapPin className="text-[#43B062]" size={15} />
                </span>
                Kuruwita, Ratnapura
              </div>
              <div className="flex items-center gap-3 text-gray-300 text-sm">
                <span className="w-9 h-9 rounded-xl bg-[#43B062]/10 flex items-center justify-center shrink-0">
                  <FiClock className="text-[#43B062]" size={15} />
                </span>
                Mon–Sat · 9:00 AM – 7:00 PM
              </div>

              <ActionButton onClick={openWhatsApp} full className="!mt-4">
                <FiMessageCircle /> Chat on WhatsApp
              </ActionButton>
            </div>
          </div>

          {/* Right: FAQ accordion */}
          <div className="lg:col-span-8 reveal delay-100">
            {/* Category filter pills */}
            <div className="flex flex-wrap gap-2 mb-8">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border transition-all duration-300 active:scale-90 cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#43B062] text-black border-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.3)] scale-105'
                      : 'bg-[#131313] text-gray-400 border-white/10 hover:border-[#43B062]/40 hover:text-white hover:-translate-y-0.5'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredFAQs.length === 0 ? (
              <div className="bg-[#131313]/80 border border-white/10 rounded-3xl p-10 text-center reveal active">
                <FiHelpCircle className="text-gray-600 mx-auto mb-4 animate-bounce" size={40} />
                <p className="text-gray-400 text-sm mb-4">No articles found for "{searchQuery}".</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-[#43B062] text-sm font-bold hover:underline cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredFAQs.map((faq, i) => {
                  const isOpen = openIndex === i;
                  return (
                    <div
                      key={faq.question}
                      className={`bg-[#131313]/80 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-0.5 ${
                        isOpen
                          ? 'border-[#43B062]/40 shadow-[0_0_25px_rgba(67,176,98,0.08)]'
                          : 'border-white/10 hover:border-white/20'
                      }`}
                    >
                      <button
                        onClick={() => setOpenIndex(isOpen ? -1 : i)}
                        className="w-full flex items-center justify-between gap-4 p-5 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-all duration-300 ${
                            isOpen
                              ? 'bg-[#43B062]/20 border-[#43B062]/40 scale-110'
                              : 'bg-[#43B062]/10 border-[#43B062]/20 group-hover:scale-105'
                          }`}>
                            {isOpen ? (
                              <FiCheck className="text-[#43B062] text-sm" />
                            ) : (
                              <span className="text-[#43B062] text-xs font-bold">{String(i + 1).padStart(2, '0')}</span>
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-white font-semibold text-sm md:text-base leading-snug group-hover:text-[#43B062] transition-colors">
                              {faq.question}
                            </p>
                            <p className="text-[#43B062] text-[10px] font-bold uppercase tracking-widest mt-1">{faq.category}</p>
                          </div>
                        </div>
                        <FiChevronDown
                          className={`text-[#43B062] shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                          size={18}
                        />
                      </button>
                      <div
                        className={`grid transition-all duration-300 ease-in-out ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="text-gray-400 text-sm leading-relaxed px-5 pb-5 pl-[4.5rem]">{faq.answer}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ============ CTA BANNER ============ */}
        <div className="mt-24 relative overflow-hidden bg-[#131313]/80 backdrop-blur-xl border border-white/10 rounded-3xl p-10 md:p-14 text-center reveal">
          <div className="absolute -top-16 left-1/3 w-64 h-64 bg-[#43B062] blur-[100px] opacity-15 pointer-events-none"></div>
          <h2 className="text-2xl md:text-4xl font-serif text-white mb-4 leading-tight">
            Ready to Gear Up for Your{' '}
            <span className="font-['Dancing_Script'] text-[#43B062]/90 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-3xl md:text-5xl">Next Gig?</span>
          </h2>
          <p className="text-gray-400 text-sm max-w-xl mx-auto mb-8">
            Browse our premium collection of instruments, sound systems, and stage lighting — all fully tested and ready to rock.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <ActionButton onClick={() => navigate('/catalog')} className="!px-8 !py-4">
              Browse Catalog <FiArrowRight size={15} />
              <FiArrowRight className="hidden" />
            </ActionButton>
            <GhostButton onClick={() => navigate('/contact')}>Contact Us</GhostButton>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default HelpSupport;