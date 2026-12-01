interface ConnectionIndicatorProps {
  connected: boolean;
}

export function ConnectionIndicator({ connected }: ConnectionIndicatorProps) {
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#D8C9EA]"
      title={connected ? "Connected" : "Reconnecting..."}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          connected ? "bg-[#19E58B]" : "bg-[#FF304D] animate-pulse"
        }`}
      />
      <span className="hidden sm:inline">{connected ? "Live" : "Syncing"}</span>
    </span>
  );
}
