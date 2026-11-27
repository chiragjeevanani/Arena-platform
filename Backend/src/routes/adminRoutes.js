const express = require('express');
const { getAdminCancellationPolicy, updateAdminCancellationPolicy } = require('../controllers/cancellationPolicyController');
const multer = require('multer');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  createArena,
  createCourt,
  deleteCourt,
  patchArena,
  listAdminArenas,
  getAdminArena,
  updateCourt,
  deleteArena,
} = require('../controllers/adminArenaController');
const {
  listCourtSlots,
  listArenaSlots,
  createCourtSlot,
  deleteCourtSlot,
} = require('../controllers/adminSlotController');
const { uploadArenaImage } = require('../controllers/adminUploadController');
const {
  listAdminBookings,
  updateAdminBooking,
  refundAdminBooking,
  listManualRefunds,
} = require('../controllers/adminBookingController');
const {
  createMembershipPlan,
  listMembershipPlans,
  patchMembershipPlan,
  deleteMembershipPlan,
  adminMembershipStats,
  listUserMemberships,
} = require('../controllers/adminMembershipPlanController');
const {
  createCoachingBatch,
  listCoachingBatches,
  updateCoachingBatch,
  deleteCoachingBatch,
  listBatchStudentsWithProgress,
  enrollOfflineStudent
} = require('../controllers/adminCoachingBatchController');
const {
  createInventoryItem,
  listInventoryItems,
  updateInventoryItem,
  deleteInventoryItem,
} = require('../controllers/adminInventoryController');
const { createPosSale, listPosSales, getPosSaleById } = require('../controllers/adminPosController');
const {
  createCmsContent,
  listCmsContent,
  updateCmsContent,
  deleteCmsContent,
} = require('../controllers/adminCmsController');
const { 
  listAdminUsers, 
  patchAdminUser, 
  createAdminUser 
} = require('../controllers/adminUserController');
const { adminReportSummary } = require('../controllers/adminReportController');
const { getDailyCourtReport } = require('../controllers/adminDailyReportController');
const {
  listSponsors,
  createSponsor,
  patchSponsor,
  deleteSponsor,
} = require('../controllers/adminSponsorController');
const { 
  listEventRegistrations, 
  updateRegistrationStatus 
} = require('../controllers/adminEventController');
const { listAdminArenaBlocks } = require('../controllers/adminAvailabilityController');
const { listStaffAttendance } = require('../controllers/adminStaffAttendanceController');
const {
  getReferralSettings,
  updateReferralSettings,
  getReferralsList,
  getWalletsList,
  adjustWalletBalance,
} = require('../controllers/adminReferralController');
const {
  getSlotFreeConfig,
  updateSlotFreeConfig,
  getSlotPricingConfig,
  updateSlotPricingConfig,
  getPointsDiscountConfig,
  updatePointsDiscountConfig,
  listFreedSlots,
  markSlotResold,
  listPointsWallets,
  adjustPointsBalance,
  listSlotMemberships,
} = require('../controllers/adminSlotMembershipController');
const {
  createCoupon,
  listCoupons,
  updateCoupon,
  deleteCoupon,
} = require('../controllers/adminCouponController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('SUPER_ADMIN'));

router.get('/users', asyncHandler(listAdminUsers));
router.post('/users', asyncHandler(createAdminUser));
router.patch('/users/:id', asyncHandler(patchAdminUser));

router.get('/reports/summary', asyncHandler(adminReportSummary));
router.get('/reports/daily', asyncHandler(getDailyCourtReport));

router.get('/sponsors', asyncHandler(listSponsors));
router.post('/sponsors', asyncHandler(createSponsor));
router.patch('/sponsors/:id', asyncHandler(patchSponsor));
router.delete('/sponsors/:id', asyncHandler(deleteSponsor));

router.get('/bookings', asyncHandler(listAdminBookings));
router.patch('/bookings/:bookingId', asyncHandler(updateAdminBooking));
router.post('/bookings/:bookingId/refund', asyncHandler(refundAdminBooking));
router.get('/refunds', asyncHandler(listManualRefunds));
// Super Admin refunds any customer, full or partial, to their Arena Wallet
router.get('/customers/:userId/refundables', asyncHandler(require('../controllers/adminCustomerRefundController').getRefundables));
router.post('/customers/:userId/refunds', asyncHandler(require('../controllers/adminCustomerRefundController').postRefund));
router.get('/customer-refunds', asyncHandler(require('../controllers/adminCustomerRefundController').listRecentRefunds));
router.get('/broadcasts', asyncHandler(require('../controllers/broadcastController').listBroadcasts));
router.post('/broadcasts', asyncHandler(require('../controllers/broadcastController').sendBroadcast));

router.get('/membership-plans/stats', asyncHandler(adminMembershipStats));
router.get('/memberships', asyncHandler(listUserMemberships));
router.post('/membership-plans', asyncHandler(createMembershipPlan));
router.get('/membership-plans', asyncHandler(listMembershipPlans));
router.patch('/membership-plans/:planId', asyncHandler(patchMembershipPlan));
router.delete('/membership-plans/:planId', asyncHandler(deleteMembershipPlan));

router.post('/coaching-batches', asyncHandler(createCoachingBatch));
router.get('/coaching-batches', asyncHandler(listCoachingBatches));
router.get('/coaching-batches/:batchId/students', asyncHandler(listBatchStudentsWithProgress));
router.post('/coaching-batches/:batchId/enroll-offline', asyncHandler(enrollOfflineStudent));
router.patch('/coaching-batches/:batchId', asyncHandler(updateCoachingBatch));
router.delete('/coaching-batches/:batchId', asyncHandler(deleteCoachingBatch));

router.post('/inventory', asyncHandler(createInventoryItem));
router.get('/inventory', asyncHandler(listInventoryItems));
router.patch('/inventory/:itemId', asyncHandler(updateInventoryItem));
router.delete('/inventory/:itemId', asyncHandler(deleteInventoryItem));

router.post('/pos/sales', asyncHandler(createPosSale));
router.get('/pos/sales', asyncHandler(listPosSales));
router.get('/pos/sales/:saleId', asyncHandler(getPosSaleById));

router.post('/cms', asyncHandler(createCmsContent));
router.get('/cms', asyncHandler(listCmsContent));
router.patch('/cms/:contentId', asyncHandler(updateCmsContent));
router.delete('/cms/:contentId', asyncHandler(deleteCmsContent));

router.get('/events/registrations', asyncHandler(listEventRegistrations));
router.patch('/events/registrations/:id', asyncHandler(updateRegistrationStatus));

router.get('/arenas', asyncHandler(listAdminArenas));
router.get('/arenas/:arenaId', asyncHandler(getAdminArena));
router.post('/arenas', asyncHandler(createArena));
router.patch('/arenas/:arenaId', asyncHandler(patchArena));
router.delete('/arenas/:arenaId', asyncHandler(deleteArena));
router.get('/arenas/:arenaId/blocks', asyncHandler(listAdminArenaBlocks));
router.post('/arenas/:arenaId/courts', asyncHandler(createCourt));
router.patch('/courts/:courtId', asyncHandler(updateCourt));
router.delete('/courts/:courtId', asyncHandler(deleteCourt));

router.get('/arenas/:arenaId/slots', asyncHandler(listArenaSlots));
router.get('/arenas/:arenaId/courts/:courtId/slots', asyncHandler(listCourtSlots));
router.post('/arenas/:arenaId/courts/:courtId/slots', asyncHandler(createCourtSlot));
router.delete('/slots/:slotId', asyncHandler(deleteCourtSlot));

router.post(
  '/upload/image',
  upload.single('file'),
  asyncHandler(uploadArenaImage)
);

// Staff Attendance Logs
router.get('/staff-attendance', asyncHandler(listStaffAttendance));

// Referral System & Wallet Management
router.get('/settings/cancellation-policy', asyncHandler(getAdminCancellationPolicy));
router.put('/settings/cancellation-policy', asyncHandler(updateAdminCancellationPolicy));
router.get('/referrals/settings', asyncHandler(getReferralSettings));
router.put('/referrals/settings', asyncHandler(updateReferralSettings));
router.get('/referrals', asyncHandler(getReferralsList));
router.get('/wallets', asyncHandler(getWalletsList));
router.post('/wallets/adjust', asyncHandler(adjustWalletBalance));

// Slot Membership Management
router.get('/slot-memberships', asyncHandler(listSlotMemberships));
router.get('/slot-free-config/:arenaId', asyncHandler(getSlotFreeConfig));
router.put('/slot-free-config/:arenaId', asyncHandler(updateSlotFreeConfig));
router.get('/slot-pricing-config/:arenaId', asyncHandler(getSlotPricingConfig));
router.put('/slot-pricing-config/:arenaId', asyncHandler(updateSlotPricingConfig));
router.get('/points-discount-config', asyncHandler(getPointsDiscountConfig));
router.put('/points-discount-config', asyncHandler(updatePointsDiscountConfig));
router.get('/freed-slots', asyncHandler(listFreedSlots));
router.patch('/freed-slots/:id/resold', asyncHandler(markSlotResold));
router.get('/points-wallets', asyncHandler(listPointsWallets));
router.post('/points-wallets/adjust', asyncHandler(adjustPointsBalance));

// Coupon Management
router.post('/coupons', asyncHandler(createCoupon));
router.get('/coupons', asyncHandler(listCoupons));
router.patch('/coupons/:couponId', asyncHandler(updateCoupon));
router.delete('/coupons/:couponId', asyncHandler(deleteCoupon));

module.exports = router;
