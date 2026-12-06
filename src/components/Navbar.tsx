"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, MapPin, Plus, Users } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7DFD4] bg-[#FAF8F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019] text-white shadow-xs transition-transform group-hover:scale-105">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[#1C1917]">
                  Campus Circles
                </span>
                <span className="hidden sm:inline-flex rounded-full border border-[#FAD6B8] bg-[#FFF3E8] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C85A05]">
                  Concept Prototype
                </span>
              </div>
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#6B645C]">
                <MapPin className="h-3 w-3 text-[#FC8019]" />
                Hostel Coordination Layer • Sample Campus
              </p>
            </div>
          </Link>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2.5">
          <Link
            href="/"
            className={`rounded-xl px-2.5 py-2 text-xs sm:px-3 sm:text-sm font-semibold transition-colors ${
              pathname === "/"
                ? "bg-[#EFE9DF] text-[#1C1917]"
                : "text-[#575049] hover:bg-[#EFE9DF]/70 hover:text-[#1C1917]"
            }`}
          >
            Hub
          </Link>
          <Link
            href="/insights"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs sm:px-3 sm:text-sm font-semibold transition-colors ${
              pathname === "/insights"
                ? "bg-[#EFE9DF] text-[#1C1917]"
                : "text-[#575049] hover:bg-[#EFE9DF]/70 hover:text-[#1C1917]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#FC8019]" />
            <span className="hidden sm:inline">Campus Pulse</span>
            <span className="sm:hidden">Pulse</span>
          </Link>
          <Link
            href="/pilot"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs sm:px-3 sm:text-sm font-semibold transition-colors ${
              pathname === "/pilot"
                ? "bg-[#EFE9DF] text-[#1C1917]"
                : "text-[#575049] hover:bg-[#EFE9DF]/70 hover:text-[#1C1917]"
            }`}
          >
            <Activity className="h-3.5 w-3.5 text-[#FC8019]" />
            <span>Pilot</span>
          </Link>
          <Link
            href="/create"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:px-3.5 sm:text-sm font-semibold transition-all ${
              pathname === "/create"
                ? "bg-[#1C1917] text-white"
                : "bg-[#FC8019] text-white hover:bg-[#E56D0A] shadow-xs"
            }`}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden xs:inline sm:inline">Create Circle</span>
            <span className="sm:hidden">New</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
