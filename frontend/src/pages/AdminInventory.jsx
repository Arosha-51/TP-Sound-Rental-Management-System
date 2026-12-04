import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom'; // Renders modals into document.body to escape stacking contexts
import axios from 'axios';
import {
  FiPlus, FiEdit2, FiTrash2, FiSearch, FiUploadCloud,
  FiPackage, FiCheckCircle, FiX, FiSave, FiAlertTriangle
} from 'react-icons/fi';
import ToastContext from '../context/ToastContext';

const BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

/* =====================================================================
   LOCAL KEYFRAMES
   Animation rules kept deliberately narrow to avoid the scroll-swing bug:
   1. No translateZ(0) layer hack on the table container.
   2. No animations on table rows.
   3. Icon buttons and images use color/glow hovers only, no transforms.
   Modal components both render through createPortal with z-[9999], so
   they sit above the AdminLayout sidebar and top bar, and opening one
   locks body scroll to prevent background scroll-through.
   ===================================================================== */
function InventoryStyles() {
  return (
    <style>{`
      /* Header + Modal entrance animations (outside the scroll area) */
      @keyframes invFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes invSlideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes invRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes invPopIn {
        0% { opacity: 0; transform: scale(0.85); }
        60% { transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes invRipple {
        from { transform: scale(0); opacity: 0.4; }
        to { transform: scale(1); opacity: 0; }
      }
      @keyframes invImgIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      /* Delete Confirm Modal specific */
      @keyframes invDangerPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(229, 96, 76, 0.35); }
        50% { box-shadow: 0 0 0 12px rgba(229, 96, 76, 0); }
      }
      @keyframes invShake {
        0%, 100% { transform: rotate(0deg); }
        20% { transform: rotate(-8deg); }
        40% { transform: rotate(8deg); }
        60% { transform: rotate(-5deg); }
        80% { transform: rotate(5deg); }
      }
    `}</style>
  );
}

/* =====================================================================
   LOCAL ACTION BUTTON — Header/Modal buttons with lift, shine, ripple
   ===================================================================== */
