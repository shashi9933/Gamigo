import { Plus } from "lucide-react";

interface CoinWalletProps {
  balance: number;
  onOpenWallet: () => void;
  onAddCoins: () => void;
}

export function CoinWallet({ balance, onOpenWallet, onAddCoins }: CoinWalletProps) {
  return (
    <div className="flex h-10 items-center gap-1.5 rounded-[28px] border border-[#BD83FF]/30 bg-[#34145B]/85 pl-2 pr-1 shadow-lg backdrop-blur-md">
      <button
        type="button"
        onClick={onOpenWallet}
        className="flex items-center gap-1.5 text-left active:scale-95"
        aria-label="Open coin wallet"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-b from-[#FFE873] to-[#FF9E24] text-xs font-black text-[#4B2300] shadow">
          ★
        </span>
        <span className="font-ui text-sm font-extrabold tracking-tight text-white">
          {balance.toLocaleString()}
        </span>
      </button>

      <button
        type="button"
        onClick={onAddCoins}
        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#421B70] text-white ring-1 ring-[#BD83FF]/35 transition hover:bg-[#942EFF] active:scale-90"
        aria-label="Claim bonus coins"
      >
        <Plus className="h-3.5 w-3.5 stroke-[3]" />
      </button>
    </div>
  );
}
