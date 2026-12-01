import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import "./folder-glass.css";
import "./home-overrides.css";
import "./active-home-clean.css";
import "./full-width-search.css";
import "./center-os-base.css";
import "./center-os-slider.css";
import "./center-os-responsive.css";
import "./folder-premium.css";
import "./taurus-startpage.css";
import "./taurus-console.css";
import "./taurus-carousel-fix.css";
import "./taurus-ticker-loop.css";
import "./taurus-final-polish.css";
import "./taurus-open-module.css";
import "./taurus-command-bridge.css";
import "./taurus-command-labels.css";
import "./taurus-listening-cleanup.css";
import "./taurus-weather-command.css";
import "./history-entry.css";
import "./taurus-standby.css";
import "./taurus-notes-v3.css";
import "./taurus-notes-actions-fix.css";
import "./taurus-management.css";
import TaurusCommandBridge from "./TaurusCommandBridge";
import {TaurusDialogs} from "./TaurusDialogs";
import TaurusCommandEnhancements from "./TaurusCommandEnhancements";

export const metadata: Metadata = {
  title: "Startpage — Ömer Yiğitler",
  description: "Ömer Yiğitler's personal command startpage",
  manifest: "/site.webmanifest",
  icons: {
    icon: [{ url: "/favicon-v2.svg", type: "image/svg+xml", sizes: "any" }],
    shortcut: ["/favicon-v2.svg"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Startpage",
  },
};

export const viewport: Viewport = {
  themeColor: "#050505",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const brandStyle = {
    "--history-project-logo": 'url("/api/history-logo?v=20260816-2")',
  } as CSSProperties;

  return (
    <html lang="en" style={brandStyle}>
      <body>
        <TaurusDialogs>{children}</TaurusDialogs>
        <TaurusCommandBridge />
        <TaurusCommandEnhancements />
      </body>
    </html>
  );
}
