import { VAT_PERCENT } from './tax';
import CourtImage from '../assets/court.jpeg';

// Batches without a coach photo show the arena's own court photo (not a stock model).
const PLACEHOLDER = CourtImage;

/**
 * Maps public API coaching batch to CoachCard props.
 */
export function mapPublicBatchToCoachCard(batch, arenaName = '') {
  const timing = batch.scheduleTime || 'See schedule';
  const days = batch.schedule || arenaName || 'Arena program';
  return {
    ...batch,
    id: String(batch.id || batch._id || ''),
    coachName: batch.title || 'Coaching program',
    timing,
    days,
    fees: Number(batch.price) || Number(batch.fees) || 0,
    level: batch.level || 'Open',
    image: batch.coachImage || PLACEHOLDER,
    capacity: batch.capacity,
    spotsRemaining: batch.spotsRemaining,
    enrolledCount:
      Number.isFinite(batch.capacity) && Number.isFinite(batch.spotsRemaining)
        ? Math.max(0, batch.capacity - batch.spotsRemaining)
        : undefined,
    // Number(undefined) is NaN (never nullish), so the old `?? default` never applied.
    registrationFee: batch.registrationFee != null ? Number(batch.registrationFee) || 0 : 0,
    taxPercent: batch.taxPercent != null ? Number(batch.taxPercent) || 0 : VAT_PERCENT,
    rating: batch.rating || 5.0,
    studentCount: `${batch.enrolledCount || 0} Students`,
    experienceYears: batch.experienceYears || '',
    benefits: Array.isArray(batch.benefits) && batch.benefits.length > 0 ? batch.benefits : [],
  };
}
