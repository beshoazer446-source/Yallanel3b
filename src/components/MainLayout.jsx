import { Outlet } from "react-router-dom";
import { WalletProvider } from "../context/WalletProvider";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function MainLayout() {
  return (
    // WalletProvider هنا عشان الـ navbar وكل صفحات الموقع يشاركوا نفس رصيد المحفظة
    <WalletProvider>
      <Navbar />
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
    </WalletProvider>
  );
}