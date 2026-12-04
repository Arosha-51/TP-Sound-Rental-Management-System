import { useState, useRef, useEffect, useContext } from 'react';
import axios from 'axios';
import {
  FiUser, FiMail, FiPhone, FiMapPin, FiEdit3, FiCamera,
  FiCheck, FiX, FiAlertTriangle, FiTrash2,
} from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import ImageAdjustModal from '../components/ImageAdjustModal';
import { cropImage } from '../utils/imageResize';
import ToastContext from '../context/ToastContext';
// Shared API config and auth helpers come from AuthContext, so this page
// never duplicates API_URL, token handling, or user parsing logic locally.
import { API_URL, buildAuthHeaders, getStoredToken, clearSession, useAuth } from '../context/AuthContext';

const useToast = () => useContext(ToastContext);

// ===== PHONE FORMAT HELPERS =====
// Canonical backend storage format is 07XXXXXXXX (10 digits, leading zero).
// The UI works with 9 digits after a fixed "+94" prefix and converts on the
// boundaries: stored 07... -> display 9 digits, entered 9 digits -> store 0+....
//
// Extracts the 9 local digits (no leading zero) from any stored phone format:
//   0771234567  -> 771234567
//   +94771234567 -> 771234567
//   94771234567  -> 771234567
const toLocalDigits = (phone) => {
  if (!phone || typeof phone !== 'string') return '';
  let d = phone.replace(/[^0-9]/g, '');
  if (d.startsWith('947') && d.length === 11) return d.slice(2); // +94 / 94 prefix
  return d.replace(/^0+/, ''); // strip local leading zeros
};

