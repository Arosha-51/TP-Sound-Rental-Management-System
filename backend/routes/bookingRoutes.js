const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware');

const {
    checkAvailability,
    createBooking,
    getBookings,
    updateBookingStatus,
    generatePdfContract,
    checkInBooking,
    trackBooking,
    getDashboardStats,
    getUpcomingReturns,
    getChartData,
    searchBookingForCheckIn,
    getMyBookings,
    cancelBooking,
} = require('../controllers/bookingController');

// ============================================
// 1. STATIC & SPECIFIC ROUTES
// (⚠️ මේවා /:id parameterized routes වලට උඩින් තියෙන්න ඕනේ)
// ============================================

// Availability check — PUBLIC (Customer ට Book කරන්න කලින් බලන්න පුළුවන්)
router.post('/check-availability', checkAvailability);

// Logged-in customer ගේම bookings (JWT eken)
router.get('/my', protect, getMyBookings);

// Admin dashboard stats — NFR-03.2 Role Isolation
router.get('/stats/dashboard', protect, adminOnly, getDashboardStats);
router.get('/stats/upcoming-returns', protect, adminOnly, getUpcomingReturns);
router.get('/stats/charts', protect, adminOnly, getChartData);

// Track booking — PUBLIC (Customer Booking ID එකෙන් status බලනවා)
router.get('/track/:bookingId', trackBooking);

// Check-in search — Admin (Proprietor) විතරයි
router.get('/search', protect, adminOnly, searchBookingForCheckIn);

// ============================================
// 2. GENERAL ROUTES (GET all & POST)
// ============================================
router.route('/')
    .get(protect, adminOnly, getBookings)  // Admin: okkoma bookings
    .post(createBooking);                  // PUBLIC: Customer booking request

// ============================================
// 3. PARAMETERIZED ROUTES (:id තියෙන ඒවා)
// ============================================
// PUT (Approve/Reject/Active/Completed status change) — Admin witharak
router.put('/:id/status', protect, adminOnly, updateBookingStatus);

// PUT (Customer cancel booking — Pending only) — login wela customer ekama
// මේක adminOnly NAHA! Customer tamage booking ekama cancel karanna puluwan.
router.put('/:id/cancel', protect, cancelBooking);

// PUT (Check-In — Late Fee + Net Refund) — Admin witharak
router.put('/:id/check-in', protect, adminOnly, checkInBooking);

// 🔥 FIXED: GET (PDF Contract download) — adminOnly AIN KARALA!
// Admin ekata okkoma booking walata access. Customer ekata TAMGE
// booking ekama — ownership check eka controller eke AGA wenne.
// (Access denied 403 error eka customer lagata enne nathi wela!)
router.get('/:id/contract', protect, generatePdfContract);

module.exports = router;