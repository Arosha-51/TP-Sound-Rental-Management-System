/* Loader — Global loading animation with spinning icon + "Please wait" text.
   Used across all pages for consistent loading states.
   Props:
     size  ('sm' | 'md' | 'lg')
     text  (string)
     full  (boolean - fixed fullscreen overlay, always centered no matter the scroll)
     dim   (boolean - show dark backdrop behind loader, default true when full) */
import { FiLoader } from 'react-icons/fi';

const Loader = ({ size = 'md', text = 'Please wait...', full = false, dim = true }) => {
  const sizeMap = {
    sm: { icon: 'w-4 h-4', text: 'text-xs' },
    md: { icon: 'w-8 h-8', text: 'text-sm' },
    lg: { icon: 'w-12 h-12', text: 'text-base' },
  };
  const s = sizeMap[size] || sizeMap.md;

  // full => screen eke m Hidhe fixed wela sithee, scroll kalath wenas wenne nahe
  const wrapperCls = full
    ? `fixed inset-0 z-[60] flex items-center justify-center ${
        dim ? 'bg-[#0f0f0f]/80 backdrop-blur-sm' : 'pointer-events-none'
      }`
    : 'flex flex-col items-center justify-center gap-3 py-10';

  return (
    <div className={wrapperCls} role="status" aria-live="polite" aria-busy="true">
      <div className="flex flex-col items-center gap-3">
        {/* Spinning icon with pulsing neon glow ring */}
        <div className="relative flex items-center justify-center">
          <span
            className="absolute w-12 h-12 rounded-full border-2 border-[#43B062]/20
                       animate-ping"
          />
          <FiLoader
            className={`${s.icon} text-[#43B062] animate-spin
                        drop-shadow-[0_0_10px_rgba(67,176,98,0.6)]`}
          />
        </div>

        {/* "Please wait" text with blinking dots */}
        <p className={`${s.text} text-gray-400 tracking-wide flex items-center`}>
          {text}
          <span className="tp-blink-dots ml-1 flex">
            <span>.</span><span>.</span><span>.</span>
          </span>
        </p>
      </div>
    </div>
  );
};

export default Loader;