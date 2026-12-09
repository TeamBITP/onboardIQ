import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OnboardIQ | New joiner companion",
  description: "A local-first onboarding companion prototype for a Bengaluru office.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
