const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    arenaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Arena',
      required: true,
    },
    courtId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Court',
      required: true,
      index: true,
    },
    date: { type: String, required: true, trim: true },
    timeSlot: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed', 'rescheduled'],
      default: 'confirmed',
    },
    amount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'cancelled', 'expired', 'failed', 'refunded'],
      default: 'pending',
    },
    paymentMethod: { type: String, default: 'online', trim: true },
    type: { type: String, default: 'court' },
    walletUsed: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },

    // Checkout grouping + coupon (one coupon use per checkout, split across its bookings)
    checkoutId: { type: String, default: null, index: true },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponCode: { type: String, default: '', trim: true },
    couponDiscount: { type: Number, default: 0 },

    // Cancellation / refund record
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: String, enum: ['customer', 'staff', 'system', null], default: null },
    refundedAmount: { type: Number, default: 0 },
    refundMethod: { type: String, enum: ['wallet', 'bank', 'none', null], default: null },
    refundReference: { type: String, default: '', trim: true },
    refundedAt: { type: Date, default: null },

    // Set when the arena moved this booking (e.g. the whole arena was booked that day)
    rescheduledFrom: {
      type: { courtId: String, date: String, timeSlot: String },
      default: null,
    },
    rescheduledAt: { type: Date, default: null },
    rescheduleReason: { type: String, default: '', trim: true },
    // Set while the slot clashes with a whole-arena booking / event and no decision is made yet.
    affectedBy: {
      type: { holdId: mongoose.Schema.Types.ObjectId, kind: String, label: String, at: Date },
      default: null,
    },

    // Audit Pricing Snapshot Fields
    normalPrice: { type: Number, default: 0 },
    basePrice: { type: Number, default: 0 },
    peakPrice: { type: Number, default: 0 },
    peakSurcharge: { type: Number, default: 0 },
    finalPrice: { type: Number, default: 0 },
    pricingType: { type: String, enum: ['normal', 'peak', 'weekend', 'holiday', 'custom'], default: 'normal' },
    pricingRuleId: { type: String, default: '' },
    pricingRuleName: { type: String, default: 'Standard Base' },
    priceCalculatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Only a CONFIRMED (paid) booking reserves a slot. 'pending' (payment not yet
// completed) is deliberately excluded so an in-progress checkout never blocks
// other users from booking the same slot; see paymentFinalizationService's
// markBookingPaidOnce for the race-guard this relies on at confirm time.
bookingSchema.index(
  { courtId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['confirmed', 'rescheduled'] },
    },
  }
);

function toPublicBooking(doc, extras = {}) {
  if (!doc) return null;
  const o = doc.toObject ? doc.toObject() : doc;
  const normalVal = o.normalPrice ?? o.basePrice ?? o.amount ?? 0;
  return {
    id: o._id.toString(),
    userId: o.userId?._id ? o.userId._id.toString() : String(o.userId),
    arenaId: String(o.arenaId),
    courtId: String(o.courtId),
    date: o.date,
    timeSlot: o.timeSlot,
    status: o.status,
    amount: o.amount,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    type: o.type,
    walletUsed: o.walletUsed || 0,
    paidAmount: o.paidAmount || 0,
    cancelledAt: o.cancelledAt || null,
    cancelledBy: o.cancelledBy || null,
    refundedAmount: o.refundedAmount || 0,
    refundMethod: o.refundMethod || null,
    refundReference: o.refundReference || '',
    refundedAt: o.refundedAt || null,
    rescheduledFrom: o.rescheduledFrom?.date ? o.rescheduledFrom : null,
    affectedBy: o.affectedBy?.holdId ? { holdId: String(o.affectedBy.holdId), kind: o.affectedBy.kind, label: o.affectedBy.label } : null,
    rescheduledAt: o.rescheduledAt || null,
    checkoutId: o.checkoutId || null,
    couponCode: o.couponCode || '',
    couponDiscount: o.couponDiscount || 0,
    normalPrice: normalVal,
    basePrice: normalVal,
    peakPrice: o.peakPrice ?? (o.pricingType === 'peak' ? o.amount : 0),
    peakSurcharge: o.peakSurcharge ?? 0,
    finalPrice: o.finalPrice ?? o.amount ?? 0,
    pricingType: o.pricingType || 'normal',
    pricingRuleId: o.pricingRuleId || '',
    pricingRuleName: o.pricingRuleName || 'Standard Base',
    priceCalculatedAt: o.priceCalculatedAt || o.createdAt,
    createdAt: o.createdAt,
    ...extras,
  };
}

bookingSchema.statics.toPublic = toPublicBooking;

module.exports = mongoose.model('Booking', bookingSchema);
