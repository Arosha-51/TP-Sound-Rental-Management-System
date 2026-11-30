const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const User = require('../models/User');
const PDFDocument = require('pdfkit');
const path = require('path');

// ============================================
// HELPERS
// ============================================

// ============================================
// 🔄 FIX: Booking ID generation — SEQUENTIAL විදියට යනවා (#TP-2026-001, 002, 003...)
// ❌ කලින් bug එක: counter එක දවසෙන් දවසට reset වුන නිසා,
//    candidate ID එක පරණ bookings එක්ක collide වෙලා retry 5ම fail වෙලා
//    fallback (Date.now() suffix) එකට වැටුනා → #TP-2026-23285 වගේ random numbers
// ✅ දැන්: counter එක අවුරුද්දට reset වෙනවා (daily reset නෑ) —
//    මේ අවුරුද්දේ තියෙන bookings ගණන + 1, duplicate නම් number එක increment කරනවා
// ============================================
const generateUniqueBookingId = async (maxRetries = 25) => {
  const currentYear = new Date().getFullYear();
  const prefix = `#TP-${currentYear}-`;

  // මේ අවුරුද්දේ (daily reset නැතුව) තියෙන bookings ගණන
  const countThisYear = await Booking.countDocuments({
    bookingId: { $regex: `^${prefix}\\d+$` },
  });

  // ඊළඟ number එක = count + 1
  let nextNum = countThisYear + 1;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const candidate = prefix + String(nextNum).padStart(3, '0');

    // Duplicate check — තියෙනවා නම් ඊළඟ number එකට jump කරනවා
    // (booking delete වුනාම count එක අඩු වෙන නිසා මේ safety loop එක අනිවාර්යයි)
    const exists = await Booking.findOne({ bookingId: candidate }).lean();
    if (!exists) {
      return candidate; // ✅ #TP-2026-001, #TP-2026-002, #TP-2026-003 ...
    }
    nextNum += 1;
  }

  // Safety fallback (25 retries වුනාට පස්සේ විතරයි — practically වෙන්නේ නෑ)
  return `#TP-${currentYear}-${Date.now().toString().slice(-5)}`;
};

// Date-range overlap check එකට පොදු query එක
const buildOverlapQuery = (equipmentId, start, end) => ({
  equipmentId,
  status: { $in: ['Pending', 'Approved', 'Active'] },
  startDate: { $lte: end },
  endDate: { $gte: start },
});

