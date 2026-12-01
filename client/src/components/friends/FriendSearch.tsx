import { Search } from "lucide-react";

interface FriendSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export function FriendSearch({ value, onChange }: FriendSearchProps) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#BD83FF]" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search friends by name or code..."
        className="w-full rounded-2xl border border-[#BD83FF]/25 bg-[#230D40] py-2.5 pl-10 pr-3 text-sm text-white placeholder-[#D8C9EA]/55 outline-none focus:border-[#FFD43B]"
      />
    </div>
  );
}
