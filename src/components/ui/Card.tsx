import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[#E7DFD4] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#F0EAE0] px-5 py-4">
      <div>
        <h2 className="text-base font-bold text-[#1C1917]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#6B645C]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
