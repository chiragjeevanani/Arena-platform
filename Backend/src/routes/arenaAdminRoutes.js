const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  requireArenaStaff,
  requireQueryArenaMatchesScope,
  requireBodyArenaIdMatchesScope,
  requireBookingInArenaScope,
  requireCoachingBatchInArenaScope,
  requireInventoryItemInArenaScope,
  requireCmsContentInArenaScope,
  requireCourtInArenaScope,
  requireBlockInArenaScope,
  requireSaleInArenaScope,
} = require('../middleware/arenaStaffScope');
const {
  listAdminBookings,
  updateAdminBooking,
  refundAdminBooking,
  listManualRefunds,
} = require('../controllers/adminBookingController');
const { uploadArenaImage } = require('../controllers/adminUploadController');
const {
  createMembershipPlan,
  listMembershipPlans,
} = require('../controllers/adminMembershipPlanController');
const {
  createCoachingBatch,
  listCoachingBatches,
  updateCoachingBatch,
  listBatchStudentsWithProgress,
} = require('../controllers/adminCoachingBatchController');
const {
  createInventoryItem,
  listInventoryItems,
  updateInventoryItem,
  deleteInventoryItem,
} = require('../controllers/adminInventoryController');
const { createPosSale, listPosSales, getPosSaleById } = require('../controllers/adminPosController');
const { listEventRegistrations, updateRegistrationStatus } = require('../controllers/adminEventController');
const { listAttendanceRegister, updateAttendanceSession } = require('../controllers/arenaAttendanceRegisterController');
const {
  listArenaFees, recordArenaFee,
  listArenaBatches, listArenaBatchStudents, getArenaBatchAttendance, saveArenaBatchAttendance, addArenaBatchStudent, createStudentLogin,
} = require('../controllers/arenaCoachingController');
const { listReservedSlots, createReservedSlot, updateReservedSlot, releaseReservedDate, restoreReservedDate, endReservedSlot } = require('../controllers/reservedSlotController');
const { listArenaBookings, previewArenaBooking, createArenaBooking, cancelArenaBooking, moveAffectedBooking, refundAffectedBooking } = require('../controllers/arenaDayBookingController');
const { getStaffRoster, addRosterStaff, updateRosterStaff, removeRosterStaff } = require('../controllers/arenaStaffRosterController');
const {
  createCmsContent,
  listCmsContent,
  updateCmsContent,
  deleteCmsContent,
} = require('../controllers/adminCmsController');
const {
  getMyArena,
  patchMyArena,
  listArenaStaff
} = require('../controllers/arenaAdminArenaController');
const {
  listMyCourts,
  createMyCourt,
  patchMyCourt,
  deleteMyCourt,
  listMyCourtSlots,
  createMyCourtSlot,
  deleteMyCourtSlot
} = require('../controllers/arenaAdminCourtController');
const {
  listMyBlocks,
  createMyBlock,
  deleteMyBlock,
  getBlockSummary
} = require('../controllers/arenaAdminBlockController');
const {
  getWalkinCourts,
  getWalkinSlots,
  createWalkinBooking,
  searchWalkinCustomers,
  createWalkinCustomer,
} = require('../controllers/arenaAdminWalkinController');

