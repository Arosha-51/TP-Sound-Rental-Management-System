import { useNavigate, useLocation } from 'react-router-dom';
import { FiX, FiLogIn, FiUserPlus, FiLock } from 'react-icons/fi';

/* =====================================================================
   AuthRequiredModal — Guest user kenek Book Now click kalama ena popup
   Professional pattern: browsing free, but booking requires an account
   ===================================================================== */
function AuthRequiredModal({ open, onClose, feature = 'Book Now' }) {
  const navigate = useNavigate();
  const location = useLocation();

  if (!open) return null;

  const goAuth = (path) => {
    onClose();
    // Login/register wela iyata ara page ekata walikenna (state.from eken)
    navigate(path, { state: { from: location.pathname + location.search } });
  };

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center px-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <section
        role="dialog"
        aria-modal="true"
        className="relative bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
      >
        {/* Top neon line */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-60" />

        <div className="p-8 text-center">
          {/* Lock icon */}
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-[#43B062]/10 border border-[#43B062]/30 flex items-center justify-center shadow-[0_0_25px_rgba(67,176,98,0.2)]">
            <FiLock size={26} className="text-[#43B062]" />
          </div>

          <h2 className="text-2xl font-serif text-white tracking-tight">
            Sign in to continue
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed mt-3">
            You can browse the full catalog freely — but to{' '}
            <span className="text-[#43B062] font-medium">{feature}</span>, you need a free
            T.P. Sound account.
          </p>

          {/* Actions */}
          <div className="flex flex-col gap-3 mt-7">
            <button
              onClick={() => goAuth('/register')}
              className="w-full flex items-center justify-center gap-2 bg-[#43B062] text-black font-bold text-sm rounded-lg px-5 py-3 cursor-pointer
                         transition-all duration-300 ease-out hover:bg-[#4dc76f] hover:-translate-y-0.5
                         shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)]
                         hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65)] active:scale-[0.97]"
            >
              <FiUserPlus size={16} />
              Create Free Account
            </button>

            <button
              onClick={() => goAuth('/login')}
              className="w-full flex items-center justify-center gap-2 bg-[#131313] border border-[#2a2a2a] text-gray-200 text-sm font-medium rounded-lg px-5 py-3 cursor-pointer
                         transition-all duration-300 ease-out hover:text-white hover:border-white/40 hover:bg-white/5
                         active:scale-[0.97]"
            >
              <FiLogIn size={16} />
              I Already Have an Account
            </button>

            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-300 text-xs font-medium mt-1 cursor-pointer transition-colors"
            >
              Keep browsing the catalog
            </button>
          </div>
        </div>

        {/* Close X */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 bg-[#131313] border border-[#2a2a2a] text-gray-400 hover:text-white hover:border-white/40 p-2 rounded-full transition-all cursor-pointer"
        >
          <FiX size={18} />
        </button>
      </section>
    </div>
  );
}

export default AuthRequiredModal;