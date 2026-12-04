// رسائل الـ DB -> رسائل عربي مفهومة. بنطابق بجزء من النص (بالحروف الصغيرة).
// الترتيب مهم: أول تطابق هو اللي بيتعرض.
const ERROR_MESSAGES = [
  ["minimum withdrawal is 100", "الحد الأدنى للسحب هو 100 ج.م."],
  ["insufficient_balance", "رصيدك مش كفاية. اشحن محفظتك وحاول تاني."],
  ["insufficient balance", "رصيدك المتاح غير كافٍ لهذا المبلغ."],
  ["wallet not found", "لم يتم العثور على محفظتك. تواصل مع الدعم."],
  ["account suspended", "حسابك موقوف، تواصل مع الدعم."],
  ["withdrawals are for owners only", "السحب لأصحاب الملاعب فقط."],
  ["admin only", "هذه العملية متاحة للإدارة فقط."],
  ["request not pending", "هذا الطلب تمت معالجته بالفعل."],
  ["too late to cancel", "فات الوقت المسموح لإلغاء هذا الحجز."],
  ["booking cannot be cancelled", "لا يمكن إلغاء هذا الحجز."],
  ["booking not found", "لم يتم العثور على الحجز."],
  ["booking_not_available", "الحجز مش متاح أو انتهت مدته."],
  ["invalid payout method", "طريقة السحب غير صحيحة."],
  ["payout details required", "اكتب رقم الموبايل أو بيانات الحساب (من 5 إلى 100 حرف)."],
  ["failed to fetch", "تعذر الاتصال بالإنترنت. تأكد من الاتصال وحاول مرة أخرى."],
];

// كود Postgres لتعارض ميعاد الحجز (حد سبقك على نفس الميعاد)
const SLOT_CONFLICT_CODE = "23P01";

// لو الخطأ فيه userMessage (رسالة عربي جاية من Edge Function) بنعرضها زي ما هي
export function getWalletErrorMessage(
  error,
  fallback = "حصلت مشكلة، جرّب تاني.",
) {
  if (error?.userMessage) return error.userMessage;
  if (error?.code === SLOT_CONFLICT_CODE) return "حد سبقك وحجز الميعاد ده.";

  const message = String(error?.message ?? error ?? "").toLowerCase();
  const match = ERROR_MESSAGES.find(([key]) => message.includes(key));
  if (match) return match[1];

  // خطأ مش معروف: نسجّله في الـ console ونعرض رسالة عامة
  console.error("Unmapped wallet error:", error);
  return fallback;
}