import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  children: ReactNode;
}

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-bold transition-transform duration-150 active:scale-[0.97] disabled:opacity-45";
  const styles =
    variant === "primary"
      ? "gm-create-btn rounded-[22px] px-4 py-3 text-sm"
      : variant === "secondary"
        ? "gm-join-btn rounded-[22px] px-4 py-3 text-sm"
        : "rounded-[18px] bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/15";

  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}
