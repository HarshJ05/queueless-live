import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "QueueLess Live · Canteen pre-orders",
  description: "Pre-order from the campus canteen, pick a 15-minute pickup slot and skip the lunch queue.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
