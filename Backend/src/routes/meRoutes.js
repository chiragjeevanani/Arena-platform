const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  createMyBooking,
  listMyBookings,
  cancelMyBooking,
  getCancelQuote,
  quoteMyCheckout,
  checkoutMyBookings,
  computeBookingPricing,
} = require('../controllers/meBookingController');
const { getMyWallet, topUpMyWallet } = require('../controllers/meWalletController');
const { listMyMemberships, purchaseMembership } = require('../controllers/meMembershipController');
const {
  createMyEnrollment,
  listMyEnrollments,
  cancelMyEnrollment,
  getMyEnrollmentById,
  payMyCoachingMonth,
} = require('../controllers/meEnrollmentController');
const { createPaymentIntent, listMyPayments } = require('../controllers/mePaymentController');
const { patchMyProfile } = require('../controllers/meProfileController');
const { listMyAttendance } = require('../controllers/meAttendanceController');
const { listMyEventRegistrations, cancelMyEventRegistration } = require('../controllers/meEventController');
const { getMyReferrals } = require('../controllers/meReferralController');
const {
  checkSlotAvailability,
  previewSlotMembershipPricing,
  getMySlotMemberships,
  freeMySlot,
  purchaseSlotMembership,
  getMyPointsWallet,
  getMyPointsTransactions,
} = require('../controllers/meSlotMembershipController');
const { handleCcavenueCallback } = require('../controllers/paymentCallbackController');
const {
  listPublicCoupons,
  validateCoupon,
} = require('../controllers/adminCouponController');


const router = express.Router();

// Public payment callback (Exempt from authorization header/tokens)
router.post('/payments/ccavenue/callback', asyncHandler(handleCcavenueCallback));

router.use(requireAuth);
router.use(requireRole('CUSTOMER', 'COACH', 'ARENA_ADMIN', 'RECEPTIONIST'));

router.post('/bookings', asyncHandler(createMyBooking));
router.post('/bookings/pricing', asyncHandler(computeBookingPricing));
router.post('/bookings/checkout/quote', asyncHandler(quoteMyCheckout));
router.post('/bookings/checkout', asyncHandler(checkoutMyBookings));
router.get('/bookings', asyncHandler(listMyBookings));
router.get('/bookings/:id/cancel-quote', asyncHandler(getCancelQuote));
router.patch('/bookings/:id/cancel', asyncHandler(cancelMyBooking));
// A booking that clashes with an event / whole-arena booking: cancel it for a full refund (any time).
router.post('/bookings/:id/clash-refund', asyncHandler(async (req, res) => {
  const mongoose = require('mongoose');
  const Booking = require('../models/Booking');
  const ArenaDayBooking = require('../models/ArenaDayBooking');
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid booking' });
  const b = await Booking.findOne({ _id: req.params.id, userId: req.auth.sub }).lean();
  if (!b || !b.affectedBy?.holdId) return res.status(400).json({ error: 'This booking is not affected by an event' });
  const hold = await ArenaDayBooking.findById(b.affectedBy.holdId);
  if (!hold) return res.status(404).json({ error: 'Not found' });
  const out = await require('../services/courtHolds').refundAffected(hold, b._id, { by: 'customer' });
  return res.json({ refunded: out.refunded || 0 });
}));
// …or reschedule it to another free time (same arena, any court, within 30 days) at no extra cost.
router.post('/bookings/:id/clash-reschedule', asyncHandler(async (req, res) => {
  const mongoose = require('mongoose');
  const Booking = require('../models/Booking');
  const ArenaDayBooking = require('../models/ArenaDayBooking');
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid booking' });
  const b = await Booking.findOne({ _id: req.params.id, userId: req.auth.sub }).lean();
  if (!b || !b.affectedBy?.holdId) return res.status(400).json({ error: 'This booking is not affected by an event' });
  const hold = await ArenaDayBooking.findById(b.affectedBy.holdId);
  if (!hold) return res.status(404).json({ error: 'Not found' });
  const { courtId, date, timeSlot } = req.body || {};
  const a = await require('../services/courtHolds').moveAffected(hold, b._id, { courtId, date, timeSlot }, { by: 'customer' });
  const updated = await Booking.findById(b._id).lean();
  return res.json({ booking: Booking.toPublic ? Booking.toPublic(updated) : updated, to: a.to });
}));

router.get('/wallet', asyncHandler(getMyWallet));
router.post('/wallet/top-up', asyncHandler(topUpMyWallet));

router.get('/referrals', asyncHandler(getMyReferrals));

router.get('/memberships', asyncHandler(listMyMemberships));
router.post('/memberships/purchase', asyncHandler(purchaseMembership));

router.post('/enrollments', asyncHandler(createMyEnrollment));
router.get('/enrollments', asyncHandler(listMyEnrollments));
router.get('/enrollments/:id', asyncHandler(getMyEnrollmentById));
router.patch('/enrollments/:id/cancel', asyncHandler(cancelMyEnrollment));
router.post('/enrollments/:id/pay-month', asyncHandler(payMyCoachingMonth));

router.post('/payments/intent', asyncHandler(createPaymentIntent));
router.get('/payments', asyncHandler(listMyPayments));

router.patch('/profile', asyncHandler(patchMyProfile));
router.get('/attendance', asyncHandler(listMyAttendance));
router.get('/event-registrations', asyncHandler(listMyEventRegistrations));
router.patch('/event-registrations/:id/cancel', asyncHandler(cancelMyEventRegistration));

// Slot Memberships
router.get('/slot-memberships', asyncHandler(getMySlotMemberships));
router.post('/slot-memberships/purchase', asyncHandler(purchaseSlotMembership));
router.post('/slot-memberships/check-availability', asyncHandler(checkSlotAvailability));
router.post('/slot-memberships/preview-pricing', asyncHandler(previewSlotMembershipPricing));
router.post('/slot-memberships/:id/free-slot', asyncHandler(freeMySlot));

// Bonus Points
router.get('/points-wallet', asyncHandler(getMyPointsWallet));
router.get('/points-transactions', asyncHandler(getMyPointsTransactions));

// Coupons
router.get('/coupons/public', asyncHandler(listPublicCoupons));
router.post('/coupons/validate', asyncHandler(validateCoupon));

module.exports = router;
