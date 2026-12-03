import { useState } from "react";
import { Upload } from "lucide-react";
import {
  AVATAR_CHOICES,
  buildCustomEmojiAvatarUrl,
  COLOR_CHOICES
} from "../../utils/profile";
import { Modal } from "../common/Modal";

interface CustomAvatarModalProps {
  open: boolean;
  onClose: () => void;
  initialEmoji: string;
  initialColor: string;
  onSave: (avatarUrl: string, emoji: string) => void;
}

export function CustomAvatarModal({
  open,
  onClose,
  initialEmoji,
  initialColor,
  onSave
}: CustomAvatarModalProps) {
  const [emoji, setEmoji] = useState(initialEmoji || "😎");
  const [bgFrom, setBgFrom] = useState(initialColor || "#942EFF");
  const [bgTo, setBgTo] = useState("#170B2B");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const previewUrl = buildCustomEmojiAvatarUrl(emoji, bgFrom, bgTo);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 160, 160);
        let compressed = canvas.toDataURL("image/jpeg", 0.76);
        if (compressed.length > 30_000) {
          compressed = canvas.toDataURL("image/jpeg", 0.55);
        }
        onSave(compressed, emoji);
        onClose();
      };
      img.onerror = () => setUploadError("Could not read that image file.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Modal open={open} onClose={onClose} title="Custom Avatar Studio">
      <div className="space-y-4">
        {/* Live Preview + Photo Upload */}
        <div className="flex items-center gap-4">
          <img
            src={previewUrl}
            alt="Custom avatar preview"
            className="h-20 w-20 rounded-full object-cover ring-4 ring-[#FFD43B] shadow-lg"
          />
          <div className="flex-1 space-y-2">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#BD83FF]/60 bg-[#34145B]/75 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#421B70] active:scale-95">
              <Upload className="h-4 w-4 text-[#FFD43B]" />
              <span>Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <p className="text-[10px] text-[#D8C9EA]">
              Or design a custom emoji avatar below!
            </p>
            {uploadError && (
              <p className="text-[10px] font-bold text-[#FF304D]">{uploadError}</p>
            )}
          </div>
        </div>

        {/* Emoji Picker */}
        <div>
          <p className="mb-1.5 text-xs font-bold text-[#D8C9EA]">Pick Icon / Emoji</p>
          <div className="grid grid-cols-6 gap-1.5">
            {AVATAR_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`flex h-9 items-center justify-center rounded-xl text-lg ${
                  emoji === em ? "bg-[#942EFF] ring-2 ring-[#FFD43B]" : "bg-white/10"
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Gradient Background Picker */}
        <div>
          <p className="mb-1.5 text-xs font-bold text-[#D8C9EA]">Background Glow</p>
          <div className="flex flex-wrap gap-2">
            {["#942EFF", "#FF9E24", "#0072B2", "#00D9A0", "#FF304D", ...COLOR_CHOICES].slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setBgFrom(c);
                  setBgTo("#170B2B");
                }}
                style={{ backgroundColor: c }}
                className={`h-7 w-7 rounded-full border-2 ${
                  bgFrom === c ? "border-[#FFD43B] scale-110" : "border-white/30"
                }`}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onSave(previewUrl, emoji);
            onClose();
          }}
          className="gm-create-btn w-full rounded-2xl py-3 text-sm font-extrabold"
        >
          Use Custom Avatar
        </button>
      </div>
    </Modal>
  );
}
