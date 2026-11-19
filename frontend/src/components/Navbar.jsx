import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import logo from '../assets/Logo.png';
import { FiSearch, FiMenu, FiX } from 'react-icons/fi'; // FiSettings අයින් කළා

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname !== '/') return;

    const handleScroll = () => {
      const sections = ['home', 'catalog-preview', 'about', 'faq', 'contact']; 
      let current = 'home';

      for (const section of sections) {
        const element = document.getElementById(section);
        if (element) {
          const rect = element.getBoundingClientRect();
          if (rect.top <= 150) {
            current = section;
          }
        }
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const handleNavClick = (sectionId) => {
    setActiveSection(sectionId);
    setIsMobileMenuOpen(false);
    
    if (sectionId === 'home' && location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: sectionId } });
    } else {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/catalog?search=${encodeURIComponent(searchTerm)}`);
      setSearchTerm('');
    }
  };

  return (
    <header className="fixed top-5 left-1/2 transform -translate-x-1/2 w-[98%] max-w-[1400px] z-50">
      
      <div className="bg-white/5 backdrop-blur-3xl border border-white/20 rounded-2xl px-4 lg:px-6 h-16 lg:h-[72px] relative flex justify-between items-center shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] transition-all duration-300">
        
        {/* LEFT: Logo & Search Bar */}
        <div className="flex items-center gap-4 z-10">
          <div className="flex items-center gap-2 lg:gap-3 cursor-pointer shrink-0" onClick={() => handleNavClick('home')}>
            <img src={logo} alt="TP Sound Logo" className="w-8 h-8 lg:w-10 lg:h-10 object-contain drop-shadow-md" />
            <div className="flex flex-col whitespace-nowrap hidden sm:flex">
              <h1 className="text-[#43B062] font-bold text-sm lg:text-base leading-tight drop-shadow-sm">TP Sound &</h1>
              <p className="text-gray-300 text-[8px] lg:text-[9px] tracking-widest uppercase">Musical Gear Rentals</p>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="hidden md:flex relative group w-48 lg:w-64 ml-2">
            <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-[#43B062] transition-colors" size={16}/>
            <input
              type="text"
              placeholder="Search gear..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:bg-white/10 focus:border-[#43B062]/50 transition-all duration-300"
            />
          </form>
        </div>

        {/* CENTER: Desktop Navigation Links */}
        <nav className="hidden md:flex items-center justify-center gap-1 lg:gap-2 absolute left-1/2 -translate-x-1/2">
          <button 
            onClick={() => handleNavClick('home')} 
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'home' ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]' : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Home
          </button>
          
          <Link 
            to="/catalog" 
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/catalog' ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]' : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Catalog
          </Link>
          
          <button 
            onClick={() => handleNavClick('about')} 
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'about' ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]' : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            About
          </button>
          
          <button 
            onClick={() => handleNavClick('contact')} 
            className={`px-3 lg:px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
              location.pathname === '/' && activeSection === 'contact' ? 'text-[#0f0f0f] bg-[#43B062] shadow-[0_0_15px_rgba(67,176,98,0.5)]' : 'text-gray-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Contact
          </button>
        </nav>

        {/* RIGHT: Actions */}
        <div className="flex items-center gap-2 lg:gap-4 z-10">
          
          {/* FAQ - පොඩ්ඩක් පොඩි කළා */}
          <button 
            onClick={() => handleNavClick('faq')} 
            className={`hidden md:block text-xs lg:text-sm font-medium px-2 py-1.5 rounded-lg transition-all duration-300 mr-2 ${
              location.pathname === '/' && activeSection === 'faq' ? 'text-[#43B062]' : 'text-gray-400 hover:text-[#43B062] hover:bg-white/5'
            }`}
          >
            FAQ
          </button>

          {/* Sign In Button */}
          <button 
            onClick={() => navigate('/login')} 
            className="hidden md:block text-white border border-white/20 hover:border-white/40 hover:bg-white/10 transition-all duration-300 text-sm font-medium px-4 lg:px-5 py-2 rounded-lg"
          >
            Sign In
          </button>
          
          {/* Sign Up Button */}
          <button 
            onClick={() => navigate('/register')} 
            className="hidden md:block bg-[#43B062] text-black px-4 lg:px-5 py-2 rounded-lg font-bold text-sm transition-all duration-300 hover:bg-green-400 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(67,176,98,0.6)]"
          >
            Sign Up
          </button>

          {/* Mobile Menu Toggle Button */}
          <button 
            className="md:hidden text-gray-200 hover:text-white p-2"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <div 
        className={`md:hidden mt-3 overflow-hidden transition-all duration-300 ease-in-out bg-white/5 backdrop-blur-3xl border border-white/20 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] ${
          isMobileMenuOpen ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0 border-transparent'
        }`}
      >
        <div className="px-6 py-5 flex flex-col gap-4">
          
          <form onSubmit={handleSearchSubmit} className="relative group w-full">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-300 group-focus-within:text-[#43B062] transition-colors" size={16}/>
            <input
              type="text"
              placeholder="Search gear..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-11 pr-4 py-2.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:bg-white/10 focus:border-[#43B062]/50"
            />
          </form>

          <div className="flex flex-col gap-1">
            <button 
              onClick={() => handleNavClick('home')} 
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'home' ? 'text-[#0f0f0f] bg-[#43B062]' : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Home
            </button>
            <Link 
              to="/catalog" 
              onClick={() => setIsMobileMenuOpen(false)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/catalog' ? 'text-[#0f0f0f] bg-[#43B062]' : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Catalog
            </Link>
            <button 
              onClick={() => handleNavClick('about')} 
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'about' ? 'text-[#0f0f0f] bg-[#43B062]' : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              About Us
            </button>
            <button 
              onClick={() => handleNavClick('faq')} 
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'faq' ? 'text-[#0f0f0f] bg-[#43B062]' : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              FAQ
            </button>
            <button 
              onClick={() => handleNavClick('contact')} 
              className={`text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                location.pathname === '/' && activeSection === 'contact' ? 'text-[#0f0f0f] bg-[#43B062]' : 'text-gray-200 hover:text-white hover:bg-white/10'
              }`}
            >
              Contact
            </button>
          </div>

          <div className="flex flex-col gap-1 pt-3 border-t border-white/10">
            <button 
              onClick={() => { navigate('/login'); setIsMobileMenuOpen(false); }} 
              className="w-full text-left px-4 py-2 text-sm font-medium text-gray-200 hover:text-white rounded-lg hover:bg-white/10"
            >
              Sign In
            </button>
            <button 
              onClick={() => { navigate('/register'); setIsMobileMenuOpen(false); }} 
              className="w-full text-left px-4 py-2 text-sm font-medium text-[#43B062] hover:text-green-400 rounded-lg hover:bg-white/10"
            >
              Sign Up
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;