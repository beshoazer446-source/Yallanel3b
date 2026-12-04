import { supabase } from "../lib/supabaseClient";

// اليوزر بيلغي حجزه. السيرفر بيتحقق من الوقت المسموح (cancellation_hours)،
// وبيرجّع العربون لمحفظة اليوزر تلقائيًا لو الحجز كان مدفوع.
// الأخطاء المتوقعة: account suspended / booking not found / booking cannot be cancelled / too late to cancel
export async function cancelMyBooking(bookingId) {
  const { error } = await supabase.rpc("cancel_booking", {
    p_booking_id: bookingId,
  });
  if (error) throw error;
}
