import type { ReactNode } from "react";

/**
 * Page transition for the dashboard area. A template remounts when the active
 * section changes (Dashboard → Team → Settings), replaying this entrance.
 * Navigation inside a section is animated by that section's own template.
 */
export default function DashboardTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out fill-mode-backwards">
      {children}
    </div>
  );
}
