import { supabase } from "../lib/supabaseClient";

export const PLATFORM_TX_PAGE_SIZE = 20;

// ملخص أرباح المنصة. month بصيغة "YYYY-MM" (فاضي = الشهر الحالي).
// بيرجّع: { wallet_id, available_balance, held_commissions, withdrawable_balance,
//           month, month_commissions, month_refunds, month_net }
// الأرقام بترجع كنصوص زي "24.00"
export async function fetchPlatformEarnings(month) {
  const args = month ? { p_month: `${month}-01` } : {};
  const { data, error } = await supabase.rpc("get_platform_earnings", args);
  if (error) throw error;
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

// أسماء الأدمنز اللي عملوا سحب. لو فشل الجلب بنكمل من غير أسماء.
async function fetchPerformerNames(ids) {
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name")
    .in("id", ids);
  if (error) {
    console.warn("Could not load performer names:", error);
    return {};
  }
  return Object.fromEntries((data ?? []).map((row) => [row.id, row.name]));
}

// معاملات محفظة المنصة، الأحدث الأول. types: مصفوفة أنواع للفلترة (أو null للكل).
// بنطلب صف زيادة عشان نعرف لو فيه صفحة تانية.
export async function fetchPlatformTransactions(walletId, { types = null, offset = 0 } = {}) {
  let query = supabase
    .from("wallet_transactions")
    .select("id, type, amount, balance_after, booking_id, created_at, performed_by, note")
    .eq("wallet_id", walletId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + PLATFORM_TX_PAGE_SIZE);

  if (types && types.length > 0) query = query.in("type", types);

  const { data, error } = await query;
  if (error) throw error;

  const rows = data ?? [];
  const pageRows = rows.slice(0, PLATFORM_TX_PAGE_SIZE);

  const performerIds = [
    ...new Set(pageRows.map((row) => row.performed_by).filter(Boolean)),
  ];
  const names = await fetchPerformerNames(performerIds);

  return {
    items: pageRows.map((row) => ({
      ...row,
      performer_name: row.performed_by ? (names[row.performed_by] ?? null) : null,
    })),
    hasMore: rows.length > PLATFORM_TX_PAGE_SIZE,
  };
}

// سحب من رصيد المنصة. amount نص عشري زي "150.50". بيرجّع { wallet_id, amount, balance_after, performed_by }.
// الحد الأقصى هو withdrawable_balance، والباك إند هو المرجع النهائي.
export async function withdrawFromPlatform({ amount, note }) {
  const { data, error } = await supabase.rpc("admin_withdraw_platform", {
    p_amount: amount,
    p_note: note,
  });
  if (error) throw error;
  return data;
}
