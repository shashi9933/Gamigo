import type { UnoColor } from "@shared/games/uno/types";
import { Modal } from "../../common/Modal";

interface UnoColorPickerProps {
  open: boolean;
  onSelectColor: (color: UnoColor) => void;
  onCancel: () => void;
}

const COLORS: { id: UnoColor; label: string; bg: string }[] = [
  { id: "red", label: "Red", bg: "#FF304D" },
  { id: "blue", label: "Blue", bg: "#1687FF" },
  { id: "green", label: "Green", bg: "#12C879" },
  { id: "yellow", label: "Yellow", bg: "#FFD43B" }
];

export function UnoColorPicker({
  open,
  onSelectColor,
  onCancel
}: UnoColorPickerProps) {
  return (
    <Modal open={open} onClose={onCancel} title="Choose Your Color">
      <div className="grid grid-cols-2 gap-3 py-2">
        {COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelectColor(c.id)}
            style={{ backgroundColor: c.bg }}
            className={`flex h-16 items-center justify-center rounded-2xl font-display text-base font-black uppercase shadow-lg transition active:scale-95 ${
              c.id === "yellow" ? "text-[#2B1700]" : "text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
    </Modal>
  );
}
