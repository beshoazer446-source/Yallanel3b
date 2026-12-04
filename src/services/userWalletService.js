import { supabase } from "../lib/supabaseClient";

// محفظة اليوزر الحالي. بنفلتر بـ user_id دايمًا لأن السوبر أدمن بيقدر يقرا كل المحافظ.
// ممكن ترجع null لو مفيش صف محفظة (نعتبرها رصيد صفر).
export async function fetchMyWallet(userId) {
  const { data, error } = await supabase
    .from("wallets")
    .select("id, user_id, available_balance")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// بيعمل طلب شحن ويرجّع { checkout_url, ref }. amountEgp رقم صحيح بالجنيه (20 إلى 5000).
// السيرفر بيرجّع الأخطاء المتوقعة بكود 200 في { error: "رسالة عربي" }
export async function createTopup(amountEgp) {
  const { data, error } = await supabase.functions.invoke("wallet-topup", {
    body: { amount: amountEgp },
  });

  if (error || data?.error) {
    const failure = new Error(data?.error || error?.message || "topup failed");
    if (data?.error) failure.userMessage = data.error;
    throw failure;
  }

  if (!data?.checkout_url) {
    const failure = new Error("wallet-topup returned no checkout_url");
    failure.userMessage = "الطلب وصل، لكن رابط الدفع مش موجود.";
    throw failure;
  }

  return data;
}

// حالة عملية شحن: "pending" | "paid" | "failed" أو null لو مش لاقيينها
export async function fetchTopupStatus(paymentRef) {
  const { data, error } = await supabase
    .from("wallet_topups")
    .select("status")
    .eq("payment_ref", paymentRef)
    .maybeSingle();
  if (error) throw error;
  return data?.status ?? null;
}