function ActionButton({ children, onClick, type = 'button', disabled = false, full = false, variant = 'primary', className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const variants = {
    primary:
      'bg-[#43B062] text-black shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    danger:
      'bg-transparent text-[#E5604C] border border-[#E5604C]/60 ' +
      'hover:bg-[#E5604C]/10 hover:shadow-[0_8px_20px_-8px_rgba(229,96,76,0.5),0_0_0_1px_rgba(229,96,76,0.4)]',
    dangerSolid:
      'bg-[#E5604C] text-white shadow-[0_4px_14px_-4px_rgba(229,96,76,0.6)] ' +
      'hover:bg-[#f0705c] hover:shadow-[0_12px_28px_-8px_rgba(229,96,76,0.7),0_0_0_1px_rgba(229,96,76,0.5)]',
    ghost:
      'bg-[#2a2a2a] text-gray-300 hover:bg-[#333] hover:text-white',
  };

  const motion =
    'transition-all duration-300 ease-out will-change-transform ' +
    'hover:-translate-y-1 hover:scale-[1.02] ' +
    'active:scale-[0.96] active:translate-y-0 active:duration-75 ' +
    'disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:will-change-auto';

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-bold rounded-xl px-5 py-2 text-xs cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

  // Spawns an expanding circle at the click point for a tactile ripple
  // feel, cleaning it up shortly after the animation finishes.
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
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${motion} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {/* Shine sweep on hover */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{
            width: r.size,
            height: r.size,
            left: r.x,
            top: r.y,
            animation: 'invRipple 0.6s ease-out forwards',
          }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* =====================================================================
   LARGE ACTION BUTTON (for Modals / big actions)
   ===================================================================== */
function BigActionButton({ children, onClick, type = 'button', disabled = false, className = '' }) {
  const [ripples, setRipples] = useState([]);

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
    <button
      type={type}
      onClick={handleClick}
      disabled={disabled}
      className={`relative overflow-hidden group/bigbtn w-full bg-[#43B062] text-black font-bold py-3 rounded-lg
                  cursor-pointer select-none
                  transition-all duration-300 ease-out will-change-transform
                  hover:bg-[#4dc76f]
                  hover:-translate-y-1 hover:scale-[1.02]
                  hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.6),0_0_0_1px_rgba(67,176,98,0.4)]
                  active:scale-[0.97] active:translate-y-0 active:duration-75
                  disabled:opacity-50 disabled:cursor-not-allowed disabled:will-change-auto
                  disabled:hover:translate-y-0 disabled:hover:scale-100
                  disabled:hover:shadow-none ${className}`}
    >
      {/* Shine sweep on hover */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/bigbtn:translate-x-[350%]"></span>
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full bg-white/40 pointer-events-none"
          style={{
            width: r.size,
            height: r.size,
            left: r.x,
            top: r.y,
            animation: 'invRipple 0.6s ease-out forwards',
          }}
        ></span>
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 text-sm">{children}</span>
    </button>
  );
}

/* =====================================================================
   SMALL ICON BUTTON (table row Edit / Delete)
   No transform-based hover to preserve the scroll-swing fix; the active
   press scale is click-only motion.
   ===================================================================== */
function IconAction({ children, onClick, danger = false, title }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`p-2 bg-[#2a2a2a] rounded-lg cursor-pointer select-none
                  transition-[background-color,color,box-shadow] duration-200 ease-out
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062]
                  active:scale-[0.9] active:duration-75
                  ${danger
                    ? 'text-gray-300 hover:text-[#E5604C] hover:bg-[#E5604C]/10 hover:shadow-[0_4px_14px_-4px_rgba(229,96,76,0.55)]'
                    : 'text-gray-300 hover:text-[#43B062] hover:bg-[#43B062]/10 hover:shadow-[0_4px_14px_-4px_rgba(67,176,98,0.55)]'
                  }`}
    >
      {children}
    </button>
  );
}

/* =====================================================================
   PREMIUM DELETE CONFIRMATION MODAL (Screen #20)
   Rendered via createPortal into document.body with z-[9999] so it
   always stacks above the layout sidebar and top bar regardless of
   parent stacking contexts.
   ===================================================================== */
function DeleteConfirmModal({ item, onConfirm, onCancel, deleting }) {
  // Allow closing the modal with the Escape key while not deleting
  useEffect(() => {
    const handleEsc = (e) => e.key === 'Escape' && !deleting && onCancel();
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onCancel, deleting]);

  return createPortal(
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center items-center z-[9999] p-4"
      style={{ animation: 'invFadeIn 0.2s ease-out' }}
      onClick={!deleting ? onCancel : undefined}
    >
      <div
        className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-md border border-[#E5604C]/30 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_-10px_rgba(229,96,76,0.25)] relative overflow-hidden"
        style={{ animation: 'invPopIn 0.25s ease-out' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top danger gradient strip */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#E5604C] to-transparent opacity-70"></div>

        <button
          onClick={onCancel}
          className="absolute top-4 right-4 text-gray-500 hover:text-white cursor-pointer transition-colors duration-300"
        >
          <FiX size={18} />
        </button>

        {/* Danger icon with ring pulse and one-shot shake */}
        <div className="flex flex-col items-center mb-5">
          <div
            className="w-16 h-16 rounded-full bg-[#E5604C]/10 border border-[#E5604C]/40 flex items-center justify-center text-[#E5604C]"
            style={{ animation: 'invDangerPulse 2s ease-out infinite' }}
          >
            <FiAlertTriangle size={28} style={{ animation: 'invShake 0.6s ease-in-out 0.3s' }} />
          </div>
        </div>

        {/* Heading */}
        <div className="flex flex-col items-center mb-2">
          <div className="flex items-center gap-3 mb-1">
            <div className="h-[1px] w-6 bg-[#E5604C]/40"></div>
            <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
              Confirm Deletion
            </span>
            <div className="h-[1px] w-6 bg-[#E5604C]/40"></div>
          </div>
          <div className="flex items-baseline gap-x-2">
            <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
              Delete
            </h2>
            <span className="font-['Dancing_Script'] text-[#E5604C] text-3xl leading-none
                            drop-shadow-[0_0_8px_rgba(229,96,76,0.35)]">
              Equipment?
            </span>
          </div>
        </div>

        {/* Item info card */}
        <div className="bg-[#131313] border border-[#2a2a2a] rounded-lg p-4 my-5 text-center">
          <p className="text-gray-400 text-sm">
            Are you sure you want to remove{' '}
            <span className="text-white font-bold">"{item?.name}"</span>{' '}
            from your inventory?
          </p>
          <p className="text-gray-600 text-xs mt-2">
            This action cannot be undone. The equipment will be permanently deleted.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <ActionButton
            variant="ghost"
            onClick={onCancel}
            disabled={deleting}
            className="!px-6 !py-2.5 !text-sm flex-1"
          >
            Cancel
          </ActionButton>
          <ActionButton
            variant="dangerSolid"
            onClick={onConfirm}
            disabled={deleting}
            className="!px-6 !py-2.5 !text-sm flex-1"
          >
            {deleting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <FiTrash2 size={14} /> Yes, Delete
              </>
            )}
          </ActionButton>
        </div>
      </div>
    </div>,
    document.body // Render outside the React root directly into body
  );
}

/* =====================================================================
   MAIN ADMIN INVENTORY COMPONENT
   Full CRUD screen (Screen #12 + #13): lists all equipment with search
   and status badges, and manages Add/Edit and Delete via portal modals.
   ===================================================================== */
const AdminInventory = () => {
    const [equipment, setEquipment] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        name: '', category: '', dailyRate: '', securityDeposit: '', imageUrl: '', description: ''
    });
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);

    const [dragOver, setDragOver] = useState(false);

    const { showToast } = useContext(ToastContext);

    const fetchEquipment = async () => {
        try {
            const res = await axios.get(`${BASE_URL}/equipment`);
            setEquipment(res.data);
        } catch (error) {
            console.error('Error fetching equipment:', error);
            showToast('error', 'Load Failed', 'Failed to load equipment catalog.');
        }
    };

    useEffect(() => {
        fetchEquipment();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Lock body scroll while any modal is open so the page behind
    // cannot scroll independently of the overlay.
    useEffect(() => {
        if (isModalOpen || deleteTarget) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [isModalOpen, deleteTarget]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        setImageFile(file);
        setImagePreview(file ? URL.createObjectURL(file) : null);
    };

    // Same assignment as file input but sourced from a dropped file
    const handleDropFile = (e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    // Submits the form as multipart/form-data so the selected image file
    // and text fields travel together. Reuses the same endpoint family
    // for create (POST) and update (PUT), then refreshes the table.
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            setSaving(true);
            const data = new FormData();
            data.append('name', formData.name);
            data.append('category', formData.category);
            data.append('dailyRate', formData.dailyRate);
            data.append('securityDeposit', formData.securityDeposit);
            data.append('description', formData.description);

            if (formData.imageUrl) data.append('imageUrl', formData.imageUrl);
            if (imageFile) data.append('image', imageFile);

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };

            if (editingId) {
                await axios.put(`${BASE_URL}/equipment/${editingId}`, data, config);
                showToast('success', 'Equipment Updated', `"${formData.name}" updated successfully.`);
            } else {
                await axios.post(`${BASE_URL}/equipment`, data, config);
                showToast('success', 'Equipment Added', `"${formData.name}" added to inventory.`);
            }

            closeModal();
            fetchEquipment();
        } catch (error) {
            console.error('Error saving equipment:', error);
            showToast(
                'error',
                'Save Failed',
                error.response?.data?.message || 'Failed to save equipment. Please try again.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (item) => {
        setFormData(item);
        setEditingId(item._id);
        setImageFile(null);
        setImagePreview(item.imageUrl || null);
        setIsModalOpen(true);
    };

    const openDeleteModal = (item) => {
        setDeleteTarget(item);
        setConfirmingDelete(false);
    };

    const cancelDelete = () => {
        setDeleteTarget(null);
        setConfirmingDelete(false);
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setConfirmingDelete(true);
            setDeletingId(deleteTarget._id);
            await axios.delete(`${BASE_URL}/equipment/${deleteTarget._id}`);
            showToast('success', 'Equipment Deleted', `"${deleteTarget.name}" removed from inventory.`);
            fetchEquipment();
        } catch (error) {
            console.error('Error deleting equipment:', error);
            showToast('error', 'Delete Failed', 'Failed to delete equipment. Please try again.');
        } finally {
            setDeletingId(null);
            cancelDelete();
        }
    };

    // Reset every piece of modal/image/form state back to defaults
    const closeModal = () => {
        setIsModalOpen(false);
        setEditingId(null);
        setImageFile(null);
        setImagePreview(null);
        setDragOver(false);
        setFormData({ name: '', category: '', dailyRate: '', securityDeposit: '', imageUrl: '', description: '' });
    };

    // Opens the modal in Add mode with a blank form
    const openAddModal = () => {
        setIsModalOpen(true);
        setEditingId(null);
        setImageFile(null);
        setImagePreview(null);
        setDragOver(false);
        setFormData({ name: '', category: '', dailyRate: '', securityDeposit: '', imageUrl: '', description: '' });
    };

    // Search across name, code, and category
    const filteredEquipment = equipment.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.equipmentCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.category.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="text-white" style={{ animation: 'invFadeIn 0.4s ease-out' }}>
            <InventoryStyles />

            {/* ===== Cursive Welcome Header ===== */}
            <div className="mb-10" style={{ animation: 'invSlideUp 0.5s ease-out' }}>
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
                            <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">
                                Equipment Catalog
                            </span>
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-3">
                            <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">
                                Inventory
                            </h1>
                            <span className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                                            drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]">
                                Management
                            </span>
                        </div>
                        <p className="text-gray-400 text-sm mt-2">
                            Manage your musical equipment catalog.
                        </p>
                    </div>
                    <ActionButton onClick={openAddModal} className="!px-5 !py-2.5 !text-sm">
                        <FiPlus size={18} /> Add New Equipment
                    </ActionButton>
                </div>
            </div>

            {/* ===== Search + Table Container ===== */}
            <div
                className="bg-[#131313] border border-[#2a2a2a] rounded-xl overflow-hidden"
                style={{ animation: 'invRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.45s backwards' }}
            >
                {/* Search */}
                <div className="p-4 border-b border-[#2a2a2a]">
                    <div className="relative w-full max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
                        <input
                            type="text"
                            placeholder="Search equipment by name, code, or category..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                        />
                    </div>
                </div>

                {/* Table — plain overflow-x-auto container, no GPU layer hack,
                    which keeps the vertical scroll-swing fix intact */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-[#1a1a1a] text-gray-500 text-xs uppercase tracking-wider">
                                <th className="p-4 border-b border-[#2a2a2a] font-medium">Code</th>
                                <th className="p-4 border-b border-[#2a2a2a] font-medium">Equipment Name</th>
                                <th className="p-4 border-b border-[#2a2a2a] font-medium">Category</th>
                                <th className="p-4 border-b border-[#2a2a2a] font-medium">Daily Rate</th>
                                <th className="p-4 border-b border-[#2a2a2a] font-medium">Status</th>
                                <th className="p-4 border-b border-[#2a2a2a] font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredEquipment.map((item) => (
                                <tr
                                    key={item._id}
                                    className={`text-sm transition-colors duration-200 ${
                                        deletingId === item._id ? 'opacity-40 pointer-events-none' : ''
                                    }`}
                                >
                                    <td className="p-4 border-b border-[#2a2a2a] font-mono text-gray-400">{item.equipmentCode || 'N/A'}</td>
                                    <td className="p-4 border-b border-[#2a2a2a] font-semibold">
                                        <div className="flex items-center gap-3">
                                            {item.imageUrl ? (
                                                <img
                                                    src={item.imageUrl}
                                                    alt={item.name}
                                                    className="w-10 h-10 object-cover rounded-lg border border-[#2a2a2a]"
                                                />
                                            ) : (
                                                <div className="w-10 h-10 bg-[#2a2a2a] rounded-lg flex items-center justify-center text-gray-600">
                                                    <FiPackage size={16} />
                                                </div>
                                            )}
                                            {item.name}
                                        </div>
                                    </td>
                                    <td className="p-4 border-b border-[#2a2a2a] text-gray-300">{item.category}</td>
                                    <td className="p-4 border-b border-[#2a2a2a] text-gray-300 whitespace-nowrap">
                                        LKR {item.dailyRate?.toLocaleString()} / day
                                    </td>
                                    <td className="p-4 border-b border-[#2a2a2a]">
                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 w-max border ${
                                            item.status === 'Available'
                                                ? 'bg-[#43B062]/10 text-[#43B062] border-[#43B062]/30 shadow-[0_0_10px_-2px_rgba(67,176,98,0.4)]'
                                                : item.status === 'Rented'
                                                ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                                                : 'bg-[#E5604C]/10 text-[#E5604C] border-[#E5604C]/30'
                                        }`}>
                                            <FiCheckCircle size={11} />
                                            {item.status || 'Available'}
                                        </span>
                                    </td>
                                    <td className="p-4 border-b border-[#2a2a2a] text-right">
                                        <div className="flex justify-end gap-2">
                                            <IconAction title="Edit" onClick={() => handleEdit(item)}>
                                                <FiEdit2 size={16} />
                                            </IconAction>
                                            <IconAction title="Delete" danger onClick={() => openDeleteModal(item)}>
                                                <FiTrash2 size={16} />
                                            </IconAction>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredEquipment.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="p-12 text-center">
                                        <FiPackage
                                            className="mx-auto text-gray-600 mb-3"
                                            style={{ animation: 'invPopIn 0.4s ease-out' }}
                                            size={32}
                                        />
                                        <p className="text-gray-400 font-medium">No equipment found.</p>
                                        <p className="text-gray-600 text-sm mt-1">
                                            {searchTerm ? 'Try a different search term.' : 'Add your first equipment to get started.'}
                                        </p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ===== Premium Delete Confirmation Modal (Screen #20) =====
                Rendered through createPortal into document.body */}
            {deleteTarget && createPortal(
                <DeleteConfirmModal
                    item={deleteTarget}
                    onConfirm={confirmDelete}
                    onCancel={cancelDelete}
                    deleting={confirmingDelete}
                />,
                document.body
            )}

            {/* ===== Add/Edit Modal (Screen #13) =====
                Rendered via createPortal with z-[9999] so it sits above the
                AdminLayout sidebar and top bar */}
            {isModalOpen && createPortal(
                <div
                    className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center items-center z-[9999] p-4"
                    style={{ animation: 'invFadeIn 0.2s ease-out' }}
                    onClick={closeModal}
                >
                    <div
                        className="bg-[#1e1e1e] p-8 rounded-xl w-full max-w-lg border border-[#2a2a2a] shadow-2xl max-h-[90vh] overflow-y-auto relative"
                        style={{ animation: 'invPopIn 0.25s ease-out' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={closeModal}
                            className="absolute top-4 right-4 text-gray-500 hover:text-white cursor-pointer transition-colors duration-300"
                        >
                            <FiX size={18} />
                        </button>

                        <div className="flex items-center gap-3 mb-1">
                            <div className="h-[1px] w-6 bg-[#43B062]/40"></div>
                            <span className="text-gray-500 text-[10px] font-semibold tracking-[0.25em] uppercase">
                                {editingId ? 'Update Item' : 'New Item'}
                            </span>
                        </div>
                        <div className="flex items-baseline gap-x-2 mb-6">
                            <h2 className="text-2xl font-serif font-normal text-white tracking-tight">
                                {editingId ? 'Edit' : 'Add New'}
                            </h2>
                            <span className="font-['Dancing_Script'] text-[#43B062] text-3xl leading-none
                                            drop-shadow-[0_0_8px_rgba(67,176,98,0.35)]">
                                Equipment
                            </span>
                        </div>

                        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

                            <div>
                                <label className="text-xs text-gray-400 mb-1 block">Equipment Name</label>
                                <input
                                    type="text" name="name" placeholder="Enter equipment name"
                                    value={formData.name} onChange={handleChange} required
                                    className="w-full p-3 bg-[#131313] rounded-lg border border-[#2a2a2a] text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                                />
                            </div>

                            <div>
                                <label className="text-xs text-gray-400 mb-1 block">Category</label>
                                <select
                                    name="category" value={formData.category} onChange={handleChange} required
                                    className="w-full p-3 bg-[#131313] rounded-lg border border-[#2a2a2a] text-white focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                                >
                                    <option value="">Select category</option>
                                    <option value="Guitars & Basses">Guitars & Basses</option>
                                    <option value="Keyboards & Synth">Keyboards & Synth</option>
                                    <option value="Drums & Percussion">Drums & Percussion</option>
                                    <option value="PA & Lighting">PA & Lighting</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">Daily Rate (LKR)</label>
                                    <input
                                        type="number" name="dailyRate" placeholder="e.g., 5000"
                                        value={formData.dailyRate} onChange={handleChange} required
                                        className="w-full p-3 bg-[#131313] rounded-lg border border-[#2a2a2a] text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">Security Deposit (LKR)</label>
                                    <input
                                        type="number" name="securityDeposit" placeholder="e.g., 10000"
                                        value={formData.securityDeposit} onChange={handleChange} required
                                        className="w-full p-3 bg-[#131313] rounded-lg border border-[#2a2a2a] text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors"
                                    />
                                </div>
                            </div>

                            {/* ===== Image Upload Zone =====
                                Supports click selection and drag-and-drop with
                                a live preview of the chosen file */}
                            <div>
                                <label className="text-xs text-gray-400 mb-1 block">Equipment Image</label>
                                <label
                                    className={`group/upload relative flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer bg-[#131313] transition-colors duration-300 overflow-hidden
                                        ${dragOver
                                          ? 'border-[#43B062] bg-[#43B062]/10'
                                          : 'border-[#2a2a2a] hover:bg-[#1a1a1a] hover:border-[#43B062]/50'}`}
                                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                                    onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
                                    onDrop={handleDropFile}
                                >
                                    {imagePreview ? (
                                        <>
                                            <img
                                                src={imagePreview}
                                                alt="Preview"
                                                className="absolute inset-0 w-full h-full object-cover opacity-60"
                                                style={{ animation: 'invImgIn 0.35s ease-out' }}
                                            />
                                            <div className="relative z-10 flex flex-col items-center bg-black/50 rounded-lg px-4 py-2">
                                                <p className="text-sm text-white font-semibold">Click to change image</p>
                                                {imageFile && <p className="text-xs text-[#43B062] mt-1">{imageFile.name}</p>}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <FiUploadCloud size={28} className="text-gray-500 mb-2 group-hover/upload:text-[#43B062] transition-colors" />
                                            <p className="text-sm text-gray-400"><span className="font-semibold text-white">Click to upload</span> or drag and drop</p>
                                            <p className="text-xs text-gray-600 mt-1">SVG, PNG, JPG (max. 5MB)</p>
                                        </div>
                                    )}
                                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                                </label>
                            </div>

                            <div>
                                <label className="text-xs text-gray-400 mb-1 block">Description</label>
                                <textarea
                                    name="description" placeholder="Enter equipment specifications..."
                                    value={formData.description} onChange={handleChange} rows="3"
                                    className="w-full p-3 bg-[#131313] rounded-lg border border-[#2a2a2a] text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062]/60 focus:ring-1 focus:ring-[#43B062]/30 transition-colors resize-none"
                                ></textarea>
                            </div>

                            <div className="flex justify-end gap-3 mt-4">
                                <ActionButton
                                    variant="ghost"
                                    onClick={closeModal}
                                    className="!px-6 !py-2.5 !text-sm"
                                >
                                    Cancel
                                </ActionButton>
                                <BigActionButton
                                    type="submit"
                                    disabled={saving}
                                    className="!w-auto min-w-[180px]"
                                >
                                    {saving ? (
                                        <>
                                            <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <FiSave size={16} /> Save Equipment
                                        </>
                                    )}
                                </BigActionButton>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body // Render outside the React root directly into body
            )}
        </div>
    );
};

export default AdminInventory;