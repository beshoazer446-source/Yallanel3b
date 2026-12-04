import { Wallet } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useWallet } from "../context/useWallet";
import { CURRENCY_LABEL, formatCents } from "../lib/moneyUtils";
import "./WalletNavLink.css";

// رابط "المحفظة" مع الرصيد في الـ navbar. بيظهر لليوزر العادي بس (غير كده بيرجّع null).
// variant: "desktop" (بجنب الإشعارات) | "mobile" (جوه قائمة الموبايل)
export default function WalletNavLink({ variant = "desktop", onNavigate }) {
  const { enabled, status, balanceCents } = useWallet();

  if (!enabled) return null;

  let balanceText = "";
  if (status === "ready") {
    balanceText = `${formatCents(balanceCents)} ${CURRENCY_LABEL}`;
  } else if (status === "loading") {
    balanceText = "...";
  }

  if (variant === "mobile") {
    return (
      <NavLink to="/wallet" onClick={onNavigate}>
        <Wallet size={18} aria-hidden="true" /> المحفظة
        {balanceText ? (
          <span className="navbar-wallet-balance" dir="ltr">
            {balanceText}
          </span>
        ) : null}
      </NavLink>
    );
  }

  return (
    <Link
      to="/wallet"
      className="navbar-wallet"
      onClick={onNavigate}
      aria-label={balanceText ? `المحفظة، الرصيد ${balanceText}` : "المحفظة"}
      title="محفظتي"
    >
      <Wallet size={18} aria-hidden="true" />
      {balanceText ? (
        <span className="navbar-wallet-balance" dir="ltr">
          {balanceText}
        </span>
      ) : null}
    </Link>
  );
}
