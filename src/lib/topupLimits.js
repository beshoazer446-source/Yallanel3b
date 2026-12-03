// حدود شحن المحفظة (بالجنيه). لازم تطابق حدود الـ Edge Function wallet-topup.
// السيرفر هو اللي بيتحقق فعلًا، والأرقام دي للعرض ولرسالة الخطأ بس.
export const MIN_TOPUP_EGP = 20;
export const MAX_TOPUP_EGP = 5000;

// أزرار المبالغ السريعة في صفحة المحفظة
export const TOPUP_QUICK_AMOUNTS = [50, 100, 200, 500];
