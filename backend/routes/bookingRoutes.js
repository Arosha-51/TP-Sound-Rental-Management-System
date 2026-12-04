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

// ===== STATIC & SPECIFIC ROUTES =====
// These must be declared above the parameterized routes, otherwise Express
// would match patterns like /:id before paths such as /stats/dashboard.

// Availability check — PUBLIC: lets a customer confirm dates before booking.
router.post('/check-availability', checkAvailability);

// Bookings belonging to the logged-in customer (identified via JWT).
router.get('/my', protect, getMyBookings);

// Admin dashboard stats — enforces NFR-03.2 Role Isolation.
router.get('/stats/dashboard', protect, adminOnly, getDashboardStats);
router.get('/stats/upcoming-returns', protect, adminOnly, getUpcomingReturns);
router.get('/stats/charts', protect, adminOnly, getChartData);

// Track booking — PUBLIC: customers look up status by Booking ID (no auth needed).
router.get('/track/:bookingId', trackBooking);

// Check-in search — proprietor only.
router.get('/search', protect, adminOnly, searchBookingForCheckIn);

// ===== GENERAL ROUTES =====
router.route('/')
    .get(protect, adminOnly, getBookings)  // Admin: all bookings
    .post(createBooking);                  // PUBLIC: customer booking request

// ===== PARAMETERIZED ROUTES =====
// Status transitions (Approve/Reject/Active/Completed) — proprietor only.
router.put('/:id/status', protect, adminOnly, updateBookingStatus);

// Customer cancel — Pending bookings only. Deliberately NOT adminOnly:
// any logged-in customer may cancel their own booking.
router.put('/:id/cancel', protect, cancelBooking);

// Check-in settlement (late fee + net refund) — proprietor only.
router.put('/:id/check-in', protect, adminOnly, checkInBooking);

// PDF contract download — requires login but NOT adminOnly. The ownership
// check lives in the controller, so admin sees any contract while a customer
// is restricted to their own bookings (prevents the earlier 403 for customers).
router.get('/:id/contract', protect, generatePdfContract);

module.exports = router;