import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiChevronRight, FiSend, FiClock, FiPhone, FiMapPin, FiChevronDown } from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import { useToast } from '../context/ToastContext';

import homepageImg from '../assets/Homepageimg.jpg';

// Local gear images used as fallbacks when no imageUrl is stored on the record
import maxtoneDrumKit from '../assets/Gear_Maxtone_Drum_Kit.jpg';
import blackLesPaul from '../assets/Gear_Black_LesPaul_Guitar.jpg';
import korgMixer from '../assets/Gear_KORG_KMX8_Mixer.jpg';
import redBass from '../assets/Gear_Red_Bass_Guitar.jpg';
import chromeFlyingV from '../assets/Gear_Chrome_FlyingV_Guitar.jpg';
import washburnYellow from '../assets/Gear_Washburn_Yellow_Guitar.jpg';
import yamahaKeyboard from '../assets/Gear_Yamaha_Keyboards.jpg';
import samsonMixer from '../assets/Gear_Samson_MIX10_Mixer.jpg';
import whoweareImg from '../assets/whoweare.jpg';

/* Matches seeded equipment names to bundled images so every catalog
   card has a visual even if imageUrl is missing on the record. */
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

/* =====================================================================
   CONTACT FORM (FormSubmit AJAX — no backend required)
   Submissions are emailed straight to the client's inbox: tpsound.info@gmail.com
   FIRST-TIME ACTIVATION: the very first submission triggers an
   activation email from FormSubmit to that address; clicking the
   confirmation link once enables delivery of all future messages.
   ===================================================================== */
