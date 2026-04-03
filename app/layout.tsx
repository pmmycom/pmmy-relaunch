import type { Metadata } from "next";
import { Syne, Epilogue, DM_Mono } from "next/font/google";
import "./globals.css";

const syne = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-syne",
  display: "swap",
});

const epilogue = Epilogue({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-epilogue",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PMMY.com — Post Marketing Materials Your Way",
  description: "Connect shoppers with AI-powered coupons from local restaurants, shops, and Etsy sellers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${syne.variable} ${epilogue.variable} ${dmMono.variable}`}>
      <body style={{ fontFamily: 'var(--font-epilogue, sans-serif)', background: '#ffffff', color: '#1E293B', overflowX: 'hidden', margin: 0, padding: 0 }}>
        <div className="noise" />
        {children}
      </body>
    </html>
  );
}
