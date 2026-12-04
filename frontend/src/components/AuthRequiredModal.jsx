import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiX, FiLogIn, FiUserPlus, FiLock, FiShield } from 'react-icons/fi';

// ===== AUTH REQUIRED MODAL =====
// Shown when a guest hits an account-gated action like "Book Now".
// The pattern here is benefit-first: browsing stays free, so the copy
// sells the value of an account ("reserve your gear in minutes")
// rather than blocking the user outright. Captures the current path so
// the user is returned to the exact page they were on after login.
function AuthRequiredModal({ open, onClose, feature = 'Book Now' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const cardRef = useRef(null);

  // ===== ESC close, scroll lock, focus management =====
  // Runs the standard a11y setup while the modal is open: ESC to close,
  // lock background scrolling, and auto-focus the first action button.
  // The cleanup restores the previous scroll state.
  useEffect(() => {
    if (!open) return;

    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const t = setTimeout(() => {
      const firstBtn = cardRef.current?.querySelector('button');
      if (firstBtn) firstBtn.focus();
    }, 50);

    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = prevOverflow;
      clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;

  // Close the modal and navigate to login/register, remembering the
  // current path so the auth flow can redirect back afterwards.
  const goAuth = (path) => {
    onClose();
    navigate(path, { state: { from: location.pathname + location.search } });
  };

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center px-4
                 animate-[authFade_0.25s_ease-out_forwards]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Blurred backdrop */}
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md" />

      <section
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-required-title"
        className="relative bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl w-full max-w-md overflow-hidden
                   shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8),0_0_60px_-15px_rgba(67,176,98,0.15)]
                   animate-[authSlide_0.35s_cubic-bezier(0.16,1,0.3,1)_forwards]"
      >
        {/* ===== TOP NEON ACCENT ===== */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#43B062] to-transparent opacity-60" />

        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-10 bg-[#131313] border border-[#2a2a2a] text-gray-400
                     hover:text-white hover:border-[#43B062] hover:bg-[#43B062]/10
                     w-9 h-9 flex items-center justify-center rounded-full transition-all duration-300 cursor-pointer"
        >
          <FiX size={16} />
        </button>

        <div className="p-8 text-center">
          {/* ===== LOCK ICON WITH PULSING GLOW ===== */}
          <div className="relative w-16 h-16 mx-auto mb-5">
            <span className="absolute inset-0 rounded-full bg-[#43B062]/20 blur-xl animate-[authPulse_2.5s_ease-in-out_infinite]" />
            <div className="relative w-16 h-16 rounded-full bg-[#43B062]/10 border border-[#43B062]/30
                            flex items-center justify-center shadow-[0_0_25px_rgba(67,176,98,0.2)]">
              <FiLock size={26} className="text-[#43B062]" />
            </div>
          </div>

          {/* ===== HEADLINE & SUB-COPY ===== */}
          {/* Benefit-first copy keeps the guest in control; the register
              button is visually primary, since conversion is the goal. */}
          <h2 id="auth-required-title" className="text-2xl font-serif text-white tracking-tight">
            Sign in to continue
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed mt-3 max-w-xs mx-auto">
            Create a free T.P. Sound account to reserve your gear in minutes —
            or sign in if you're already a member.
          </p>

          {/* ===== ACTION BUTTONS ===== */}
          <div className="flex flex-col gap-3 mt-7">
            <button
              onClick={() => goAuth('/register')}
              className="group relative w-full flex items-center justify-center gap-2 overflow-hidden
                         bg-[#43B062] text-black font-bold text-sm rounded-lg px-5 py-3 cursor-pointer
                         transition-all duration-300 ease-out hover:bg-[#4dc76f] hover:-translate-y-0.5
                         shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)]
                         hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65)]
                         active:scale-[0.97]"
            >
              {/* Shine sweep on hover */}
              <span className="absolute inset-0 pointer-events-none">
                <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%]
                                 bg-gradient-to-r from-transparent via-white/25 to-transparent
                                 skew-x-[-20deg] transition-transform duration-700 ease-out
                                 group-hover:translate-x-[350%]" />
              </span>
              <FiUserPlus size={16} className="relative z-10" />
              <span className="relative z-10">Create Free Account</span>
            </button>

            <button
              onClick={() => goAuth('/login')}
              className="w-full flex items-center justify-center gap-2 bg-[#131313] border border-[#2a2a2a]
                         text-gray-200 text-sm font-medium rounded-lg px-5 py-3 cursor-pointer
                         transition-all duration-300 ease-out
                         hover:text-white hover:border-[#43B062]/60 hover:bg-[#43B062]/5
                         hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <FiLogIn size={16} />
              I Already Have an Account
            </button>

            {/* Dismiss and keep the guest browsing without an account */}
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-300 text-xs font-medium mt-1 cursor-pointer transition-colors"
            >
              Keep browsing the catalog
            </button>
          </div>
        </div>

        {/* ===== TRUST FOOTER ===== */}
        {/* Small reassurance strip; converts better than security
            wording buried in body text. */}
        <div className="px-8 pb-7">
          <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500
                          bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg py-2.5 px-3">
            <FiShield size={13} className="text-[#43B062] shrink-0" />
            <span>Secured &amp; encrypted — your details stay private.</span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AuthRequiredModal;