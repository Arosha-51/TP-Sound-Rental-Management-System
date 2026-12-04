// ===== IMAGE ADJUST MODAL =====
// Lets the user preview a selected image inside a circular crop frame,
// reposition it by dragging, and zoom via a slider. Confirming returns
// the offset/zoom values to the parent, which applies the final crop.
// Buttons reuse the app-wide ActionButton effect set (shine sweep +
// ripple + lift/scale + glow shadow).

import { useRef, useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';

const FRAME = 200; // preview frame size (px)

// ===== EFFECT BUTTON =====
// Self-contained button that brings the ActionButton effects (ripple,
// shine sweep, lift/scale) to the modal's cancel/confirm pair.
// variant: 'ghost' (Cancel) | 'primary' (Confirm)
function EffectButton({ children, onClick, full = false, variant = 'primary', className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const variants = {
    primary:
      'bg-[#43B062] text-black hover:bg-[#4dc76f] ' +
      'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#131313] border border-[#2a2a2a] text-gray-300 hover:text-white hover:border-white/40 ' +
      'shadow-none hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)]',
  };

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-medium rounded-lg px-5 py-2.5 text-sm cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75';

  // Spawn a ripple centered on the click point, auto-remove it after
  // its animation, then forward the event to the caller's handler.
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

  // Shine sweep color: white for primary, green-tinted for ghost
  const sweepCls =
    variant === 'primary'
      ? 'bg-gradient-to-r from-transparent via-white/25 to-transparent'
      : 'bg-gradient-to-r from-transparent via-[#43B062]/20 to-transparent';

  return (
    <button
      onClick={handleClick}
      className={`${base} ${variants[variant]} ${full ? 'flex-1' : ''} ${className}`}
      {...props}
    >
      {/* Shine sweep layer */}
      {variant !== 'ghost' ? (
        <span className="absolute inset-0 pointer-events-none">
          <span
            className={`absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%] ${sweepCls}`}
          ></span>
        </span>
      ) : (
        <span className="absolute inset-0 pointer-events-none">
          <span
            className={`absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%] ${sweepCls}`}
          ></span>
        </span>
      )}

      {/* Ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none animate-[ripple_0.6s_ease-out_forwards]"
          style={{ width: r.size, height: r.size, left: r.x, top: r.y }}
        ></span>
      ))}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

const ImageAdjustModal = ({ open, imageSrc, onConfirm, onClose }) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const dragging = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });

  // Reset position and zoom each time the modal opens
  useEffect(() => {
    if (open) {
      setOffset({ x: 0, y: 0 });
      setZoom(1);
    }
  }, [open]);

  if (!open || !imageSrc) return null;

  // ===== DRAG LOGIC =====
  // Mouse-based repositioning inside the preview frame. The offset is
  // tracked between mousedown/up so the image follows the cursor live;
  // modal-level mouseup/mouseleave ends the drag even outside the frame.
  const handleMouseDown = (e) => {
    e.preventDefault();
    dragging.current = true;
    startPos.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };
  const handleMouseMove = (e) => {
    if (!dragging.current) return;
    setOffset({
      x: e.clientX - startPos.current.x,
      y: e.clientY - startPos.current.y,
    });
  };
  const handleMouseUp = () => {
    dragging.current = false;
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm"></div>

      <div className="relative bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-8 max-w-sm w-full shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"
        >
          <FiX size={20} />
        </button>

        <h3 className="text-xl font-semibold mb-1">Adjust Photo</h3>
        <p className="text-gray-400 text-sm mb-6">
          Drag the image to reposition and use the slider to zoom.
        </p>

        {/* ===== PREVIEW FRAME ===== */}
        {/* Circular crop window the user drags the image within */}
        <div
          className="relative w-[200px] h-[200px] mx-auto rounded-full overflow-hidden border-4 border-[#43B062] shadow-[0_0_25px_rgba(67,176,98,0.4)] cursor-move select-none"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        >
          <img
            src={imageSrc}
            alt="preview"
            draggable="false"
            className="absolute pointer-events-none"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          />
        </div>

        {/* Zoom Slider */}
        <div className="mt-6 flex items-center gap-3">
          <span className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Zoom</span>
          <input
            type="range"
            min="1"
            max="2"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1 accent-[#43B062]"
          />
        </div>

        {/* ===== ACTIONS ===== */}
        <div className="flex gap-3 mt-8">
          <EffectButton
            variant="ghost"
            onClick={onClose}
          >
            Cancel
          </EffectButton>
          <EffectButton
            variant="primary"
            onClick={() => onConfirm({ offset, zoom })}
          >
            Confirm
          </EffectButton>
        </div>
      </div>
    </div>
  );
};

export default ImageAdjustModal;