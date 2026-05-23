import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";
import { ThemeProvider } from "@/components/theme-provider";
import { themeInitScript } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Fitness Tracker",
  description: "Single-user local fitness activity tracker",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
        <ThemeProvider>
          <div className="min-h-screen bg-[var(--background)] text-[var(--primary-text)]">
            <Nav />
            <main className="mx-auto max-w-5xl px-4 py-5 pb-24 md:pb-8">{children}</main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