const CLIENT_EMAIL = 'tpsound.info@gmail.com';
const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${CLIENT_EMAIL}`;

const getMainImage = (eq) => eq.imageUrl || imageMap[eq.name] || DEFAULT_IMAGE;

/* =====================================================================
   ANIMATED BUTTON (self-contained — no external component needed)
   - Hover: lift, green glow, shine sweep, scale
   - Click: press down scale + ripple burst
   ===================================================================== */
function ActionButton({ children, onClick, variant = 'solid', className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const base = 'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 font-bold select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f0f0f] transition-all duration-300 ease-out will-change-transform active:scale-[0.96] active:duration-75 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100';

  const variants = {
    // Primary green — glow + shine sweep on hover
    solid:
      'bg-[#43B062] text-black rounded-xl shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:-translate-y-1 hover:scale-[1.02] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    // Ghost/dark — border lights up green + soft inner glow
    ghost:
      'bg-[#161616] text-white border border-[#2a2a2a] rounded-xl ' +
      'hover:-translate-y-1 hover:scale-[1.02] hover:border-[#43B062] ' +
      'hover:bg-[#1c1c1c] hover:text-[#43B062] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.35),inset_0_0_20px_rgba(67,176,98,0.08)]',
  };

  /* Click feedback: spawns a ripple centered on the click point, sized
     to cover the button, and cleans it up after the animation ends. */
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
    setTimeout(() => {
      setRipples((r) => r.filter((item) => item.id !== ripple.id));
    }, 600);
    if (onClick) onClick(e);
  };

  return (
    <button onClick={handleClick} className={`${base} ${variants[variant]} ${className}`} {...props}>
      {/* Shine sweep layer */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>

      {/* Click ripple bursts */}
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
   HOME PAGE — hero, featured gear, about, FAQ, and contact sections
   Fetches the first four equipment items for the catalog preview,
   renders static marketing content, and handles the contact form
   submission through FormSubmit. Section reveal animations run via an
   IntersectionObserver for a scroll-triggered entrance effect.
   ===================================================================== */
function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);

  const [openFaq, setOpenFaq] = useState(null);

  // ===== CONTACT FORM STATE =====
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    email: '',
    message: '',
  });
  const [sending, setSending] = useState(false);

  const handleContactChange = (e) => {
    setContactForm({ ...contactForm, [e.target.name]: e.target.value });
  };

  /* Submits the inquiry to FormSubmit, which emails the client directly.
     Validates required fields client-side first so users get instant
     feedback instead of a silent failure. */
  const handleContactSubmit = async (e) => {
    e.preventDefault();

    // Client-side validation before posting to the API
    if (!contactForm.name.trim()) {
      showToast('error', 'Name Required', 'Please enter your full name before sending.');
      return;
    }
    if (!contactForm.phone.trim()) {
      showToast('error', 'Phone Number Required', 'Please enter a contact number so we can reach you.');
      return;
    }
    if (!contactForm.email.trim()) {
      showToast('error', 'Email Required', 'Please enter your email address.');
      return;
    }
    if (!contactForm.message.trim()) {
      showToast('error', 'Message Empty', 'Please write a short message describing your inquiry.');
      return;
    }

    setSending(true);
    try {
      await axios.post(
        FORMSUBMIT_URL,
        {
          _subject: `🎵 New Website Inquiry — ${contactForm.name}`,
          _template: 'table',
          _captcha: 'false',
          Name: contactForm.name,
          Phone: contactForm.phone,
          Email: contactForm.email,
          Message: contactForm.message,
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }
      );
      // Success toast + reset the form for the next inquiry
      showToast('success', 'Message Sent! 🎵', "Thanks for reaching out — we'll get back to you shortly.");
      setContactForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      console.error('Contact form error:', err);
      showToast('error', 'Failed to Send', 'Something went wrong. Please call us instead: +94 71 551 9846');
    } finally {
      setSending(false);
    }
  };

  const faqs = [
    { q: "How do I make a booking?", a: "Simply browse our catalog, select the gear you need, choose your dates, and click 'Book Now'. We will review your request and confirm availability." },
    { q: "What is the security deposit policy?", a: "A standard refundable security deposit is required upon check-out. This amount varies based on the equipment and will be fully refunded upon return, minus any late fees or damage charges." },
    { q: "Can I extend my rental period?", a: "Yes, you can extend your rental period subject to equipment availability. Please contact us at least 24 hours before your return date to arrange an extension." },
    { q: "Do you offer delivery services?", a: "Currently, we operate on a pick-up basis from our location in Kuruwita. However, for large event packages, please contact us directly to discuss possible delivery arrangements." },
    { q: "What happens if the equipment is damaged?", a: "Any damage will be assessed upon return. Repair or replacement costs will be deducted from your security deposit. If the cost exceeds the deposit, you will be billed for the difference." }
  ];

  // ===== ABOUT US — FEATURE HIGHLIGHTS (unique description per point) =====
  const features = [
    {
      title: 'Premium Gear',
      description: 'Stage-ready instruments and pro audio equipment from trusted brands — always tested and gig-quality.',
    },
    {
      title: 'Affordable Rates',
      description: 'Fair, transparent daily pricing with no hidden charges — built for local bands and event budgets.',
    },
    {
      title: 'Expert Support',
      description: 'Guidance from real musicians and sound engineers — we help you pick the right gear for your gig.',
    },
  ];

  /* Toggle behavior: clicking the open question collapses it back to null. */
  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  /* Fetch the first four equipment items for the featured gear preview.
     ShowToast is intentionally omitted from the dependency array so the
     fetch runs only once on mount. */
  useEffect(() => {
    const fetchEquipment = async () => {
      try {
        const response = await axios.get(`${API_URL}/equipment`);
        setEquipment(response.data.slice(0, 4));
      } catch (err) {
        console.error("Error fetching equipment:", err);
        showToast('error', 'Could Not Load Catalog', 'Unable to fetch featured gear right now. Please refresh the page or try again later.');
      } finally {
        setLoading(false);
      }
    };
    fetchEquipment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Deep-link scroll: if the route was pushed with a scrollTo state,
     smooth-scroll to that section once loading completes, then clear
     the state so revisits to the page don't re-scroll. */
  useEffect(() => {
    if (location.state?.scrollTo && !loading) {
      const timer = setTimeout(() => {
        const element = document.getElementById(location.state.scrollTo);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        window.history.replaceState({}, document.title);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [location.state, loading]);

  /* Adds the 'active' class to .reveal elements as they enter the
     viewport. Re-run when catalog or FAQ content changes so newly
     rendered elements are also observed. */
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
  }, [equipment, openFaq]);

  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative">
      <Navbar />

      {/* ===== HERO SECTION ===== */}
      <section id="home" className="relative w-full h-screen flex items-center pt-20">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-60"
          style={{ backgroundImage: `url(${homepageImg})` }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f0f0f] via-[#0f0f0f]/80 to-transparent"></div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full flex flex-col justify-center py-20 reveal">
          <h2 className="text-4xl sm:text-5xl md:text-7xl font-serif font-normal leading-tight mb-6 text-white tracking-tight">
            Rent Premium <br />
            <span className="text-[#43B062]">Musical Gear</span><br />
            for Your Next Gig
          </h2>
          <p className="text-gray-300 text-base md:text-lg mb-10 max-w-xl leading-relaxed delay-100">
            T.P. Sound & Musical Gear Rentals is your premier destination in Kuruwita for high-quality sound systems, stage lighting, and musical instruments.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 delay-200">
            <ActionButton
              onClick={() => scrollToSection('catalog-preview')}
              className="px-8 py-3.5 text-base"
            >
              Browse Catalog <FiChevronRight size={20} className="transition-transform duration-300 group-hover/btn:translate-x-1.5" />
            </ActionButton>

            <ActionButton
              variant="ghost"
              onClick={() => (window.location.href = 'tel:+94771234567')}
              className="px-8 py-3.5 text-base"
            >
              <FiPhone size={20} className="transition-transform duration-300 group-hover/btn:rotate-12" /> Call Now
            </ActionButton>
          </div>
        </div>
      </section>

      {/* ===== CATALOG PREVIEW SECTION ===== */}
      <section id="catalog-preview" className="min-h-screen pt-32 pb-12 flex flex-col justify-center bg-[#0f0f0f] relative">
        <div className="max-w-7xl mx-auto px-6 w-full">
          <div className="text-center mb-8 reveal">
            <span className="font-['Dancing_Script'] text-3xl md:text-4xl text-[#43B062] mb-2 block tracking-wide">
              Our Collection
            </span>
            <h2 className="text-3xl md:text-4xl font-serif font-normal text-white mb-3">Featured Gear</h2>
            <p className="text-gray-400 text-base">Explore our most popular rental equipment.</p>
          </div>

          {loading ? (
            <Loader size="md" text="Fetching featured gear" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {equipment.map((item, index) => (
                  <div
                    key={item._id}
                    className={`bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden group hover:border-[#43B062]/50 transition-all duration-700 flex flex-col hover:-translate-y-2 reveal delay-${(index % 4) * 100}`}
                  >
                    <div className="relative h-36 bg-[#1a1a1a] overflow-hidden cursor-pointer" onClick={() => navigate(`/equipment/${item._id}`)}>
                      <img
                        src={getMainImage(item)}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000 ease-out"
                      />
                    </div>
                    <div className="p-4 flex flex-col flex-1">
                      <p className="text-[#43B062] text-[11px] font-medium mb-1">{item.category}</p>
                      <h3 className="text-white font-semibold text-sm mb-2 line-clamp-2 cursor-pointer hover:text-[#43B062] transition-colors duration-300" onClick={() => navigate(`/equipment/${item._id}`)}>{item.name}</h3>
                      <div className="mt-auto pt-3 border-t border-[#2a2a2a]">
                        <p className="text-[#43B062] font-semibold text-base mb-3">LKR {item.dailyRate.toLocaleString()} <span className="text-gray-500 text-[10px] font-normal">/ day</span></p>
                        <ActionButton
                          onClick={() => navigate(`/equipment/${item._id}`)}
                          className="w-full py-2.5 text-xs rounded-lg"
                        >
                          Book Now <FiChevronRight size={14} className="transition-transform duration-300 group-hover/btn:translate-x-1" />
                        </ActionButton>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 flex justify-center reveal delay-200">
                <ActionButton
                  onClick={() => navigate('/catalog')}
                  className="px-8 py-3 rounded-full text-sm"
                >
                  View Full Catalog <FiChevronRight size={18} className="transition-transform duration-300 group-hover/btn:translate-x-1.5" />
                </ActionButton>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ===== ABOUT US SECTION ===== */}
      <section id="about" className="min-h-screen pt-32 pb-12 flex flex-col justify-center bg-[#0a0a0a] border-y border-[#2a2a2a] relative">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center w-full">
          <div className="reveal">
            <span className="font-['Dancing_Script'] text-3xl md:text-4xl text-[#43B062] mb-2 block tracking-wide">
              Who We Are
            </span>
            <h3 className="text-3xl md:text-5xl font-serif font-normal text-white mb-6 leading-tight">Your Trusted Gear Partner</h3>
            <p className="text-gray-400 mb-8 leading-relaxed text-lg">
              Serving musicians, event organizers, and artists in Kuruwita and beyond since 2020. At T.P. Sound & Musical Gear Rentals, we provide top-tier audio equipment, backlines, and instruments to bring your events to life.
            </p>
            <div className="space-y-6">
              {features.map((feature, i) => (
                <div key={i} className={`flex gap-4 reveal delay-${(i + 1) * 100}`}>
                  <div className="w-10 h-10 rounded-full bg-[#43B062]/10 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-[#43B062] font-bold text-sm">✓</span>
                  </div>
                  <div>
                    <h4 className="text-white font-semibold text-base mb-1">{feature.title}</h4>
                    <p className="text-gray-500 text-sm">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative reveal delay-200 group">
            <div className="absolute -inset-2 bg-gradient-to-r from-[#43B062] to-emerald-600 rounded-2xl blur-md opacity-10 group-hover:opacity-20 transition-all duration-700"></div>
            <div className="relative rounded-2xl border border-[#2a2a2a] overflow-hidden w-full h-[450px] transition-transform duration-700 ease-out group-hover:scale-[1.02] shadow-xl group-hover:shadow-[0_20px_40px_-10px_rgba(67,176,98,0.2)]">
              <img
                src={whoweareImg}
                alt="About TP Sound"
                className="w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out pointer-events-none"></div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FAQ SECTION (accordion) ===== */}
      <section id="faq" className="min-h-screen pt-32 pb-12 flex flex-col justify-center bg-[#0f0f0f] relative">
        <div className="max-w-4xl mx-auto px-6 w-full">
          <div className="text-center mb-8 reveal">
            <span className="font-['Dancing_Script'] text-3xl md:text-4xl text-[#43B062] mb-1 block tracking-wide">
              Got Questions?
            </span>
            <h2 className="text-2xl md:text-3xl font-serif font-normal text-white mb-2">Frequently Asked Questions</h2>
            <p className="text-gray-400 max-w-xl mx-auto text-xs md:text-sm">Find quick answers to common questions about our rental process and policies.</p>
          </div>

          <div className="space-y-3 reveal delay-100">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className={`bg-[#131313] border rounded-lg overflow-hidden transition-all duration-300 ${openFaq === index ? 'border-[#43B062]/50 shadow-[0_0_15px_rgba(67,176,98,0.1)]' : 'border-[#2a2a2a] hover:border-gray-600'}`}
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full flex justify-between items-center p-4 text-left focus:outline-none hover:bg-white/[0.02] transition-colors duration-200 active:bg-white/[0.04]"
                >
                  <span className={`font-medium text-sm md:text-base transition-colors duration-300 ${openFaq === index ? 'text-[#43B062]' : 'text-gray-200'}`}>
                    {faq.q}
                  </span>

                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300 ${openFaq === index ? 'bg-[#43B062] text-black' : 'bg-[#1a1a1a] text-gray-400'}`}>
                    <FiChevronDown
                      size={16}
                      className={`transition-transform duration-300 ${openFaq === index ? 'rotate-180' : ''}`}
                    />
                  </div>
                </button>

                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${openFaq === index ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}
                >
                  <div className="p-4 pt-0 text-gray-400 text-xs md:text-sm leading-relaxed border-t border-[#2a2a2a]/50 mt-1">
                    {faq.a}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CONTACT US SECTION ===== */}
      <section id="contact" className="min-h-screen pt-32 pb-12 flex flex-col justify-center bg-[#0a0a0a] border-t border-[#2a2a2a] relative">
        <div className="max-w-5xl mx-auto px-6 w-full">
          <div className="text-center mb-8 reveal">
            <span className="font-['Dancing_Script'] text-2xl md:text-3xl text-[#43B062] mb-1 block tracking-wide">
              Contact Us
            </span>
            <h2 className="text-3xl md:text-4xl font-serif font-normal text-white mb-3">Get in Touch</h2>
            <p className="text-gray-400 max-w-xl mx-auto text-sm">Have questions about our gear or need a custom quote for your event? Reach out to us.</p>
          </div>

          <div className="bg-[#131313] border border-[#2a2a2a] rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-xl reveal delay-100">

            {/* Info panel */}
            <div className="bg-[#0f0f0f] p-8 md:w-2/5 border-b md:border-b-0 md:border-r border-[#2a2a2a] relative overflow-hidden flex flex-col justify-center">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#43B062] rounded-full blur-[80px] opacity-10"></div>

              <h3 className="text-xl font-bold text-white mb-2">Contact Info</h3>
              <p className="text-gray-400 text-xs mb-8">We're happy to help you plan the perfect musical experience.</p>

              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20 flex items-center justify-center flex-shrink-0">
                    <FiClock className="text-[#43B062]" size={18} />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-xs mb-0.5 tracking-wider">OPENING HOURS</p>
                    <p className="text-gray-400 text-sm">Mon - Sun, 8:00 AM - 5:00 PM</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20 flex items-center justify-center flex-shrink-0">
                    <FiPhone className="text-[#43B062]" size={18} />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-xs mb-0.5 tracking-wider">CALL FOR BOOKING</p>
                    <p className="text-gray-400 text-sm">+94 71 551 9846</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#43B062]/10 border border-[#43B062]/20 flex items-center justify-center flex-shrink-0">
                    <FiMapPin className="text-[#43B062]" size={18} />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-xs mb-0.5 tracking-wider">LOCATION</p>
                    <p className="text-gray-400 text-sm">No. 45, Main Street, Kuruwita</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Inquiry form — FormSubmit sends entries directly to the client's email */}
            <div className="p-8 md:w-3/5 bg-[#131313]">
              <h3 className="text-lg font-bold text-white mb-4">Send us a Message</h3>

              {/* Success/error feedback is handled via toast notifications */}

              <form onSubmit={handleContactSubmit} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Full Name *</label>
                    <input
                      type="text"
                      name="name"
                      required
                      value={contactForm.name}
                      onChange={handleContactChange}
                      placeholder="John Doe"
                      className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-md p-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] focus:shadow-[0_0_12px_rgba(67,176,98,0.15)] transition-all duration-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Phone Number *</label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      value={contactForm.phone}
                      onChange={handleContactChange}
                      placeholder="+94 77 000 0000"
                      className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-md p-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] focus:shadow-[0_0_12px_rgba(67,176,98,0.15)] transition-all duration-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-1">Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={contactForm.email}
                    onChange={handleContactChange}
                    placeholder="you@example.com"
                    className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-md p-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] focus:shadow-[0_0_12px_rgba(67,176,98,0.15)] transition-all duration-300"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-1">Your Message *</label>
                  <textarea
                    rows="3"
                    name="message"
                    required
                    value={contactForm.message}
                    onChange={handleContactChange}
                    placeholder="Write your message here..."
                    className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-md p-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] focus:shadow-[0_0_12px_rgba(67,176,98,0.15)] transition-all duration-300 resize-none"
                  ></textarea>
                </div>

                <ActionButton
                  type="submit"
                  disabled={sending}
                  className="w-full py-3 mt-2 text-sm rounded-md"
                >
                  {sending ? (
                    <>Sending...</>
                  ) : (
                    <>Send Message <FiSend size={16} className="transition-transform duration-300 group-hover/btn:translate-x-1 group-hover/btn:-translate-y-0.5" /></>
                  )}
                </ActionButton>
              </form>
            </div>

          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default Home;