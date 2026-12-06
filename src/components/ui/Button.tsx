import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#FC8019] text-white hover:bg-[#E56D0A] active:scale-[0.99] shadow-xs disabled:bg-[#FDBA84]",
  secondary:
    "bg-[#1C1917] text-white hover:bg-[#332E2A] active:scale-[0.99] disabled:bg-[#78716C]",
  outline:
    "border border-[#DFD5C8] bg-white text-[#1C1917] hover:bg-[#F7F3ED] active:scale-[0.99] disabled:opacity-50",
  ghost:
    "bg-transparent text-[#575049] hover:bg-[#EFE9DF] hover:text-[#1C1917] disabled:opacity-50",
  danger:
    "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 active:scale-[0.99] disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-5 text-sm sm:text-base rounded-xl gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
