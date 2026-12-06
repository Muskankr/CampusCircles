import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { FooterNote } from "@/components/FooterNote";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campus Circles — Hostel Group Food Ordering Prototype",
  description:
    "Timed hostel-gate food circles with transparent fee splitting. Built for Swiggy Food for Thought 2.0.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAF8F5] text-[#1C1917]">
        <Navbar />
        <main className="flex-1">{children}</main>
        <FooterNote />
      </body>
    </html>
  );
}
