import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { PlanStatusProvider } from "@/contexts/PlanStatusContext";
import { PlanningProvider } from "@/contexts/PlanningContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { PerformanceMonitor } from "@/components/PerformanceMonitor";
// import { DevPanel } from "@/components/LazyDevPanel"; // Temporarily disabled for SSR fix

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Daily Planning - Focus & Flow",
  description: "A thoughtful daily planning system with intelligent scheduling",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="font-manrope antialiased">
        <PerformanceMonitor />
        <ToastProvider>
          <PlanStatusProvider>
            <PlanningProvider>
              <div className="flex h-screen bg-background">
                <Sidebar />
                <main className="flex-1 overflow-y-auto">
                  {children}
                </main>
                {/* <DevPanel /> */} {/* Temporarily disabled for SSR fix */}
              </div>
            </PlanningProvider>
          </PlanStatusProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
