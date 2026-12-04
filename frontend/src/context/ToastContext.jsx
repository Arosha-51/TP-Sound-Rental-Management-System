import { createContext, useCallback, useMemo, useRef, useContext } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import { FiCheckCircle, FiXCircle, FiInfo, FiX } from 'react-icons/fi';

const ToastContext = createContext(null);

// ===== TOAST SOUND =====
// Synthesizes a soft "pop + chime" notification sound via the Web
// Audio API, so no audio files are needed. Two oscillator layers
// (a low blip and a high ping) blend for a subtle premium feel,
// with an extra low thud layer added for error toasts.
const playToastSound = (type) => {
  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    // Reuse a single AudioContext (browsers cap at ~6 anyway)
    if (!playToastSound.ctx) playToastSound.ctx = new AudioCtx();
    const ctx = playToastSound.ctx;

    // Satisfy browser autoplay policy: resume a suspended context
    if (ctx.state === 'suspended') ctx.resume();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.connect(ctx.destination);

    /* ---------- Layer 1: soft "pop" (low sine blip) ---------- */
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(type === 'error' ? 380 : 520, now);
    pop.frequency.exponentialRampToValueAtTime(
      type === 'error' ? 220 : 780,
      now + 0.12
    );
    // Intentionally very low volume so the cue stays unobtrusive
    popGain.gain.setValueAtTime(0.085, now);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    pop.connect(popGain).connect(master);
    pop.start(now);
    pop.stop(now + 0.15);

    /* ---------- Layer 2: glassy "sparkle" (high ping) ---------- */
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(type === 'error' ? 660 : 1180, now + 0.04);
    ping.frequency.exponentialRampToValueAtTime(
      type === 'error' ? 440 : 1560,
      now + 0.25
    );
    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.linearRampToValueAtTime(0.04, now + 0.08); // soft fade-in
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    ping.connect(pingGain).connect(master);
    ping.start(now + 0.04);
    ping.stop(now + 0.35);

    // Error toasts get a third low triangle-wave layer for weight
    if (type === 'error') {
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(160, now);
      thud.frequency.exponentialRampToValueAtTime(80, now + 0.18);
      thudGain.gain.setValueAtTime(0.06, now);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      thud.connect(thudGain).connect(master);
      thud.start(now);
      thud.stop(now + 0.22);
    }
  } catch {
    // Any sound failure must never break the toast UI — silent skip
  }
};

