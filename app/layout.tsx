import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-white text-text">
        <div className="noise" />
        {children}
      </body>
    </html>
  );
}
