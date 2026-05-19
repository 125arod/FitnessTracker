import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";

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
    <html lang="en">
      <body>
        <div className="min-h-screen bg-zinc-50 text-zinc-950">
          <Nav />
          <main className="mx-auto max-w-5xl px-4 py-5 pb-24 md:pb-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
