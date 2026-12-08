import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InternRadar — Discover internships",
  description:
    "Browse internships in India and abroad from official employer job boards.",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
