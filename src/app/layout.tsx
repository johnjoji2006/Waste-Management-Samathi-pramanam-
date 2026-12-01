import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { SAMATHI_CONFIG } from "@/config/samathi";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${SAMATHI_CONFIG.appName} — ${SAMATHI_CONFIG.organizationName}`,
  description:
    "Anti-counterfeit letterpad and shop clearance verification portal for Hygiene Waste Management Samathi, Kerala.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#f7f5f0] text-[#171c1a]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