// ===== LOCAL ACTION BUTTON =====
// Page-specific variant of the shared button component (Navbar ships its own).
// Supports primary/ghost/edit-outline/danger styles, click-point ripples, and
// a hover shine sweep that differs for solid vs outlined variants.
function ActionButton({ children, onClick, type = 'button', disabled = false, full = false, variant = 'primary', className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const variants = {
    primary:
      'bg-[#43B062] text-black hover:bg-[#4dc76f] ' +
      'shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#1a1a1a] border border-[#2a2a2a] text-gray-300 hover:text-white hover:border-white/40 ' +
      'shadow-none hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)]',
    'edit-outline':
      'bg-[#1a1a1a] border border-[#2a2a2a] text-[#43B062] ' +
      'hover:bg-[#43B062] hover:text-black hover:border-[#43B062] ' +
      'shadow-none hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.6)]',
    danger:
      'bg-red-500/10 border border-red-500/40 text-red-400 hover:bg-red-500 hover:text-white hover:border-red-500 ' +
      'shadow-none hover:shadow-[0_12px_28px_-8px_rgba(239,68,68,0.5)]',
    'danger-solid':
      'bg-red-500 text-white hover:bg-red-600 ' +
      'shadow-[0_4px_14px_-4px_rgba(239,68,68,0.5)] ' +
      'hover:shadow-[0_12px_28px_-8px_rgba(239,68,68,0.65)]',
  };

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-medium rounded-lg px-5 py-2.5 text-sm cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:duration-75 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ' +
    'disabled:hover:scale-100 disabled:shadow-none';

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
    setTimeout(() => setRipples((r) => r.filter((i) => i.id !== ripple.id)), 600);
    if (onClick) onClick(e);
  };

  // Solid variants sweep with white shine; outlined ones with a subtle green tint
  const sweepCls =
    variant === 'primary' || variant === 'danger-solid'
      ? 'bg-gradient-to-r from-transparent via-white/25 to-transparent'
      : 'bg-gradient-to-r from-transparent via-[#43B062]/20 to-transparent';

  return (
    <button type={type} disabled={disabled} onClick={handleClick} className={`${base} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`} {...props}>
      {variant !== 'ghost' && variant !== 'danger' ? (
        <span className="absolute inset-0 pointer-events-none">
          <span
            className={`absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%] ${sweepCls}`}
          ></span>
        </span>
      ) : null}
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

// ===== MY PROFILE PAGE =====
// Lets a logged-in customer view and edit name, phone, and address, and upload
// a cropped profile photo. All requests read their token via AuthContext so it
// matches the login flow's storage key; any 401 clears the session and logs out.
// Updates also call updateUser() so the Navbar avatar/name sync instantly.
function Profile() {
  const { user, updateUser, logout } = useAuth();
  const fileInputRef = useRef(null);

  const { success: notifySuccess, error: notifyError, info: notifyInfo } = useToast();

  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileImg, setProfileImg] = useState(user?.profileImage || null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: toLocalDigits(user?.phone), // form holds 9 local digits, no leading zero
    address: user?.address || '',
  });

  // Keep the form in sync with the latest user data, but never overwrite
  // in-progress edits while the user is in edit mode
  useEffect(() => {
    if (user && !editMode) {
      setForm({ name: user.name || '', phone: toLocalDigits(user.phone), address: user.address || '' });
      setProfileImg(user.profileImage || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Fade-in reveal animations as sections scroll into view; falls back to
  // revealing everything immediately on browsers without IntersectionObserver
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('active'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            entry.target.classList.add('active');
          }
        });
      },
      { threshold: 0.1 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [user, editMode]);

  // Sri Lankan numbers: 9 digits after +94, no leading zero (e.g. 771234567)
  const sriLankaPhoneRegex = /^[1-9][0-9]{8}$/;

  // Normalizes input to digits and formats as "77 123 4567" while typing
  const handlePhoneChange = (e) => {
    let digits = e.target.value.replace(/[^0-9]/g, '');
    if (digits.startsWith('0')) digits = digits.replace(/^0+/, '');
    digits = digits.slice(0, 9);
    let display = digits;
    if (digits.length > 2) display = digits.slice(0, 2) + ' ' + digits.slice(2);
    if (digits.length > 5) display = digits.slice(0, 2) + ' ' + digits.slice(2, 5) + ' ' + digits.slice(5, 9);
    setForm({ ...form, phone: display });
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    if (!form.name.trim()) return 'Name cannot be empty.';
    const cleanPhone = form.phone.replace(/\s/g, '');
    if (!cleanPhone) return 'Contact number is required.';
    if (!sriLankaPhoneRegex.test(cleanPhone)) {
      return 'Invalid number. Enter 9 digits after +94 (e.g. 771234567) without a leading 0.';
    }
    return null;
  };

  // Maps raw validation messages to friendlier toast title/message pairs
  const validationToTitleMsg = (msg) => {
    if (msg === 'Name cannot be empty.') {
      return ['Invalid Name', 'Please enter your full name before saving.'];
    }
    if (msg === 'Contact number is required.') {
      return ['Contact Number Required', 'Please add your contact number to continue.'];
    }
    return ['Invalid Phone Number', msg];
  };

  /* ===== Session helpers (AuthContext-backed) ===== */

  // Prefers the live context user, falling back to parsed localStorage userInfo
  const getStoredUserId = () => {
    if (user?._id) return user._id;
    try {
      const raw = localStorage.getItem('userInfo');
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?._id || null;
    } catch {
      return null;
    }
  };

  // Single exit path when a request is rejected for an expired session
  const handleSessionExpired = (title = 'Session Expired', msg = 'Please log in again to continue.') => {
    notifyError(title, msg);
    clearSession(); // wipes both token and userInfo so nothing is left orphaned
    logout?.();
  };

  // Updates the shared AuthContext when available; otherwise writes userInfo
  // directly and broadcasts the change so other components stay in sync
  const applyUserUpdate = (serverData) => {
    if (updateUser) {
      updateUser(serverData);
    } else {
      try {
        localStorage.setItem('userInfo', JSON.stringify(serverData));
        window.dispatchEvent(new Event('userUpdated'));
      } catch {
        /* ignore */
      }
    }
  };

  /* ===== Profile image (crop, then immediate backend save) ===== */
  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notifyError('Invalid File Type', 'Please select an image file (JPG, PNG, etc.)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notifyError('File Too Large', 'Profile photo must be under 2MB. Please choose a smaller image.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => notifyError('Image Error', 'Failed to read image. Please try again.');
    reader.onload = () => {
      setSelectedImage(reader.result);
      setShowImageModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageConfirm = async ({ offset, zoom }) => {
    let cropped;
    try {
      cropped = await cropImage(selectedImage, offset, zoom);
    } catch {
      notifyError('Processing Failed', 'Could not process the image. Please try again.');
      return;
    }

    const userId = getStoredUserId();
    const token = getStoredToken();

    // Missing auth data means the session is effectively gone — bail out early
    // with a clear message instead of sending a request that will 401
    if (!userId || !token) {
      handleSessionExpired('Session Expired', 'Please log in again to update your profile photo.');
      setShowImageModal(false);
      setSelectedImage(null);
      return;
    }

    try {
      setUploadingPhoto(true);
      const res = await axios.put(
        `${API_URL}/users/${userId}`,
        { profileImage: cropped },
        {
          headers: buildAuthHeaders(),
          timeout: 30000,
        }
      );

      const serverData = res.data?.user || res.data;
      applyUserUpdate(serverData);
      setProfileImg(serverData.profileImage || cropped);
      setSelectedImage(null);
      setShowImageModal(false);

      notifySuccess('Photo Updated!', 'Your profile photo has been updated successfully.');
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        if (status === 401) {
          handleSessionExpired('Session Expired', 'Please log in again to update your photo.');
        } else if (status === 413) {
          notifyError('Image Too Large', 'The processed image is too large. Try a smaller photo.');
        } else {
          notifyError('Upload Failed', err.response.data?.message || 'Photo could not be saved. Press "Save Changes" to retry.');
        }
      } else if (err.code === 'ECONNABORTED') {
        notifyError('Request Timed Out', 'Photo upload took too long. Press "Save Changes" to retry.');
      } else if (err.request) {
        notifyError('Network Error', 'Cannot reach the server. Check your internet connection.');
        setProfileImg(cropped);
        setShowImageModal(false);
        setSelectedImage(null);
      } else {
        notifyError('Unexpected Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleImageModalClose = () => {
    setSelectedImage(null);
    setShowImageModal(false);
  };

  /* ===== Save profile ===== */
  const handleSave = async () => {
    const validationError = validate();
    if (validationError) {
      const [title, msg] = validationToTitleMsg(validationError);
      notifyError(title, msg);
      return;
    }

    const userId = getStoredUserId();
    if (!userId || !getStoredToken()) {
      handleSessionExpired();
      return;
    }

    try {
      setSaving(true);

      // Convert the 9 local digits to the canonical backend format 07XXXXXXXX
      const cleanPhone = form.phone.replace(/\s/g, '');
      const payloadPhone = '0' + cleanPhone;

      const res = await axios.put(
        `${API_URL}/users/${userId}`,
        { name: form.name.trim(), phone: payloadPhone, address: form.address, profileImage: profileImg },
        {
          headers: buildAuthHeaders(),
          timeout: 15000,
        }
      );

      const serverData = res.data?.user || res.data;
      applyUserUpdate(serverData);

      setForm({ name: serverData.name || '', phone: toLocalDigits(serverData.phone), address: serverData.address || '' });
      setProfileImg(serverData.profileImage || profileImg);
      setEditMode(false);
      notifySuccess('Profile Saved!', 'Your profile has been updated successfully.');
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        const serverMsg = err.response.data?.message;
        if (status === 401) {
          handleSessionExpired();
        } else if (status === 403) {
          notifyError('Not Authorized', 'You are not allowed to make this change.');
        } else if (status === 404) {
          notifyError('Account Not Found', 'Your user account could not be located.');
        } else if (status === 400) {
          notifyError('Invalid Details', serverMsg || 'Please check your inputs and try again.');
        } else if (status === 409) {
          notifyError('Phone Already In Use', serverMsg || 'This phone number belongs to another account.');
        } else {
          notifyError('Update Failed', serverMsg || 'Something went wrong. Please try again.');
        }
      } else if (err.code === 'ECONNABORTED') {
        notifyError('Request Timed Out', 'Check your connection and try again.');
      } else if (err.request) {
        notifyError('Network Error', 'Cannot reach the server. Please check your internet connection.');
      } else {
        notifyError('Unexpected Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditMode(false);
    setForm({ name: user?.name || '', phone: toLocalDigits(user?.phone), address: user?.address || '' });
    setProfileImg(user?.profileImage || null);
    notifyInfo('Edit Cancelled', 'Your changes were discarded.');
  };

  /* ===== Delete account ===== */
  const handleDeleteAccount = async () => {
    const userId = getStoredUserId();
    if (!userId || !getStoredToken()) {
      handleSessionExpired();
      return;
    }

    try {
      setDeleting(true);
      await axios.delete(`${API_URL}/users/${userId}`, {
        headers: buildAuthHeaders(),
        timeout: 15000,
      });

      // Hard redirect after wiping the session so every in-memory user
      // reference (context, localStorage listeners) is fully reset
      clearSession();
      logout?.();
      notifySuccess('Account Deleted', 'Your account and all associated data have been permanently removed.');
      window.location.href = '/';
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        if (status === 401) {
          handleSessionExpired();
        } else if (status === 403) {
          notifyError('Not Authorized', 'You are not allowed to delete this account.');
        } else if (status === 404) {
          notifyError('Account Not Found', 'Your user account could not be located.');
        } else {
          notifyError('Delete Failed', err.response.data?.message || 'Please try again.');
        }
      } else if (err.code === 'ECONNABORTED') {
        notifyError('Request Timed Out', 'Please try again.');
      } else if (err.request) {
        notifyError('Network Error', 'Cannot reach the server. Please check your internet connection.');
      } else {
        notifyError('Unexpected Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  /* ===== Not logged in ===== */
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] text-white flex flex-col" style={{ fontFamily: "'Poppins', sans-serif" }}>
        <Navbar />
        <div className="flex-grow flex flex-col items-center justify-center gap-4">
          <p className="text-gray-400">Please log in to view your profile.</p>
          <ActionButton onClick={() => (window.location.href = '/login')}>Go to Login</ActionButton>
        </div>
        <Footer />
      </div>
    );
  }

  const initials = (user.name || 'U').charAt(0).toUpperCase();

  // Display-only phone: stored 07XXXXXXXX becomes "+94 77 123 4567"
  const displayPhone = () => {
    const d = toLocalDigits(user.phone);
    if (!d) return 'Not provided';
    if (d.length > 5) return `+94 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
    if (d.length > 2) return `+94 ${d.slice(0, 2)} ${d.slice(2)}`;
    return `+94 ${d}`;
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white flex flex-col w-full" style={{ fontFamily: "'Poppins', sans-serif" }}>
      <Navbar />

      <main className="pt-32 pb-20 w-full px-6 sm:px-12 lg:px-20 flex-grow">
        {/* ===== Page Header ===== */}
        <div className="mb-10 reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="h-[1px] w-8 bg-gray-600"></div>
            <span className="text-gray-400 text-xs font-semibold tracking-[0.2em] uppercase">Account</span>
            <div className="h-[1px] w-8 bg-gray-600"></div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-5">
            <h1 className="text-4xl md:text-6xl font-serif font-normal tracking-tight leading-none">My</h1>
            <span className="font-['Dancing_Script'] text-[#43B062]/80 drop-shadow-[0_0_8px_rgba(67,176,98,0.3)] text-4xl md:text-6xl leading-none pb-1">
              Profile
            </span>
          </div>
          <p className="text-gray-400 text-sm md:text-base max-w-2xl mt-3">
            Manage your personal information and account details.
          </p>
        </div>

        {/* ===== Profile Card ===== */}
        <section className="bg-[#131313] border border-[#2a2a2a] rounded-2xl overflow-hidden reveal delay-100">
          {/* ===== Banner & Avatar ===== */}
          <div className="h-36 bg-gradient-to-r from-[#43B062]/25 via-[#43B062]/5 to-[#131313] border-b border-[#2a2a2a] relative">
            <div className="absolute -bottom-14 left-8 sm:left-12">
              <div className="relative group">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border-4 border-[#0f0f0f] shadow-[0_0_25px_rgba(67,176,98,0.4)] bg-[#43B062] flex items-center justify-center">
                  {profileImg ? (
                    <img src={profileImg} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-black text-5xl font-bold">{initials}</span>
                  )}
                  {uploadingPhoto && (
                    <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center">
                      <div className="w-8 h-8 border-2 border-[#43B062] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => !uploadingPhoto && fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[#43B062] text-black flex items-center justify-center border-2 border-[#0f0f0f] shadow-[0_0_12px_rgba(67,176,98,0.6)] hover:scale-110 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Change profile photo"
                >
                  <FiCamera size={16} />
                </button>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageSelect} className="hidden" />
              </div>
            </div>
          </div>

          <div className="pt-16 px-6 sm:px-12 pb-10">
            {/* ===== Name & Edit Actions ===== */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 md:pr-4">
              <div>
                <h2 className="text-2xl font-semibold">{user.name}</h2>
                <p className="text-gray-500 text-sm flex items-center gap-2 mt-1">
                  <FiMail size={13} className="text-gray-600" /> {user.email}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {editMode && (
                  <ActionButton variant="ghost" onClick={handleCancel} disabled={saving || uploadingPhoto}>
                    <FiX size={15} /> Cancel
                  </ActionButton>
                )}
                {editMode ? (
                  <ActionButton onClick={handleSave} disabled={saving || uploadingPhoto}>
                    <FiCheck size={15} /> {saving ? 'Saving...' : 'Save Changes'}
                  </ActionButton>
                ) : (
                  <ActionButton variant="edit-outline" onClick={() => setEditMode(true)} disabled={uploadingPhoto}>
                    <FiEdit3 size={15} /> Edit Profile
                  </ActionButton>
                )}
              </div>
            </div>

            {/* ===== Details Grid ===== */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 reveal delay-100">
                <label className="flex items-center gap-2 text-gray-500 text-xs font-semibold tracking-wider uppercase mb-3">
                  <FiUser size={14} className="text-[#43B062]" /> Full Name
                </label>
                {editMode ? (
                  <input name="name" value={form.name} onChange={handleChange} className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#43B062] transition-colors" />
                ) : (
                  <p className="text-white">{user.name}</p>
                )}
              </div>

              <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 select-none overflow-hidden cursor-not-allowed opacity-70 reveal delay-200" title="Email cannot be changed">
                <label className="flex items-center gap-2 text-gray-500 text-xs font-semibold tracking-wider uppercase mb-3">
                  <FiMail size={14} className="text-gray-600" /> Email
                </label>
                <div className="flex items-center pointer-events-none">
                  <p className="text-gray-400 truncate">{user.email}</p>
                </div>
              </div>

              <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 reveal delay-300">
                <label className="flex items-center gap-2 text-gray-500 text-xs font-semibold tracking-wider uppercase mb-3">
                  <FiPhone size={14} className="text-[#43B062]" /> Contact Number
                </label>
                {editMode ? (
                  <div className="flex items-center bg-[#131313] border border-[#2a2a2a] rounded-lg focus-within:border-[#43B062] transition-colors">
                    <span className="pl-4 pr-3 text-sm text-gray-400 border-r border-[#2a2a2a] select-none">+94</span>
                    <input
                      name="phone"
                      inputMode="numeric"
                      value={form.phone}
                      onChange={handlePhoneChange}
                      placeholder="77 123 4567"
                      maxLength={11}
                      className="flex-1 bg-transparent px-4 py-2.5 text-sm focus:outline-none"
                    />
                  </div>
                ) : (
                  <p className="text-white">{displayPhone()}</p>
                )}
              </div>

              <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 md:col-span-2 xl:col-span-3 reveal delay-100">
                <label className="flex items-center gap-2 text-gray-500 text-xs font-semibold tracking-wider uppercase mb-3">
                  <FiMapPin size={14} className="text-[#43B062]" /> Address
                </label>
                {editMode ? (
                  <input name="address" value={form.address} onChange={handleChange} placeholder="Your full address" className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#43B062] transition-colors" />
                ) : (
                  <p className="text-white">{user.address || 'Not provided'}</p>
                )}
              </div>
            </div>

            {/* ===== Danger Zone ===== */}
            <div className="mt-10 border border-red-500/30 bg-red-500/5 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 reveal delay-200">
              <div>
                <p className="text-red-400 font-semibold text-sm flex items-center gap-2">
                  <FiAlertTriangle size={16} /> Danger Zone
                </p>
                <p className="text-gray-500 text-xs mt-1">
                  Permanently delete your account, bookings and personal data. This action cannot be undone.
                </p>
              </div>
              <ActionButton variant="danger" onClick={() => setShowDeleteModal(true)} disabled={saving || uploadingPhoto} className="shrink-0">
                <FiTrash2 size={15} /> Delete Account
              </ActionButton>
            </div>
          </div>
        </section>
      </main>

      {/* ===== Image Adjust Modal ===== */}
      <ImageAdjustModal
        open={showImageModal}
        imageSrc={selectedImage}
        onConfirm={handleImageConfirm}
        onClose={handleImageModalClose}
      />

      {/* ===== Delete Confirmation Modal ===== */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => !deleting && setShowDeleteModal(false)}></div>
          <div className="relative bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/40 flex items-center justify-center mb-5">
              <FiAlertTriangle size={26} className="text-red-400" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Delete Account?</h3>
            <p className="text-gray-400 text-sm mb-6">
              Are you sure you want to permanently delete your account <span className="text-white font-medium">{user.name}</span>? All your rental history and personal data will be erased. <span className="text-red-400">This cannot be undone.</span>
            </p>
            <div className="flex gap-3">
              <ActionButton variant="ghost" full onClick={() => setShowDeleteModal(false)} disabled={deleting}>
                Cancel
              </ActionButton>
              <ActionButton variant="danger-solid" full onClick={handleDeleteAccount} disabled={deleting}>
                <FiTrash2 size={15} /> {deleting ? 'Deleting...' : 'Delete Account'}
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {saving && <Loader size="md" text="Saving your profile..." />}
      {deleting && <Loader size="md" text="Deleting your account..." />}

      <Footer />
    </div>
  );
}

export default Profile;