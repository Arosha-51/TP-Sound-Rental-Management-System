const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware'); // 🆕 adminOnly add (authMiddleware eke thiyenawa nam)

const {
    checkAvailability,   // 🆕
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
    getMyBookings
} = require('../controllers/bookingController');

// ============================================
// 1. STATIC & SPECIFIC ROUTES
// (⚠️ මේවා අනිවාර්යයෙන්ම /:id parameterized routes වලට උඩින් තියෙන්න ඕනේ —
//  නැත්නම් Express එකෙන් "my", "stats", "track" වගේ ඒවා :id විදියට අල්ලගන්නවා)
// ============================================

// 🆕 Availability check — PUBLIC (Customer ට Book කරන්න කලින් බලන්න පුළුවන්)
// Frontend: POST /api/bookings/check-availability
router.post('/check-availability', checkAvailability);

// 🆕 Logged-in customer ගේම bookings (JWT eken)
router.get('/my', protect, getMyBookings);

// Admin dashboard stats — මේවා admin-only protect කරන්න පුළුවන් (NFR-03.2 Role Isolation)
router.get('/stats/dashboard', getDashboardStats);
router.get('/stats/upcoming-returns', getUpcomingReturns);
router.get('/stats/charts', getChartData);

// Track booking — PUBLIC (Customer Booking ID එකෙන් status බලනවා)
router.get('/track/:bookingId', trackBooking);

// Check-in search — Admin (Proprietor) විතරයි
router.get('/search', searchBookingForCheckIn);

// ============================================
// 2. GENERAL ROUTES (GET all & POST)
// ============================================
router.route('/')
    .get(getBookings)          // Admin: okkoma bookings
    .post(createBooking);      // PUBLIC: Customer booking request ekaksubmit karanawa

// ============================================
// 3. PARAMETERIZED ROUTES (:id තියෙන ඒවා)
// ============================================
// PUT (Approve/Reject/Active/Completed status change)
router.put('/:id/status', updateBookingStatus);

// PUT (Check-In කරන්න — Late Fee + Net Refund calculate වෙනවා)
router.put('/:id/check-in', checkInBooking);

// GET (PDF Contract එක හදලා download කරන්න)
router.get('/:id/contract', generatePdfContract);

module.exports = router;