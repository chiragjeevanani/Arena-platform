import { isSlotTimePassed } from './slotTime';
import { VAT_PERCENT } from './tax';

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1626224583764-f87db24d4d83?w=800&q=80';

function statusLabel(b) {
  const s = String(b.status || '').toLowerCase();
  if (s === 'cancelled') return 'Cancelled';
  if (s === 'completed') return 'Completed';
  // Unpaid checkout (payment never finished): not a real booking yet — keep it out of
  // Upcoming. It is confirmed once the gateway reports success, or expires after ~15 min.
  if (s === 'pending' && String(b.paymentStatus || '').toLowerCase() !== 'paid') return 'Payment Pending';
  // 'confirmed' (paid) and 'pending' (payment still finalizing) both read as
  // Upcoming until their actual slot time has passed — using the slot's own
  // start time (not a fixed noon cutoff) so a same-day booking moves into
  // history as soon as it has actually happened, not just after midday.
  // A 'pending' booking is included here too so it isn't stuck as "Upcoming"
  // forever if payment finalization never completes; once its time passes it
  // correctly surfaces in history instead of vanishing from both tabs.
  if ((s === 'confirmed' || s === 'pending') && b.date) {
    if (isSlotTimePassed(b.date, b.timeSlot)) return 'Completed';
    return 'Upcoming';
  }
  return 'Upcoming';
}

/**
 * Map listMyBookings API item + optional arena/court names to dashboard card shape.
 */
export function mapMeBookingToDashboardCard(b, extras = {}) {
  const isCoaching = String(b.type || 'court').toLowerCase() === 'coaching';
  return {
    id: b.id,
    kind: 'booking',
    type: isCoaching ? 'Coaching' : 'Court',
    arenaName: b.arenaName || extras.arenaName || 'Arena',
    arenaImage: b.arenaImage || extras.arenaImage || PLACEHOLDER,
    location: b.location || extras.location || '',
    courtName: b.courtName || extras.courtName || '',
    coachName: extras.coachName,
    plan: extras.plan,
    date: b.date,
    slot: b.timeSlot,
    status: statusLabel(b),
    price: Number(b.amount) || 0,
    paymentMethod: b.paymentMethod,
    paymentStatus: b.paymentStatus,
    pricingType: b.pricingType,
    createdAt: b.createdAt,
    rescheduledFrom: b.rescheduledFrom || null,
    affectedBy: b.affectedBy || null,
    arenaId: b.arenaId || extras.arenaId || '',
    courtId: b.courtId || '',
    bookingStatus: b.status,
    // Only money actually taken gets a receipt (cancelled / expired / unpaid checkouts don't).
    receiptUrl: b.id && ['paid', 'refunded'].includes(String(b.paymentStatus || '').toLowerCase())
      ? `#receipt-${b.id}`
      : undefined,
    sortKey: b.date ? `${b.date}T12:00:00` : String(b.id || ''),
  };
}

export function mapMeEnrollmentToDashboardCard(e) {
  return {
    id: e.id,
    kind: 'enrollment',
    type: 'COACHING',
    arenaName: e.arenaName || 'Arena',
    arenaImage: e.arenaImage || PLACEHOLDER,
    location: e.location || '',
    coachName: e.coachName || 'Certified Coach',
    courtName: 'Batch enrollment',
    date: e.date ? new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A',
    slot: e.timing || 'See schedule in Coaching',
    status: e.status === 'confirmed' ? 'Upcoming' : e.status === 'cancelled' ? 'Cancelled' : 'Upcoming',
    price: Number(e.price) || 0,
    basePrice: Number(e.basePrice) || 0,
    taxPercent: e.taxPercent != null ? Number(e.taxPercent) || 0 : VAT_PERCENT,
    days: e.days || '',
    timing: e.timing || '',
    attendance: e.attendance || [],
    metrics: e.metrics || [],
    remarks: e.remarks || '',
    fee: e.fee || null,
    rawStatus: e.status,
    receiptUrl: `#receipt-${e.id}`,
    sortKey: e.createdAt || String(e.id),
  };
}
