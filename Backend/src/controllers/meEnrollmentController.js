const mongoose = require('mongoose');
const BatchEnrollment = require('../models/BatchEnrollment');
const CoachingBatch = require('../models/CoachingBatch');
const Arena = require('../models/Arena');
const CoachingAttendance = require('../models/CoachingAttendance');
const CoachStudentProgress = require('../models/CoachStudentProgress');
const { createNotification } = require('../services/notificationService');

async function countActiveEnrollments(batchId) {
  return BatchEnrollment.countDocuments({
    batchId,
    status: { $in: ['pending', 'confirmed'] },
  });
}

const { deductFromWallet } = require('../services/walletService');
const { enrollmentTotal, vatPercent } = require('../services/catalogPricing');

async function createMyEnrollment(req, res) {
  const { batchId, paymentMethod } = req.body;
  if (!batchId || !mongoose.isValidObjectId(batchId)) {
    return res.status(400).json({ error: 'Valid batchId is required' });
  }

  const batch = await CoachingBatch.findById(batchId);
  if (!batch || !batch.isPublished) {
    return res.status(404).json({ error: 'Batch not found' });
  }

  // Guard: prevent enrolling in batches whose end date has already passed
  const today = new Date().toISOString().slice(0, 10);
  if (batch.endDate && batch.endDate < today) {
    return res.status(400).json({ error: 'This coaching batch has already ended and is no longer accepting enrollments' });
  }

  const arena = await Arena.findById(batch.arenaId);
  if (!arena || !arena.isPublished) {
    return res.status(404).json({ error: 'Arena not found' });
  }

  const userId = req.auth.sub;

  // Online (card) enrolments are created by payment finalization after the gateway confirms.
  // This endpoint only handles wallet and pay-at-arena; anything else would be a free enrolment.
  const method = paymentMethod || 'cash';
  if (!['wallet', 'cash'].includes(method)) {
    return res.status(400).json({ error: 'Use online payment to enrol with a card' });
  }
  const payAmount = enrollmentTotal(batch);

  // Atomic transaction: duplicate check + capacity check + enrollment creation
  // This eliminates the race-condition window where two concurrent requests could both
  // pass the capacity check and both succeed, overselling the batch.
  const session = await mongoose.startSession();
  session.startTransaction();
  let enrollment;
  try {
    const existing = await BatchEnrollment.findOne(
      { batchId: batch._id, userId, status: { $in: ['pending', 'confirmed'] } },
      null,
      { session }
    );
    if (existing) {
      await session.abortTransaction();
      return res.status(409).json({ error: 'Already enrolled in this batch' });
    }

    const taken = await BatchEnrollment.countDocuments(
      { batchId: batch._id, status: { $in: ['pending', 'confirmed'] } },
      { session }
    );
    if (taken >= batch.capacity) {
      await session.abortTransaction();
      return res.status(400).json({ error: 'Batch is full' });
    }

    [enrollment] = await BatchEnrollment.create(
      [{ batchId: batch._id, userId, status: 'confirmed' }],
      { session }
    );

    await session.commitTransaction();
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }

  // Wallet payment uses the server-side batch price (never a client amount). If the wallet
  // can't cover it, the enrolment just created is rolled back.
  if (method === 'wallet' && payAmount > 0) {
    try {
      await deductFromWallet(userId, payAmount, 'coaching_enrollment', {
        batchId: String(batch._id),
        enrollmentId: enrollment._id.toString(),
      });
    } catch (err) {
      await BatchEnrollment.deleteOne({ _id: enrollment._id });
      if (err.status === 400) {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }
      throw err;
    }
  }
  // Paid from the wallet: the first month is covered. "Pay at arena" stays unrecorded until the desk records it.
  if (method === 'wallet') {
    try { await require('../services/coachingFees').startPaidPeriod(enrollment._id, batch, 'wallet'); } catch (e) { console.error('[fees] start period', e.message); }
  }

  const b_price = Number(batch.price || 0);
  const b_regFee = Number(batch.registrationFee ?? 0);
  const b_tax = Number(batch.taxPercent ?? vatPercent());
  const base = b_price + b_regFee;
  const total = enrollmentTotal(batch);

  await createNotification(
    userId,
    'Enrollment Successful',
    `You have successfully enrolled in the batch: ${batch.title}.`,
    'success',
    { batchId: batch._id.toString() }
  );

  return res.status(201).json({
    enrollment: BatchEnrollment.toPublic(enrollment, {
      batchTitle: batch.title,
      arenaId: batch.arenaId.toString(),
      arenaName: arena?.name || 'Arena',
      arenaImage: arena?.images?.[0] || '',
      location: arena?.location?.address || arena?.name || 'Arena',
      price: total,
      basePrice: base,
      taxPercent: b_tax,
      date: enrollment.createdAt,
      timing: batch.scheduleTime || 'See schedule',
      days: batch.schedule || 'Coaching',
      coachName: batch.title || 'Certified Coach'
    }),
  });
}

