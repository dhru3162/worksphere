import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "../components/theme/theme-provider";
import { ToastProvider } from "../components/ui/toast-provider";
import { ServerOfflineModal } from "../components/ui/server-offline-modal";
import { AuthProvider } from "../providers/auth-provider";
import { WorkspaceProvider } from "../providers/workspace-provider";
import { StoreProvider } from "../store/provider";
import { PageScrollbar } from "../components/ui/page-scrollbar";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "WorkSphere — Enterprise Modular Monolith",
  description:
    "Project management and team collaboration in one unified workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`dark ${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('worksphere_theme');
                  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var isDark = saved === 'system' ? prefersDark : saved !== 'light';
                  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.dataset.theme = 'dark';
                }
              })();
            `,
          }}
        />
      </head>
      <body>
        <PageScrollbar />
        <StoreProvider>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <WorkspaceProvider>{children}</WorkspaceProvider>
                <ServerOfflineModal />
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
