interface ConnectionIndicatorProps {
  connected: boolean;
  latencyMs?: number | null;
}

export function ConnectionIndicator({ connected, latencyMs = null }: ConnectionIndicatorProps) {
  const pingColor =
    !connected
      ? "bg-[#FF304D] animate-pulse"
      : latencyMs !== null && latencyMs >= 280
        ? "bg-[#FF304D]"
        : latencyMs !== null && latencyMs >= 140
          ? "bg-[#FFD43B]"
          : "bg-[#19E58B]";

  const label = !connected
    ? "Syncing"
    : latencyMs !== null
      ? `${latencyMs}ms`
      : "Live";

  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#D8C9EA]"
      title={connected ? `Connected${latencyMs !== null ? ` (${latencyMs}ms ping)` : ""}` : "Reconnecting..."}
    >
      <span className={`h-2 w-2 rounded-full ${pingColor}`} />
      <span className="hidden sm:inline font-mono">{label}</span>
    </span>
  );
}