// ============================================
// 0. CHECK AVAILABILITY (Frontend "Book Now" එකට කලින්) 🆕
// ============================================
const checkAvailability = async (req, res) => {
  try {
    const { equipmentId, startDate, endDate } = req.body;

    if (!equipmentId || !startDate || !endDate) {
      return res.status(400).json({
        available: false,
        message: 'Equipment ID, Start date and End date are required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(equipmentId)) {
      return res.status(400).json({
        available: false,
        message: 'Invalid Equipment ID format',
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({
        available: false,
        message: 'Invalid date format',
      });
    }

    if (start >= end) {
      return res.status(400).json({
        available: false,
        message: 'End date must be after Start date',
      });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({
        available: false,
        message: 'Equipment not found',
      });
    }

    if (equipment.status === 'Under Maintenance') {
      return res.status(200).json({
        available: false,
        message: 'This equipment is currently under maintenance.',
      });
    }

    const conflictingBooking = await Booking.findOne(buildOverlapQuery(equipmentId, start, end));

    if (conflictingBooking) {
      return res.status(200).json({
        available: false,
        message: 'This equipment is already booked for the selected dates.',
        conflict: conflictingBooking.bookingId,
      });
    }

    res.status(200).json({
      available: true,
      message: 'Equipment is available for the selected dates.',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ available: false, message: error.message });
  }
};

// ============================================
// 1. CREATE BOOKING
// ============================================
const createBooking = async (req, res) => {
  try {
    const { customerId, equipmentId, startDate, endDate } = req.body;

    // 1️⃣ Required fields
    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Start date and End date are required' });
    }
    if (!customerId || !equipmentId) {
      return res.status(400).json({ message: 'Customer ID and Equipment ID are required' });
    }

    // 2️⃣ Date format + order
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }
    if (start >= end) {
      return res.status(400).json({ message: 'End date must be after Start date' });
    }

    // අතීත දිනයකට booking කරන්න බෑ
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (start < today) {
      return res.status(400).json({ message: 'Start date cannot be a past date' });
    }

    // 3️⃣ ID formats
    if (!mongoose.Types.ObjectId.isValid(equipmentId)) {
      return res.status(400).json({ message: 'Invalid Equipment ID format' });
    }
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ message: 'Invalid Customer ID format' });
    }

    // 4️⃣ Records exist ද බලනවා
    const [equipment, customer] = await Promise.all([
      Equipment.findById(equipmentId),
      User.findById(customerId),
    ]);

    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    if (equipment.status === 'Under Maintenance') {
      return res.status(400).json({ message: 'This equipment is under maintenance and cannot be booked' });
    }

    // 5️⃣ Double-booking prevention
    const conflictingBooking = await Booking.findOne(buildOverlapQuery(equipmentId, start, end));
    if (conflictingBooking) {
      return res.status(400).json({
        message: 'Equipment is already booked for these dates!',
        conflict: conflictingBooking.bookingId,
      });
    }

    // 6️⃣ Fee calculation
    // 🔄 FIX: Fee eka wadinna "days" gana eka lassanata —
    // Math.ceil(diff)+1 weda full 24h block eka walin gannaawa,
    // partial days walata round up wenna (0.5 day = 1 day rate)
    const diffMs = end - start;
    const days = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const rentalFee = equipment.dailyRate * days;
    const deposit = equipment.securityDeposit || 5000;

    // 🔑 FIX: totalFee eka rentalFee + deposit eka "advance payable" widiyata
    // danne. Ee nisa PDF eke "Total Advance" ekata deposit eka AAYETH
    // ekathu karanne na (kalin double-count wela thibba bug ekak).
    const totalFee = rentalFee + deposit;

    const bookingId = await generateUniqueBookingId();

    const booking = await Booking.create({
      bookingId,
      customerId,
      equipmentId,
      startDate: start,
      endDate: end,
      totalFee,
      rentalFee, // 🆕 breakdown eka save karanawa (model eke field ekak nam)
      securityDeposit: deposit,
    });

    res.status(201).json(booking);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
};

// ============================================
// 2. GET ALL BOOKINGS
// ============================================
const getBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({})
      .sort({ createdAt: -1 }) // 🆕 aluth tika mulin
      .populate('customerId', 'name email phone')
      .populate('equipmentId', 'name dailyRate category');
    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 3. UPDATE BOOKING STATUS (Approve/Reject/etc.)
