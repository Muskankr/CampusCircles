import type { ReactNode } from "react";

type BadgeTone = "orange" | "neutral" | "green" | "amber" | "slate";

const TONE_MAP: Record<BadgeTone, string> = {
  orange: "bg-[#FFF3E8] text-[#C85A05] border-[#FAD6B8]",
  neutral: "bg-[#F3EFE9] text-[#575049] border-[#E4DDD2]",
  green: "bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]",
  amber: "bg-[#FEF7E6] text-[#A16207] border-[#FDE68A]",
  slate: "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      aria-label={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
        isVeg ? "border-emerald-600" : "border-rose-700"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isVeg ? "bg-emerald-600" : "bg-rose-700"
        }`}
      />
    </span>
  );
}
