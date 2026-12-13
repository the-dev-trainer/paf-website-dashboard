import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "PAF Insights", template: "%s · PAF Insights" },
  robots: { index: false, follow: false },
};

export default function InsightsRootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The dashboard's saved theme and sidebar state are applied by AppShell
    // from cookies (lib/insights/prefs.ts).
    <div className="insights group/insights min-h-svh font-sans antialiased">
      {children}
    </div>
  );
}
