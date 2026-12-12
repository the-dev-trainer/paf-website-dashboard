import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "PAF Insights", template: "%s · PAF Insights" },
  robots: { index: false, follow: false },
};

/**
 * Applies the saved theme and sidebar state before the first paint,
 * so the dashboard never flashes the default palette.
 */
const bootScript = `(function(){try{var r=document.currentScript.parentElement;var t=localStorage.getItem('paf-insights-theme');if(t&&t!=='purple')r.setAttribute('data-theme',t);if(localStorage.getItem('paf-insights-sidebar')==='collapsed')r.setAttribute('data-collapsed','true');}catch(e){}})();`;

export default function InsightsRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="insights group/insights min-h-svh font-sans antialiased" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      {children}
    </div>
  );
}
