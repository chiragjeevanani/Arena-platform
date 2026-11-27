import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Clock, CheckCircle, MapPin, ChevronRight, Download, Map, XCircle, Trophy, Activity, UserCheck, Star, Eye, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ShuttleButton from '../components/ShuttleButton';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useEffect, useState } from 'react';
import { isApiConfigured } from '../../../services/config';
import { getAuthToken } from '../../../services/apiClient';
import { listMyBookings, getBookingCancelQuote, cancelMyBooking } from '../../../services/bookingsApi';
import { shouldCancelBookingViaApi } from '../../../utils/bookingCancelPolicy';
import { listMyEventRegistrations, listMyEnrollments, getMyEnrollmentById } from '../../../services/meApi';
import { mapMeBookingToDashboardCard, mapMeEnrollmentToDashboardCard } from '../../../utils/meBookingAdapter';
import { mapEventRegistrationToDashboardCard } from '../../../utils/eventRegistrationAdapter';
import { storage } from '../../../utils/storage';
import ArenaProfile from '../../../assets/ArenaProfile.jpeg';
import ReceiptPreview from '../components/ReceiptPreview';
import CoachingFeeCard from '../components/CoachingFeeCard';
import { apiJson } from '../../../services/apiClient';

const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Customer picks another free time for a booking that clashes with an event (same arena, any court, 30 days). */
function ReschedulePicker({ bookingId, arenaId, courtId, onDone, onClose }) {
  const [{ today, maxDay }] = useState(() => { const d = new Date(); const m = new Date(d); m.setDate(m.getDate() + 30); return { today: ymdLocal(d), maxDay: ymdLocal(m) }; });
  const [courts, setCourts] = useState([]);
  const [court, setCourt] = useState(courtId);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!arenaId) return;
    apiJson(`/api/public/arenas/${encodeURIComponent(arenaId)}`, { method: 'GET', skipAuth: true })
      .then((r) => setCourts((r.arena?.courts || []).map((c) => ({ id: String(c.id || c._id), name: c.name })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))))
      .catch(() => setCourts([]));
  }, [arenaId]);
  useEffect(() => {
    let live = true; setPick(''); setSlots([]);
    if (!court || !date) return undefined;
    apiJson(`/api/public/courts/${encodeURIComponent(court)}/availability?date=${encodeURIComponent(date)}`, { method: 'GET', skipAuth: true })
      .then((r) => live && setSlots((r.slots || []).filter((s) => s.available)))
      .catch(() => live && setSlots([]));
    return () => { live = false; };
  }, [court, date]);
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const r = await apiJson(`/api/me/bookings/${encodeURIComponent(bookingId)}/clash-reschedule`, { method: 'POST', body: { courtId: court, date, timeSlot: pick } });
      onDone(r.to);
    } catch (e) { setErr(e.message || 'Could not reschedule'); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2" data-testid="reschedule-picker">
      <div className="flex items-center justify-between"><p className="text-[11px] font-black uppercase tracking-widest text-slate-700">Choose a new time</p><button type="button" onClick={onClose} className="text-slate-400"><X size={16} /></button></div>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" aria-label="Reschedule date" min={today} max={maxDay} value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-xs font-bold" />
        <select aria-label="Reschedule court" value={court} onChange={(e) => setCourt(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2 text-xs font-bold">{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
        {slots.length === 0 ? <span className="text-[11px] text-slate-400">No free times on that day — try another date or court.</span> : slots.map((s) => (
          <button key={s.timeSlot} type="button" onClick={() => setPick(s.timeSlot)} className={`h-9 px-2.5 rounded-lg text-[11px] font-black border ${pick === s.timeSlot ? 'bg-[#CE2029] text-white border-transparent' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>{s.timeSlot}</button>
        ))}
      </div>
      <p className="text-[10px] text-slate-400">No extra charge — the price you paid stays the same.</p>
      {err && <p className="text-[11px] font-bold text-red-600">{err}</p>}
      <button type="button" disabled={!pick || busy} onClick={save} className="w-full h-10 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest disabled:opacity-40">{busy ? 'Saving…' : pick ? `Move to ${date} ${pick}` : 'Pick a free time'}</button>
    </div>
  );
}

/** The slot is now used by an event / whole-arena booking: reschedule, or cancel for a full refund. */
function ClashNotice({ bookingId, affectedBy, arenaId, courtId, onDone, onRescheduled }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [picking, setPicking] = useState(false);
  const refund = async () => {
    if (!window.confirm('Cancel this booking and get a full refund to your Arena Wallet?')) return;
    setBusy(true); setErr('');
    try { const r = await apiJson(`/api/me/bookings/${encodeURIComponent(bookingId)}/clash-refund`, { method: 'POST' }); onDone(r.refunded || 0); } catch (e) { setErr(e.message || 'Could not cancel'); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2" data-testid="clash-notice">
      <p className="text-[11px] font-bold text-amber-900">This time is now used by {affectedBy.label?.replace(/^Event: /, 'the event ').replace(/^Whole arena: /, 'a private booking of the whole arena — ') || 'an event'}. Choose another time yourself, cancel for a full refund — or wait and the arena will move it for you.</p>
      {picking ? (
        <ReschedulePicker bookingId={bookingId} arenaId={arenaId} courtId={courtId} onDone={onRescheduled} onClose={() => setPicking(false)} />
      ) : (
        <button type="button" disabled={busy} onClick={() => setPicking(true)} className="w-full h-10 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest disabled:opacity-50">Reschedule</button>
      )}
      <button type="button" disabled={busy} onClick={refund} className="w-full h-10 rounded-xl bg-[#CE2029] text-white text-[11px] font-black uppercase tracking-widest disabled:opacity-50">{busy ? 'Cancelling…' : 'Cancel & get full refund'}</button>
      {err && <p className="text-[11px] font-bold text-red-600">{err}</p>}
    </div>
  );
}
import { buildReceiptFromBookingCard, downloadBookingReceiptPdf } from '../../../utils/bookingReceiptPdf';

const BookingDetails = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { id } = useParams();
  const { user } = useAuth();
  
  const [booking, setBooking] = useState(state?.booking || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Cancel a court booking: show the server's refund quote (24h policy), then cancel.
  const handleCancelBooking = async () => {
    if (!booking || cancelling) return;
    if (!shouldCancelBookingViaApi(booking, isApiConfigured(), Boolean(getAuthToken()))) {
      navigate('/bookings');
      return;
    }
    setCancelling(true);
    try {
      const q = await getBookingCancelQuote(booking.id);
      if (!q.cancellable) {
        alert('This booking can no longer be cancelled.');
        return;
      }
      const refundText = !q.paid
        ? (q.refundAmount > 0 ? `OMR ${Number(q.refundAmount).toFixed(3)} taken from your wallet will be returned.` : 'No payment has been taken.')
        : q.eligible
          ? `You will get OMR ${Number(q.refundAmount).toFixed(3)} back as Arena Wallet credit.`
          : `This booking starts in less than ${q.policyHours} hours, so the booking fee is not refundable.`;
      if (!window.confirm(`Cancel this booking?\n\n${refundText}`)) return;
      const res = await cancelMyBooking(booking.id);
      setBooking((b) => ({ ...b, status: 'Cancelled', rawStatus: 'cancelled' }));
      alert(res?.refund?.amount > 0
        ? `Booking cancelled. OMR ${Number(res.refund.amount).toFixed(3)} has been credited to your Arena Wallet.`
        : 'Booking cancelled.');
    } catch (e) {
      alert(e.message || 'Could not cancel booking');
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    // Prevent continuous requests if we already have the booking from navigation state
    if (booking && String(booking?.id) === String(id)) {
      return;
    }

    const fetchBookingDetails = async () => {
      try {
        setLoading(true);
        setError(null);

        if (!isApiConfigured() || !getAuthToken()) {
          // Fallback to local storage for demo/offline
          const savedBookings = JSON.parse(storage.getItem('userBookings') || '[]');
          const local = savedBookings.find(b => String(b.id) === String(id));
          if (local) {
            setBooking(local);
          } else {
            setError('Booking not found.');
          }
          setLoading(false);
          return;
        }

        // 1. Try fetching specific enrollment first
        try {
          const res = await getMyEnrollmentById(id);
          if (res.enrollment) {
            setBooking(mapMeEnrollmentToDashboardCard(res.enrollment));
            setLoading(false);
            return;
          }
        } catch {
          // Continue to other lists
        }

        // 2. Fetch all lists in parallel
        const [bData, evData, enData] = await Promise.all([
          listMyBookings().catch(() => ({ bookings: [] })),
          listMyEventRegistrations().catch(() => ({ registrations: [] })),
          listMyEnrollments().catch(() => ({ enrollments: [] }))
        ]);

        const bRaw = (bData.bookings || []).find((b) => String(b.id) === String(id));
        const enRaw = (enData.enrollments || []).find((e) => String(e.id) === String(id));
        const evRaw = (evData.registrations || []).find((ev) => String(ev.id) === String(id));

        if (bRaw) {
          setBooking(mapMeBookingToDashboardCard(bRaw));
        } else if (enRaw) {
          setBooking(mapMeEnrollmentToDashboardCard(enRaw));
        } else if (evRaw) {
          setBooking(mapEventRegistrationToDashboardCard(evRaw));
        } else {
          // 3. Last fallback: check storage
          const savedBookings = JSON.parse(storage.getItem('userBookings') || '[]');
          const found = savedBookings.find((b) => String(b.id) === String(id));
          if (found) {
            setBooking(found);
          } else {
            setError('Booking not found or you are not authorized to view it.');
          }
        }
      } catch (err) {
        console.error('Fetch Details Error:', err);
        setError('Failed to load booking details.');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchBookingDetails();
    }
  }, [id]);
  
  useEffect(() => {
    if (booking?.arenaName) {
      document.title = `Booking at ${booking.arenaName} | AMM Sports`;
    }
  }, [booking]);

  const handleDownload = async () => {
    if (!booking) return;
    setIsDownloading(true);
    try {
      await downloadBookingReceiptPdf(buildReceiptFromBookingCard(booking, user));
    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert(`PDF generation failed: ${err.message}`);
    } finally {
      setIsDownloading(false);
    }
  };

  if (loading) return (
    <div className={`p-20 text-center ${'text-slate-400'}`}>
      <div className="animate-spin w-8 h-8 border-4 border-[#CE2029] border-t-transparent rounded-full mx-auto mb-4" />
      Syncing details...
    </div>
  );

  if (error || !booking) return (
    <div className={`p-10 text-center ${'text-[#CE2029]/60'}`}>
      <div className="mb-4">{error || 'No booking details found.'}</div>
      <ShuttleButton onClick={() => navigate(-1)} variant="outline" size="sm">Go Back</ShuttleButton>
    </div>
  );

  // Same figures as the downloadable receipt so the card and PDF never disagree.
  const receipt = buildReceiptFromBookingCard(booking, user);
  const priceParsed = receipt.total;
  const baseRate = receipt.vatInclusive ? receipt.netAmount : receipt.subtotal;
  const taxAmount = receipt.taxAmount;
  const taxLabel = receipt.vatInclusive ? `VAT ${receipt.taxPercent}% (included)` : `VAT ${receipt.taxPercent || 0}%`;

  return (
    <div className={`min-h-screen pb-20 relative overflow-hidden ${'bg-[#F8FAFC]'}`}>
      {/* Background Decorative Elements */}
      {!isDark && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] right-[-5%] w-[400px] h-[400px] bg-[#CE2029]/[0.03] rounded-full blur-[100px]" />
          <div className="absolute bottom-[20%] left-[-10%] w-[300px] h-[300px] bg-blue-500/[0.03] rounded-full blur-[80px]" />
        </div>
      )}

      {/* Header - Mobile */}
      <div className={`lg:hidden px-4 pt-4 pb-3 sticky top-0 z-50 backdrop-blur-xl border-b transition-all ${'bg-[#CE2029] border-blue-900/10 rounded-b-[20px] shadow-[0_4px_15px_rgba(10,31,68,0.1)]'}`}>
        <div className="flex items-center gap-3">
           <button
             onClick={() => navigate(-1)}
             className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/20 bg-white/10 text-white shadow-sm active:scale-95 transition-all"
           >
             <ArrowLeft size={16} />
           </button>
           <h1 className="text-sm font-bold text-white font-display text-center flex-1 pr-8">Booking Details</h1>
        </div>
      </div>

      {/* Modern Compact Header (Desktop) */}
      <div className={`hidden lg:block sticky top-0 z-[100] backdrop-blur-2xl border-b transition-all duration-300 ${'bg-white/80 border-slate-100/80 shadow-[0_2px_10px_rgba(0,0,0,0.02)]'}`}>
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
           <button
             onClick={() => navigate(-1)}
             className="group flex items-center gap-2 text-slate-400 hover:text-[#CE2029] transition-all duration-300"
           >
             <div className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-100 bg-white shadow-sm group-hover:shadow group-hover:border-[#CE2029]/20 group-hover:translate-x-[-2px] transition-all">
               <ArrowLeft size={16} />
             </div>
             <span className="text-[10px] font-black uppercase tracking-[0.15em]">Go Back</span>
           </button>
           
           <div className="flex flex-col items-center">
             <h1 className="text-xs font-black text-slate-900 uppercase tracking-[0.3em] font-display">Booking Detail</h1>
             <div className="h-0.5 w-6 bg-[#CE2029] rounded-full mt-0.5" />
           </div>

           <div className="w-20" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          
          {/* LEFT COLUMN: Arena details & Status */}
          <div className="lg:col-span-7 space-y-6">
            <motion.div 
               initial={{ opacity: 0, y: 15 }}
               animate={{ opacity: 1, y: 0 }}
               className="bg-white rounded-[24px] overflow-hidden border border-slate-100 shadow-sm"
            >
               <div className="aspect-[21/7] relative">
                  <img 
                    src={booking.arenaImage || ArenaProfile} 
                    alt={booking.arenaName} 
                    className="w-full h-full object-cover" 
                    onError={(e) => { 
                      e.currentTarget.onerror = null; 
                      e.currentTarget.src = ArenaProfile; 
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-4 lg:p-6">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                        booking.status === 'Upcoming' ? 'bg-emerald-500 text-white' : 'bg-slate-500 text-white'
                      }`}>
                         {booking.status}
                      </div>
                      <span className="text-white/80 text-[10px] font-bold uppercase tracking-wider">#{booking.id || "BKG-1029"}</span>
                    </div>
                    <h2 className="text-2xl lg:text-3xl font-black text-white font-display leading-tight">{booking.arenaName}</h2>
                  </div>
               </div>

               <div className="p-4 lg:p-6 space-y-6">
                  {booking.location ? (
                  <div className="flex items-center gap-2 text-slate-600">
                     <MapPin size={16} className="text-[#CE2029]" />
                     <span className="text-xs font-bold tracking-wide">{booking.location}</span>
                  </div>
                  ) : null}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                     {(booking.inclusions && booking.inclusions.length > 0 ? booking.inclusions : ['Sanitized', 'Equipment', 'Parking']).map((t, i) => (
                        <div key={i} className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50 border border-slate-100 gap-1.5">
                           <CheckCircle size={14} className="text-emerald-500" />
                           <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-center">{t}</span>
                        </div>
                     ))}
                     <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50 border border-slate-100 gap-1.5 cursor-pointer hover:bg-slate-100 transition-colors">
                        <Map size={14} className="text-blue-500" />
                        <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest text-center">Directions</span>
                     </div>
                  </div>

                  {booking.status === 'Upcoming' && (
                     <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex items-start gap-3">
                       <Clock size={16} className="text-amber-500 shrink-0 mt-0.5" />
                       <div>
                         <h4 className="text-xs font-black text-amber-900 mb-1">Please Arrive Early</h4>
                         <p className="text-[11px] font-semibold text-amber-700/80 leading-relaxed">
                            Kindly arrive 15 minutes before your slot time to ensure a smooth check-in process. Don't forget to carry your sports shoes.
                         </p>
                       </div>
                     </div>
                  )}
               </div>
            </motion.div>
          </div>

          {/* COACHING SPECIFIC DETAILS */}
          {booking.type === 'COACHING' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-7 space-y-6"
            >
              {/* Timing & Schedule */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm flex items-center gap-4 group">
                    <div className="w-12 h-12 rounded-2xl bg-[#CE2029]/5 flex items-center justify-center text-[#CE2029] group-hover:bg-[#CE2029] group-hover:text-white transition-all">
                       <Calendar size={20} />
                    </div>
                    <div>
                       <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Program Days</p>
                       <p className="text-sm font-black text-slate-900 uppercase tracking-tight">{booking.days || 'Training Days'}</p>
                    </div>
                 </div>
                 <div className="bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm flex items-center gap-4 group">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/5 flex items-center justify-center text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-all">
                       <Clock size={20} />
                    </div>
                    <div>
                       <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Batch Timing</p>
                       <p className="text-sm font-black text-slate-900 uppercase tracking-tight">{booking.timing || 'See Schedule'}</p>
                    </div>
                 </div>
              </div>

              {/* Monthly fee: paid until, due / overdue, pay next month from the wallet */}
              {booking.kind === 'enrollment' && booking.fee && booking.rawStatus === 'confirmed' && (
                <CoachingFeeCard enrollmentId={booking.id} fee={booking.fee} onPaid={(fee) => setBooking((b) => ({ ...b, fee }))} />
              )}

              {/* Attendance Summary */}
              <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
                 <div className="p-6 border-b border-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                          <UserCheck size={18} />
                       </div>
                       <div>
                          <h3 className="text-xs font-black uppercase tracking-widest text-slate-900">Attendance Report</h3>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Recent Sessions</p>
                       </div>
                    </div>
                    <div className="flex items-baseline gap-1">
                       <span className="text-lg font-black text-emerald-600">
                          {booking.attendance?.filter(a => a.status === 'present').length || 0}
                       </span>
                       <span className="text-[9px] font-black text-slate-300 uppercase">/ {booking.attendance?.length || 0}</span>
                    </div>
                 </div>
                 <div className="p-2 lg:p-4">
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                       {booking.attendance?.length > 0 ? (
                         booking.attendance.slice(0, 15).map((session, idx) => (
                           <div key={idx} className="flex flex-col items-center gap-2 min-w-[50px]">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-black border transition-all ${
                                session.status === 'present' 
                                  ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                  : 'bg-red-50 text-red-600 border-red-100'
                              }`}>
                                 {session.status === 'present' ? 'P' : 'A'}
                              </div>
                              <span className="text-[7px] font-black text-slate-400 uppercase">{new Date(session.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                           </div>
                         ))
                       ) : (
                         <p className="text-[10px] font-bold text-slate-400 py-4 px-2 italic">No attendance records found yet.</p>
                       )}
                    </div>
                 </div>
              </div>

              {/* Performance Insights */}
              <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
                 <div className="p-6 border-b border-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600">
                          <Trophy size={18} />
                       </div>
                       <div>
                          <h3 className="text-xs font-black uppercase tracking-widest text-slate-900">Skill Matrix</h3>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Coach Insights</p>
                       </div>
                    </div>
                 </div>
                 <div className="p-6 space-y-4">
                    {booking.metrics?.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                         {booking.metrics.map((m, idx) => (
                            <div key={idx} className="space-y-1.5">
                               <div className="flex justify-between items-center px-1">
                                  <span className="text-[9px] font-black uppercase tracking-tight text-slate-500">{m.name}</span>
                                  <span className="text-[10px] font-black text-[#CE2029]">{m.score.toFixed(1)}</span>
                               </div>
                               <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <motion.div 
                                     initial={{ width: 0 }}
                                     animate={{ width: `${(m.score / 10) * 100}%` }}
                                     transition={{ duration: 1, delay: 0.2 + (idx * 0.05) }}
                                     className="h-full bg-gradient-to-r from-[#CE2029] to-[#ff4d4d]"
                                  />
                               </div>
                            </div>
                         ))}
                      </div>
                    ) : (
                      <div className="text-center py-10 space-y-3">
                         <Activity size={32} className="mx-auto text-slate-200" />
                         <p className="text-[10px] font-bold text-slate-400 italic">Matrix will be updated after your first assessment.</p>
                      </div>
                    )}

                    {booking.remarks && (
                      <div className="mt-6 p-4 bg-slate-50 rounded-2xl border border-slate-100 relative group transition-all">
                         <Star size={16} className="absolute -top-2 -left-2 text-amber-400 drop-shadow-sm group-hover:scale-110 transition-transform" />
                         <p className="text-[9px] font-black uppercase tracking-widest text-[#CE2029] mb-1.5">Coach's Feed</p>
                         <p className="text-[11px] font-bold text-slate-600 leading-relaxed italic">"{booking.remarks}"</p>
                      </div>
                    )}
                 </div>
              </div>
            </motion.div>
          )}

          {/* RIGHT COLUMN: Receipt Block */}
          <div className="lg:col-span-5 relative">
            <motion.div
               id="invoice-content"
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               transition={{ delay: 0.1 }}
               className="bg-white rounded-[24px] overflow-hidden border border-slate-100 shadow-[0_10px_40px_rgba(0,0,0,0.04)] lg:sticky lg:top-24"
            >
               <div className="bg-slate-900 p-5 lg:p-6 text-white flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-black font-display tracking-wide mb-0.5">Booking Info</h3>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Digital Ticket</p>
                  </div>
               </div>
               
               <div className="p-5 lg:p-6 space-y-6">
                  {booking.affectedBy && ['confirmed', 'rescheduled'].includes(booking.bookingStatus) && (
                    <ClashNotice
                      bookingId={booking.id} affectedBy={booking.affectedBy} arenaId={booking.arenaId} courtId={booking.courtId}
                      onDone={(amount) => setBooking((b) => ({ ...b, affectedBy: null, bookingStatus: 'cancelled', status: 'Cancelled', clashRefund: amount }))}
                      onRescheduled={(to) => setBooking((b) => ({ ...b, affectedBy: null, rescheduledFrom: { date: b.date, timeSlot: b.slot }, date: to.date, slot: to.timeSlot, courtName: to.courtName, courtId: to.courtId, rescheduledNow: true }))}
                    />
                  )}
                  {booking.clashRefund !== undefined && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-[11px] font-bold text-emerald-800">Cancelled.{booking.clashRefund ? ` OMR ${Number(booking.clashRefund).toFixed(3)} has been credited to your Arena Wallet.` : ''}</div>
                  )}
                  {booking.rescheduledFrom?.date && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] font-bold text-amber-900">
                      {booking.rescheduledNow ? 'Rescheduled' : 'Moved'} from {booking.rescheduledFrom.date} · {booking.rescheduledFrom.timeSlot} (that time is used by an event or a private booking). Your new time is below.
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Date</p>
                        <div className="flex items-center gap-1.5 text-slate-900">
                           <Calendar size={12} className="text-[#CE2029]" />
                           <span className="text-xs font-black">{booking.date}</span>
                        </div>
                     </div>
                     <div className="space-y-1 text-right">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Court</p>
                        <div className="flex items-center gap-1.5 justify-end text-slate-900">
                           <span className="text-xs font-black">{booking.courtName}</span>
                           <div className="w-1.5 h-1.5 rounded-full bg-[#CE2029]" />
                        </div>
                     </div>
                     <div className="space-y-1">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Time</p>
                        <div className="flex items-center gap-1.5 text-slate-900">
                           <Clock size={12} className="text-blue-500" />
                           <span className="text-xs font-black">{booking.slot}</span>
                        </div>
                     </div>
                     <div className="space-y-1 text-right">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Type</p>
                        <span className="text-xs font-black text-emerald-600 uppercase tracking-wider">{booking.type || 'Standard'}</span>
                     </div>
                  </div>

                  <div className="relative h-px flex items-center">
                     <div className="absolute left-0 -translate-x-8 w-4 h-4 rounded-full bg-[#F8FAFC] border border-slate-100 shadow-inner" />
                     <div className="w-full border-t-2 border-dashed border-slate-100" />
                     <div className="absolute right-0 translate-x-8 w-4 h-4 rounded-full bg-[#F8FAFC] border border-slate-100 shadow-inner" />
                  </div>

                  <div className="space-y-3">
                     <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <span>{receipt.vatInclusive ? 'Amount excl. VAT' : 'Base Rate'}</span>
                        <span className="text-slate-900 font-black">OMR {baseRate.toFixed(3)}</span>
                     </div>
                     <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <span>{taxLabel}</span>
                        <span className="text-slate-900 font-black">OMR {taxAmount.toFixed(3)}</span>
                     </div>
                     
                     <div className="pt-3 mt-3 border-t border-slate-100 flex justify-between items-end">
                        <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#CE2029]">Total Paid</p>
                        <span className="text-2xl font-black font-display text-slate-900">OMR {priceParsed.toFixed(3)}</span>
                     </div>
                  </div>

                  <div id="invoice-actions" className="pt-3 space-y-2.5 flex flex-col items-center w-full">
                     <ShuttleButton
                        variant="primary"
                        fullWidth
                        onClick={() => setShowPreview(true)}
                        className="py-3 text-[10px] font-black uppercase tracking-widest bg-[#CE2029] hover:bg-[#CE2029]/90 text-white"
                        icon={<Eye size={14} />}
                     >
                        Preview Invoice
                     </ShuttleButton>
                     <ShuttleButton
                        variant="outline"
                        fullWidth
                        onClick={() => handleDownload()}
                        disabled={isDownloading}
                        className="py-3 text-[10px]"
                        icon={isDownloading ? <div className="animate-spin w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full" /> : <Download size={14} />}
                     >
                        {isDownloading ? 'Generating PDF...' : 'Download Invoice'}
                     </ShuttleButton>
                     {booking.status === 'Upcoming' && (
                        <button type="button" onClick={handleCancelBooking} disabled={cancelling} className="flex justify-center items-center gap-1.5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50">
                           <XCircle size={14} /> {cancelling ? 'Cancelling…' : 'Cancel Booking'}
                        </button>
                     )}
                  </div>
               </div>
            </motion.div>
          </div>

         </div>
      </div>

      {/* Invoice Preview Modal */}
      <AnimatePresence>
         {showPreview && (
            <div className="fixed inset-0 z-[999] flex items-center justify-center p-2 sm:p-4">
               {/* Backdrop */}
               <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowPreview(false)}
                  className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
               />

               {/* Modal Card */}
               <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="relative bg-white w-full max-w-3xl rounded-[24px] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[85vh] sm:max-h-[90vh]"
               >
                  {/* Modal Header */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
                     <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-[#CE2029]/10 flex items-center justify-center text-[#CE2029]">
                           <Eye size={16} />
                        </div>
                        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-800">Invoice Preview</h3>
                     </div>
                     <button
                        onClick={() => setShowPreview(false)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
                     >
                        <X size={18} />
                     </button>
                  </div>

                  {/* Scrollable Preview Area */}
                  <div className="p-4 sm:p-6 overflow-auto flex-1 bg-slate-100 flex justify-start md:justify-center">
                     <ReceiptPreview receipt={receipt} />
                  </div>

                  {/* Modal Footer Controls */}
                  <div className="flex items-center justify-end gap-2 px-4 py-3 sm:px-6 sm:py-4 border-t border-slate-100 bg-slate-50 w-full">
                     <button
                        onClick={() => setShowPreview(false)}
                        className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-all uppercase tracking-wider text-center"
                     >
                        Close
                     </button>
                     <ShuttleButton
                        variant="primary"
                        onClick={() => handleDownload()}
                        disabled={isDownloading}
                        className="flex-1 sm:flex-none !px-6 !py-2.5 text-xs bg-[#CE2029] hover:bg-[#CE2029]/90 text-white font-black uppercase tracking-wider shadow-md justify-center"
                        icon={isDownloading ? <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" /> : <Download size={14} />}
                     >
                        {isDownloading ? 'Downloading...' : 'Download PDF'}
                     </ShuttleButton>
                  </div>
               </motion.div>
            </div>
         )}
      </AnimatePresence>
    </div>
  );
};

export default BookingDetails;