async function listMyEnrollments(req, res) {
  const userId = req.auth.sub;
  const list = await BatchEnrollment.find({ userId }).sort({ createdAt: -1 }).lean();
  const batchIds = list.map((e) => e.batchId);
  const batches = await CoachingBatch.find({ _id: { $in: batchIds } }).lean();
  const batchById = new Map(batches.map((b) => [b._id.toString(), b]));

  const out = (await Promise.all(list.map(async (e) => {
    const eBatchId = e.batchId ? String(e.batchId) : '';
    const b = batches.find(batch => String(batch._id) === eBatchId);
    if (!b) return null; // Filter out orphaned enrollments
    
    let arena = null;
    if (b && b.arenaId) {
       arena = await Arena.findById(b.arenaId).lean();
    }
    
    const b_price = Number(b?.price || 0);
    const b_regFee = Number(b?.registrationFee ?? 0);
    const b_tax = Number(b?.taxPercent ?? vatPercent());
    const base = b_price + b_regFee;
    const total = enrollmentTotal(b);

    return BatchEnrollment.toPublic(e, {
      batchTitle: b?.title || 'Coaching Program',
      arenaId: b ? String(b.arenaId) : '',
      arenaName: arena?.name || b?.arenaName || 'Arena',
      arenaImage: arena?.images?.[0] || '',
      location: arena?.location?.address || arena?.name || b?.arenaName || 'Arena',
      price: total,
      basePrice: base,
      taxPercent: b_tax,
      date: e.createdAt,
      timing: b?.scheduleTime || 'See schedule',
      days: b?.schedule || 'Coaching',
      coachName: b?.title || 'Certified Coach',
      batchEndDate: b?.endDate || null,
      fee: ['confirmed', 'pending'].includes(e.status) ? require('../services/coachingFees').feeStatus(e, b) : null,
    });
  }))).filter(Boolean);

  return res.json({ enrollments: out });
}

/**
 * POST /me/enrollments/:id/pay-month { months? } — pay the next month(s) of the coaching fee from
 * the Arena Wallet. (Card / cash renewals are recorded by the arena desk.)
 */
async function payMyCoachingMonth(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Invalid enrollment id' });
  const e = await BatchEnrollment.findOne({ _id: id, userId: req.auth.sub, status: 'confirmed' });
  if (!e) return res.status(404).json({ error: 'Enrollment not found' });
  const batch = await CoachingBatch.findById(e.batchId).lean();
  if (!batch) return res.status(404).json({ error: 'Batch not found' });
  const fees = require('../services/coachingFees');
  const months = Math.max(1, Math.min(12, Math.round(Number(req.body?.months) || 1)));
  const { from, to } = fees.nextPeriod(e, batch, months);
  if (to < from) return res.status(400).json({ error: 'Your fees are already paid to the end of this batch' });
  const amount = Math.round(fees.monthlyFee(batch) * months * 1000) / 1000;
  if (amount > 0) {
    try {
      await deductFromWallet(req.auth.sub, amount, 'coaching_fee', { batchId: String(batch._id), enrollmentId: String(e._id), from, to });
    } catch (err) {
      if (err.status === 400) return res.status(400).json({ error: `Not enough wallet balance (OMR ${amount.toFixed(3)} needed). Top up or pay at the arena desk.` });
      throw err;
    }
  }
  const paid = await fees.recordFeePayment(e, batch, { months, amount, method: 'wallet', recordedBy: req.auth.sub });
  await createNotification(req.auth.sub, 'Coaching fee paid', `Thank you — your ${batch.title} fee is paid until ${paid.to} (OMR ${paid.amount.toFixed(3)} from your wallet).`, 'success', { kind: 'coaching_fee_paid', enrollmentId: String(e._id) });
  return res.json({ paidUntil: paid.to, amount: paid.amount, fee: fees.feeStatus(e, batch) });
}