// ============================================
const updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Booking ID format' });
    }

    const validStatuses = ['Pending', 'Approved', 'Rejected', 'Active', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // 🔑 FIX: Status transition validation — inconsistent states
    // walata yanna bari karanawa
    const allowedTransitions = {
      Pending: ['Approved', 'Rejected'],
      Approved: ['Active', 'Rejected'], // Approved eken check-out (Active) wenawa
      Active: ['Completed'],            // check-in eken witharak Completed wenne
      Rejected: [],                     // Rejected eka dead-end
      Completed: [],                    // Completed eka dead-end
    };

    if (!allowedTransitions[booking.status]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot change status from '${booking.status}' to '${status}'`,
      });
    }

    // Pending eken check-out eketama kalin Approved booking ekak conflict
    // karaddi anith booking ekak overlap wena bawa aayeth check karanawa
    if (status === 'Approved' && booking.status === 'Pending') {
      const conflict = await Booking.findOne({
        _id: { $ne: booking._id },
        equipmentId: booking.equipmentId,
        status: { $in: ['Approved', 'Active'] },
        startDate: { $lte: booking.endDate },
        endDate: { $gte: booking.startDate },
      });
      if (conflict) {
        return res.status(400).json({
          message: 'Cannot approve — another booking already confirmed for these dates!',
          conflict: conflict.bookingId,
        });
      }
    }

    booking.status = status;
    await booking.save();

    // 🔄 FIX: Approved karaddi RE aluthen nemei — equipment eka "Rented"
    // wenne Customer gewala aragena giyama (Active / check-out). Approved
    // widiyata reservation eka witharak.
    if (status === 'Active') {
      await Equipment.findByIdAndUpdate(booking.equipmentId, { status: 'Rented' });
    }
    if (status === 'Completed') {
      await Equipment.findByIdAndUpdate(booking.equipmentId, { status: 'Available' });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
};

// ============================================
// 4. GENERATE PDF CONTRACT
// ============================================
const generatePdfContract = async (req, res) => {
  let docStarted = false; // 🔑 FIX: pipe eka start unada kiyala track karanawa

  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customerId')
      .populate('equipmentId');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Contract-${encodeURIComponent(booking.bookingId)}.pdf`);
    doc.pipe(res);
    docStarted = true;

    // ---- Header ----
    try {
      doc.image(path.join(__dirname, '../assets/logo.png'), 50, 45, { width: 70 });
    } catch (err) {
      console.log('Logo not found, skipping...');
    }

    doc.fontSize(22).font('Helvetica-Bold').fillColor('#0f172a').text('T.P. SOUND & MUSICAL GEAR', 140, 50);
    doc.fontSize(12).font('Helvetica').fillColor('#64748b').text('Kuruwita, Sri Lanka | Contact: 071-XXXXXXX', 140, 75);

    doc.moveTo(50, 120).lineTo(550, 120).lineWidth(2).strokeColor('#43B062').stroke();

    doc.fontSize(16).font('Helvetica-Bold').fillColor('#000000').text('EQUIPMENT RENTAL AGREEMENT', 50, 150, { align: 'center', underline: true });
    doc.moveDown(2);

    // ---- Customer + Rental Details ----
    const detailsY = 200;

    doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f172a').text('Customer Details:', 50, detailsY);
    doc.fontSize(10).font('Helvetica').fillColor('#333333');
    doc.text(`Name : ${booking.customerId?.name || 'N/A'}`, 50, detailsY + 20);
    doc.text(`NIC : ${booking.customerId?.nic || 'N/A'}`, 50, detailsY + 35);
    doc.text(`Phone : ${booking.customerId?.phone || 'N/A'}`, 50, detailsY + 50);

    doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f172a').text('Rental Details:', 350, detailsY);
    doc.fontSize(10).font('Helvetica').fillColor('#333333');
    doc.text(`Booking ID : ${booking.bookingId}`, 350, detailsY + 20);
    doc.text(`Start Date : ${new Date(booking.startDate).toLocaleDateString()}`, 350, detailsY + 35);
    doc.text(`End Date : ${new Date(booking.endDate).toLocaleDateString()}`, 350, detailsY + 50);

    doc.moveDown(4);

    // ---- Equipment Table ----
    const tableTop = 300;
    doc.rect(50, tableTop, 500, 25).fill('#f1f5f9');

    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');
    doc.text('Equipment', 60, tableTop + 8);
    doc.text('Code', 250, tableTop + 8);
    doc.text('Daily Rate', 350, tableTop + 8);
    doc.text('Total Fee', 450, tableTop + 8);

    const rentalFee = booking.rentalFee ?? (booking.totalFee - (booking.securityDeposit || 5000));
    const deposit = booking.securityDeposit || 5000;

    doc.fontSize(10).font('Helvetica').fillColor('#333333');
    doc.text(booking.equipmentId?.name || 'N/A', 60, tableTop + 35, { width: 180 });
    doc.text(booking.equipmentId?.equipmentCode || 'N/A', 250, tableTop + 35);
    doc.text(`LKR ${booking.equipmentId?.dailyRate || 0}`, 350, tableTop + 35);
    doc.text(`LKR ${rentalFee.toLocaleString()}`, 450, tableTop + 35);

    doc.moveTo(50, tableTop + 60).lineTo(550, tableTop + 60).lineWidth(1).strokeColor('#cbd5e1').stroke();

    // ---- Financial Summary ----
    // 🔑 FIX: kalin "Total Advance = totalFee + deposit" kiyala deposit eka
    // DOPA WELA thibba. totalFee eka rentalFee + deposit eka thawamai,
    // e nisa rent + deposit + advance witharak pennanawa.
    const summaryY = tableTop + 80;
    doc.rect(300, summaryY, 250, 80).lineWidth(1).strokeColor('#43B062').stroke();

    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');

    doc.text('Total Rental Fee :', 310, summaryY + 15);
    doc.text(`LKR ${rentalFee.toLocaleString()}`, 450, summaryY + 15, { align: 'right', width: 90 });

    doc.text('Security Deposit :', 310, summaryY + 35);
    doc.text(`LKR ${deposit.toLocaleString()}`, 450, summaryY + 35, { align: 'right', width: 90 });

    doc.text('Total Advance Payable :', 310, summaryY + 55);
    doc.text(`LKR ${booking.totalFee.toLocaleString()}`, 450, summaryY + 55, { align: 'right', width: 90 });

    // ---- Terms ----
    const termsY = summaryY + 120;
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a').text('Terms & Conditions:', 50, termsY);

    doc.fontSize(9).font('Helvetica').fillColor('#64748b');
    doc.text('1. The equipment must be returned on or before the agreed end date.', 50, termsY + 20);
    doc.text('2. Late returns will be subject to a penalty based on the daily rate.', 50, termsY + 35);
    doc.text('3. The customer is liable for any damage or loss of the equipment.', 50, termsY + 50);
    doc.text('4. The security deposit will be refunded after deducting any penalties.', 50, termsY + 65);

    // ---- Signatures ----
    const signY = 650;
    doc.moveTo(50, signY).lineTo(200, signY).lineWidth(1).strokeColor('#000000').stroke();
    doc.moveTo(350, signY).lineTo(500, signY).stroke();

    doc.fontSize(10).font('Helvetica').fillColor('#000000');
    doc.text('Proprietor Signature', 50, signY + 10);
    doc.text('Customer Signature', 350, signY + 10);

    doc.end();
  } catch (error) {
    console.error(error);

    // 🔑 FIX: pipe ekata kalin error ekak awoth witharak JSON error response
    // ekak yawnna puluwan. Pipe unata passe headers yawala iwara nisa
    // connection eka destroy karanna witharai karanna puluwan.
    if (!docStarted) {
      res.status(500).json({ message: 'Error generating PDF' });
    } else {
      res.end(); // broken response eka close karanawa
    }
  }
};

