interface BadgeProps {
  count: number;
  className?: string;
}

export function Badge({ count, className = "" }: BadgeProps) {
  if (count <= 0) return null;
  return (
    <span
      className={`inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FF304D] px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-white shadow-md ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
