import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "framer-motion";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { AuthProvider } from "@/providers/AuthProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    template: "%s | MedReport Interpreter",
    default: "MedReport Interpreter | Understand your lab report",
  },
  description:
    "Review laboratory report values, compare them with printed ranges, and read clear educational explanations.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" className={inter.variable} data-scroll-behavior="smooth">
        <body className="min-h-screen antialiased">
          <AuthProvider>
            <ToastProvider>
              <MotionConfig reducedMotion="user">{children}</MotionConfig>
            </ToastProvider>
          </AuthProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