const { markStaffAttendance, listStaffAttendance } = require('../controllers/adminStaffAttendanceController');
const { getDailyCourtReport } = require('../controllers/adminDailyReportController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.use(requireAuth);
router.use(asyncHandler(requireArenaStaff));

router.get('/bookings', requireQueryArenaMatchesScope, asyncHandler(listAdminBookings));
router.patch(
  '/bookings/:bookingId',
  asyncHandler(requireBookingInArenaScope),
  asyncHandler(updateAdminBooking)
);
router.post(
  '/bookings/:bookingId/refund',
  asyncHandler(requireBookingInArenaScope),
  asyncHandler(refundAdminBooking)
);
router.get('/refunds', asyncHandler(listManualRefunds));

router.post(
  '/membership-plans',
  requireBodyArenaIdMatchesScope,
  asyncHandler(createMembershipPlan)
);
router.get(
  '/membership-plans',
  requireQueryArenaMatchesScope,
  asyncHandler(listMembershipPlans)
);

router.get(
  '/coaching-batches',
  requireQueryArenaMatchesScope,
  asyncHandler(listCoachingBatches)
);
router.get(
  '/coaching-batches/:batchId/students',
  asyncHandler(requireCoachingBatchInArenaScope),
  asyncHandler(listBatchStudentsWithProgress)
);
// Removed POST and PATCH for coaching batches to maintain read-only access for Arena Staff

router.post('/inventory', requireBodyArenaIdMatchesScope, asyncHandler(createInventoryItem));
router.get('/inventory', requireQueryArenaMatchesScope, asyncHandler(listInventoryItems));
router.patch(
  '/inventory/:itemId',
  asyncHandler(requireInventoryItemInArenaScope),
  asyncHandler(updateInventoryItem)
);
router.delete(
  '/inventory/:itemId',
  asyncHandler(requireInventoryItemInArenaScope),
  asyncHandler(deleteInventoryItem)
);

router.post('/pos/sales', requireBodyArenaIdMatchesScope, asyncHandler(createPosSale));
router.get('/pos/sales', requireQueryArenaMatchesScope, asyncHandler(listPosSales));
router.get(
  '/pos/sales/:saleId',
  asyncHandler(requireSaleInArenaScope),
  asyncHandler(getPosSaleById)
);

router.post('/cms', requireBodyArenaIdMatchesScope, asyncHandler(createCmsContent));
router.get('/cms', requireQueryArenaMatchesScope, asyncHandler(listCmsContent));
router.get('/events/registrations', listEventRegistrations);
router.get('/attendance-register', asyncHandler(listAttendanceRegister));
router.get('/reserved-slots', asyncHandler(listReservedSlots));
router.post('/reserved-slots', asyncHandler(createReservedSlot));
router.patch('/reserved-slots/:id', asyncHandler(updateReservedSlot));
router.post('/reserved-slots/:id/release', asyncHandler(releaseReservedDate));
router.post('/reserved-slots/:id/restore', asyncHandler(restoreReservedDate));
router.post('/reserved-slots/:id/end', asyncHandler(endReservedSlot));
// Whole-arena day bookings (every court, all day, for one client)
router.get('/arena-bookings', asyncHandler(listArenaBookings));
router.get('/arena-bookings/preview', asyncHandler(previewArenaBooking));
router.post('/arena-bookings', asyncHandler(createArenaBooking));
router.post('/arena-bookings/:id/cancel', asyncHandler(cancelArenaBooking));
router.post('/arena-bookings/:id/affected/:bookingId/move', asyncHandler(moveAffectedBooking));
router.post('/arena-bookings/:id/affected/:bookingId/refund', asyncHandler(refundAffectedBooking));
router.get('/staff-roster', asyncHandler(getStaffRoster));
router.post('/staff-roster', asyncHandler(addRosterStaff));
router.patch('/staff-roster/:id', asyncHandler(updateRosterStaff));
router.delete('/staff-roster/:id', asyncHandler(removeRosterStaff));
router.patch('/attendance-register/:sessionId', asyncHandler(updateAttendanceSession));
// Coaching batches at this arena: students, attendance taken by the arena, adding students, app logins
router.get('/coaching/batches', asyncHandler(listArenaBatches));
router.get('/coaching/batches/:batchId/students', asyncHandler(listArenaBatchStudents));
router.post('/coaching/batches/:batchId/students', asyncHandler(addArenaBatchStudent));
router.get('/coaching/batches/:batchId/attendance', asyncHandler(getArenaBatchAttendance));
router.put('/coaching/batches/:batchId/attendance', asyncHandler(saveArenaBatchAttendance));
router.post('/coaching/students/:userId/login', asyncHandler(createStudentLogin));
router.get('/coaching/fees', asyncHandler(listArenaFees));
router.post('/coaching/enrollments/:enrollmentId/fee', asyncHandler(recordArenaFee));
router.patch('/events/registrations/:id', updateRegistrationStatus);
router.patch(
  '/cms/:contentId',
  asyncHandler(requireCmsContentInArenaScope),
  asyncHandler(updateCmsContent)
);
router.delete(
  '/cms/:contentId',
  asyncHandler(requireCmsContentInArenaScope),
  asyncHandler(deleteCmsContent)
);

// Arena self-management
router.get('/arena', asyncHandler(getMyArena));
router.get('/list-staff', asyncHandler(listArenaStaff));
router.patch('/arena', asyncHandler(patchMyArena));
router.post('/upload/image', upload.single('file'), asyncHandler(uploadArenaImage));
router.get('/broadcasts', asyncHandler(require('../controllers/broadcastController').listBroadcasts));
router.post('/broadcasts', asyncHandler(require('../controllers/broadcastController').sendBroadcast));

// Courts
router.get('/courts', asyncHandler(listMyCourts));
router.post('/courts', asyncHandler(createMyCourt));
router.patch('/courts/:courtId', asyncHandler(requireCourtInArenaScope), asyncHandler(patchMyCourt));
router.delete('/courts/:courtId', asyncHandler(requireCourtInArenaScope), asyncHandler(deleteMyCourt));

// Slots
router.get('/courts/:courtId/slots', asyncHandler(listMyCourtSlots));
router.post('/courts/:courtId/slots', asyncHandler(createMyCourtSlot));
router.delete('/slots/:slotId', asyncHandler(deleteMyCourtSlot));

// Availability Blocks
router.get('/blocks', asyncHandler(listMyBlocks));
router.get('/blocks/summary', asyncHandler(getBlockSummary));
router.post('/blocks', asyncHandler(createMyBlock));
router.delete('/blocks/:blockId', asyncHandler(requireBlockInArenaScope), asyncHandler(deleteMyBlock));

// Walk-In Booking (staff can book on behalf of a customer)
router.get('/walkin/courts', asyncHandler(getWalkinCourts));
router.get('/walkin/slots', asyncHandler(getWalkinSlots));
router.get('/walkin/customers/search', asyncHandler(searchWalkinCustomers));
router.post('/walkin/customers', asyncHandler(createWalkinCustomer));
router.post('/walkin/book', asyncHandler(createWalkinBooking));

// Staff Attendance
router.post('/staff-attendance', requireBodyArenaIdMatchesScope, asyncHandler(markStaffAttendance));
router.get('/staff-attendance', requireQueryArenaMatchesScope, asyncHandler(listStaffAttendance));

// Daily Court Booking Report (Arena Admin — scoped to own arena)
router.get('/reports/daily', asyncHandler(getDailyCourtReport));

module.exports = router;