// ============================================
// 5. PROCESS CHECK-IN (Late Fee & Net Refund)
// ============================================
const checkInBooking = async (req, res) => {
  try {
    const { damageCharges, damageDescription } = req.body;
    const bookingId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid Booking ID format' });
    }

    const booking = await Booking.findById(bookingId).populate('equipmentId');
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // 🔑 FIX: Active bookings witharak check-in karanna puluwan —
    // Pending/Approved/Completed walata check-in block
    if (booking.status !== 'Active') {
      return res.status(400).json({
        message: `Only Active rentals can be checked in. This booking is '${booking.status}'.`,
      });
    }

    const endDate = new Date(booking.endDate);
    const actualReturnDate = new Date();

    const timeDiff = actualReturnDate.getTime() - endDate.getTime();
    // 🔄 FIX: overdue calculation — partial day ekakath round UP wenna
    // (kaleta 5h late unath 1 day rate eka wenawa — client eka yawu rate rules)
    const overdueDays = timeDiff > 0 ? Math.ceil(timeDiff / (1000 * 3600 * 24)) : 0;

    const dailyRate = booking.equipmentId?.dailyRate || 0;
    const lateFee = overdueDays * dailyRate;

    const deposit = booking.securityDeposit || 5000;
    const damage = Math.max(0, Number(damageCharges) || 0);

    // 🔑 FIX: netRefund eka negative wenna epa — deposit eka 0ata limit
    // (extra fee claim karanna one nam damageCharges eke danna puluwan)
    const netRefund = Math.max(0, deposit - lateFee - damage);

    booking.actualReturnDate = actualReturnDate;
    booking.overdueDays = overdueDays; // 🆕 report ekata save
    booking.lateFee = lateFee;
    booking.damageCharges = damage;
    booking.damageDescription = damageDescription || ''; // 🆕
    booking.netRefund = netRefund;
    booking.status = 'Completed';
    await booking.save();

    await Equipment.findByIdAndUpdate(booking.equipmentId._id, { status: 'Available' });

    res.status(200).json({
      message: 'Check-In successful',
      data: {
        bookingId: booking.bookingId,
        overdueDays,
        lateFee,
        damage,
        netRefund,
        status: booking.status,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 6. TRACK BOOKING (GET BY CUSTOM BOOKING ID)
// ============================================
const trackBooking = async (req, res) => {
  try {
    let searchId = req.params.bookingId;

    if (!searchId.startsWith('#')) {
      searchId = '#' + searchId;
    }

    const booking = await Booking.findOne({ bookingId: searchId })
      .populate('customerId', 'name email phone')
      .populate('equipmentId', 'name dailyRate category imageUrl');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found. Please check your ID.' });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 7. GET DASHBOARD STATS (TPS-198)
// ============================================
const getDashboardStats = async (req, res) => {
  try {
    const [activeRentals, pendingApprovals] = await Promise.all([
      Booking.countDocuments({ status: 'Active' }),
      Booking.countDocuments({ status: 'Pending' }),
    ]);

    const today = new Date();
    const overdueReturns = await Booking.countDocuments({
      status: 'Active',
      endDate: { $lt: today },
    });

    // 🔑 FIX: Revenue eka rentalFee eken witharak — totalFee eke deposit
    // ekath thiyena nisa revenue walata deposit eka ewanawa
    const revenueData = await Booking.aggregate([
      { $match: { status: { $in: ['Active', 'Completed'] } } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
            },
          },
        },
      },
    ]);

    const totalRevenue = revenueData.length > 0 ? revenueData[0].total : 0;

    res.status(200).json({ activeRentals, pendingApprovals, overdueReturns, totalRevenue });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 8. GET UPCOMING RETURNS (TPS-201)
// ============================================
const getUpcomingReturns = async (req, res) => {
  try {
    const today = new Date();

    const upcomingReturns = await Booking.find({
      status: 'Active',
      endDate: { $gte: today },
    })
      .sort({ endDate: 1 })
      .limit(5)
      .populate('customerId', 'name phone')
      .populate('equipmentId', 'name equipmentCode');

    res.status(200).json(upcomingReturns);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 9. GET CHART DATA (TPS-205)
// ============================================
const getChartData = async (req, res) => {
  try {
    // 🔄 FIX: revenue walin deposit eka aycin karala rental income witharak
    const revenueByCategory = await Booking.aggregate([
      { $match: { status: { $in: ['Active', 'Completed'] } } },
      {
        $lookup: {
          from: 'equipment',
          localField: 'equipmentId',
          foreignField: '_id',
          as: 'equipmentInfo',
        },
      },
      { $unwind: '$equipmentInfo' },
      {
        $group: {
          _id: '$equipmentInfo.category',
          revenue: {
            $sum: {
              $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
            },
          },
          count: { $sum: 1 },
        },
      },
      { $project: { name: '$_id', value: '$revenue', count: 1, _id: 0 } },
    ]);

    const monthlyRevenue = await Booking.aggregate([
      { $match: { status: { $in: ['Active', 'Completed'] } } },
      {
        $group: {
          _id: { $month: '$createdAt' },
          revenue: {
            $sum: {
              $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { month: '$_id', revenue: 1, _id: 0 } },
    ]);

    res.status(200).json({ revenueByCategory, monthlyRevenue });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 10. SEARCH BOOKING FOR CHECK-IN (TPS-185)
// ============================================
const searchBookingForCheckIn = async (req, res) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const users = await User.find({ phone: { $regex: query, $options: 'i' } });
    const userIds = users.map((u) => u._id);

    const bookings = await Booking.find({
      status: { $in: ['Active', 'Approved'] },
      $or: [
        { bookingId: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }, // 🔄 regex escape
        { customerId: { $in: userIds } },
      ],
    })
      .populate('customerId', 'name phone nic email')
      .populate('equipmentId', 'name dailyRate equipmentCode');

    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 11. GET MY BOOKINGS (logged-in customer only) 🆕
// ============================================
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('customerId', 'name email phone')
      .populate(
        'equipmentId',
        'name dailyRate category imageUrl equipmentCode securityDeposit'
      );

    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// EXPORTS
// ============================================
module.exports = {
  checkAvailability, // 🆕 — Frontend ItemDetails "Check Availability" call ekata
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
};