// ===== PREMIUM GLASS TOAST CARD =====
// Renders the animated toast body: a frosted-glass card with a
// neon accent bar and glowing icon, color-coded per toast type.
// Motion drives the spring slide-in/out based on toast visibility.
const GlassToastCard = ({ t, type, title, message }) => {
  const config = {
    success: {
      icon: <FiCheckCircle size={22} />,
      iconBg: 'radial-gradient(circle at 30% 30%, #5fd883, #1DB954)',
      accent: 'linear-gradient(180deg, #43B062 0%, #1DB954 100%)',
      accentGlow: '0 0 14px rgba(67, 176, 98, 0.6)',
      borderColor: 'rgba(67, 176, 98, 0.35)',
      outerGlow: '0 0 26px rgba(67, 176, 98, 0.12)',
    },
    error: {
      icon: <FiXCircle size={22} />,
      iconBg: 'radial-gradient(circle at 30% 30%, #ff7b7b, #ef4444)',
      accent: 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)',
      accentGlow: '0 0 14px rgba(239, 68, 68, 0.6)',
      borderColor: 'rgba(239, 68, 68, 0.35)',
      outerGlow: '0 0 26px rgba(239, 68, 68, 0.12)',
    },
    info: {
      icon: <FiInfo size={22} />,
      iconBg: 'radial-gradient(circle at 30% 30%, #7cb8ff, #3b82f6)',
      accent: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
      accentGlow: '0 0 14px rgba(59, 130, 246, 0.6)',
      borderColor: 'rgba(59, 130, 246, 0.35)',
      outerGlow: '0 0 26px rgba(59, 130, 246, 0.12)',
    },
  }[type] || {};

  return (
    <motion.div
      initial={{ opacity: 0, x: 320, y: 24, scale: 0.9 }}
      animate={
        t.visible
          ? { opacity: 1, x: 0, y: 0, scale: 1 }
          : { opacity: 0, x: 320, scale: 0.9 }
      }
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 26,
        mass: 0.9,
      }}
      className="relative flex items-center gap-3.5 overflow-hidden
                 min-w-[340px] max-w-[400px]
                 px-5 py-4 pl-6 rounded-2xl"
      style={{
        background: 'rgba(30, 30, 30, 0.65)',
        backdropFilter: 'blur(18px) saturate(160%)',
        WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        border: `1px solid ${config.borderColor}`,
        boxShadow: `0 10px 40px rgba(0, 0, 0, 0.5), ${config.outerGlow}`,
      }}
    >
      {/* ===== Neon Accent Bar ===== */}
      <span
        className="absolute left-0 top-0 bottom-0 w-[4px]"
        style={{ background: config.accent, boxShadow: config.accentGlow }}
      />

      {/* ===== Glass Shine Highlight ===== */}
      <span
        className="absolute top-0 left-0 right-0 h-[1px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 10%, rgba(255,255,255,0.18) 50%, transparent 90%)',
        }}
      />

      {/* ===== Glowing Icon ===== */}
      <div
        className="flex items-center justify-center flex-shrink-0
                   w-11 h-11 rounded-full text-black"
        style={{ background: config.iconBg, boxShadow: config.accentGlow }}
      >
        {config.icon}
      </div>

      {/* ===== Title + Message ===== */}
      <div className="flex-1 min-w-0">
        <p className="text-white font-bold text-[14px] leading-tight tracking-tight">
          {title}
        </p>
        {message && (
          <p className="text-gray-400 text-xs leading-relaxed mt-1 break-words">
            {message}
          </p>
        )}
      </div>

      {/* ===== Close Button ===== */}
      <button
        onClick={() => toast.dismiss(t.id)}
        className="flex-shrink-0 text-gray-500 hover:text-white transition-all duration-200
                   hover:rotate-90 cursor-pointer bg-transparent border-none p-1"
        aria-label="Close notification"
      >
        <FiX size={15} />
      </button>
    </motion.div>
  );
};

// ===== PROVIDER =====
// Exposes success/error/info helpers, plays the toast sound with a
// short throttle to avoid audio spam from rapid page-load toasts,
// and mounts the global <Toaster> container.
export const ToastProvider = ({ children }) => {
  const lastSoundAt = useRef(0);

  const showToast = useCallback((type, title, message = '') => {
    const safeType = ['success', 'error', 'info'].includes(type) ? type : 'info';

    // Throttle to 150ms so bursts of toasts don't stack sounds
    const now = Date.now();
    if (now - lastSoundAt.current > 150) {
      lastSoundAt.current = now;
      playToastSound(safeType);
    }

    toast.custom(
      (t) => <GlassToastCard t={t} type={safeType} title={title} message={message} />,
      { duration: 4500, position: 'top-right' }
    );
  }, []);

  const contextValue = useMemo(
    () => ({
      showToast,
      success: (title, msg) => showToast('success', title, msg),
      error: (title, msg) => showToast('error', title, msg),
      info: (title, msg) => showToast('info', title, msg),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <Toaster
        position="top-right"
        containerStyle={{ top: 24, right: 24 }}
        gutter={14}
        toastOptions={{ duration: 4500 }}
      />
    </ToastContext.Provider>
  );
};

// ===== HOOK =====
// Usage in components:
//   import { useToast } from '../context/ToastContext';
//   const { showToast, success, error, info } = useToast();
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

export default ToastContext;