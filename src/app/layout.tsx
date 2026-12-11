import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "OnboardIQ | New joiner companion",
  description: "An onboarding workspace for employees and managers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="min-h-full">
      <body className={`${geistSans.variable} ${geistMono.variable} m-0 min-h-screen bg-background font-sans text-[13px] text-foreground antialiased`}>{children}</body>
    </html>
  );
}