async function cancelMyEnrollment(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid enrollment id' });
  }

  const enrollment = await BatchEnrollment.findOne({ _id: id, userId: req.auth.sub });
  if (!enrollment) {
    return res.status(404).json({ error: 'Enrollment not found' });
  }
  if (enrollment.status === 'cancelled') {
    return res.status(400).json({ error: 'Enrollment is already cancelled' });
  }

  enrollment.status = 'cancelled';
  await enrollment.save();

  const batch = await CoachingBatch.findById(enrollment.batchId).lean();
  
  await createNotification(
    req.auth.sub,
    'Enrollment Cancelled',
    `Your enrollment for the batch: ${batch?.title || 'Program'} has been cancelled.`,
    'info',
    { batchId: enrollment.batchId.toString() }
  );

  // The batch may have been deleted since — don't crash after the cancel already saved.
  const arena = batch ? await Arena.findById(batch.arenaId) : null;
  const b_price = Number(batch?.price || 0);
  const b_regFee = Number(batch?.registrationFee ?? 0);
  const b_tax = Number(batch?.taxPercent ?? vatPercent());
  const base = b_price + b_regFee;
  const total = enrollmentTotal(batch);

  return res.json({
    enrollment: BatchEnrollment.toPublic(enrollment, {
      batchTitle: batch?.title || 'Coaching Program',
      arenaId: batch ? String(batch.arenaId) : '',
      arenaName: arena?.name || 'Arena',
      arenaImage: arena?.images?.[0] || '',
      location: arena?.location?.address || arena?.name || 'Arena',
      price: total,
      basePrice: base,
      taxPercent: b_tax,
      date: enrollment.createdAt,
      timing: batch?.scheduleTime || 'See schedule',
      days: batch?.schedule || 'Coaching',
      coachName: batch?.title || 'Certified Coach'
    }),
  });
}

async function getMyEnrollmentById(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid enrollment id' });
  }

  const userId = req.auth.sub;
  const enrollment = await BatchEnrollment.findOne({ _id: id, userId }).lean();
  if (!enrollment) {
    return res.status(404).json({ error: 'Enrollment not found' });
  }

  const b = await CoachingBatch.findById(enrollment.batchId).lean();
  let arena = null;
  if (b && b.arenaId) {
    arena = await Arena.findById(b.arenaId).lean();
  }

  const b_price = Number(b?.price || 0);
  const b_regFee = Number(b?.registrationFee ?? 0);
  const b_tax = Number(b?.taxPercent ?? vatPercent());
  const base = b_price + b_regFee;
  const total = enrollmentTotal(b);

  // Fetch Attendance
  const sessions = await CoachingAttendance.find({ batchId: enrollment.batchId }).sort({ sessionDate: -1 }).lean();
  const enrollYmd = new Date(enrollment.createdAt).toISOString().slice(0, 10);
  const attendance = sessions
    .filter(s => s.sessionDate >= enrollYmd)
    .map(s => {
      const record = (s.records || []).find(r => String(r.userId) === String(userId));
      return {
        date: s.sessionDate,
        status: record?.status || 'absent'
      };
    });

  // Fetch Performance Matrix
  const progress = await CoachStudentProgress.findOne({ batchId: enrollment.batchId, studentUserId: userId }).lean();

  return res.json({
    enrollment: BatchEnrollment.toPublic(enrollment, {
      batchTitle: b?.title || 'Coaching Program',
      arenaId: b ? String(b.arenaId) : '',
      arenaName: arena?.name || b?.arenaName || 'Arena',
      arenaImage: arena?.images?.[0] || '',
      location: arena?.location?.address || arena?.name || b?.arenaName || 'Arena',
      price: total,
      basePrice: base,
      taxPercent: b_tax,
      date: enrollment.createdAt,
      timing: b?.scheduleTime || 'See schedule',
      days: b?.schedule || 'Coaching',
      coachName: b?.title || 'Certified Coach',
      attendance,
      metrics: progress?.metrics || [],
      remarks: progress?.remarks || '',
      batchEndDate: b?.endDate || null,
      fee: b && ['confirmed', 'pending'].includes(enrollment.status) ? require('../services/coachingFees').feeStatus(enrollment, b) : null,
    }),
  });
}

module.exports = { createMyEnrollment, listMyEnrollments, cancelMyEnrollment, getMyEnrollmentById, payMyCoachingMonth };
