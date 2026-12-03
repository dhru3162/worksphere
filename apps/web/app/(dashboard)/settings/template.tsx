import type { ReactNode } from "react";

/** Animates the settings content when switching between settings pages. */
export default function SettingsTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-3 duration-700 ease-[cubic-bezier(.2,.7,.2,1)] fill-mode-backwards">
      {children}
    </div>
  );
}
