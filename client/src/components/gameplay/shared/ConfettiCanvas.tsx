import { useEffect, useRef } from "react";

const CONFETTI_COLORS = ["#FFD43B", "#FF304D", "#00D9A0", "#942EFF", "#FF9E24", "#60A5FA"];

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
}

/**
 * Lightweight 60fps HTML5 <canvas> celebratory confetti overlay replacing DOM confetti divs.
 */
export function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const parent = canvas.parentElement;
    const width = parent?.clientWidth ?? 320;
    const height = parent?.clientHeight ?? 360;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);

    const pieces: ConfettiPiece[] = Array.from({ length: 28 }, (_, i) => ({
      x: (width / 28) * i + Math.random() * 12,
      y: -10 - Math.random() * 60,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.5 + Math.random() * 2.1,
      w: 5 + Math.random() * 4,
      h: 7 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.14,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!
    }));

    let rafId = 0;
    const started = performance.now();

    const frame = (now: number) => {
      const elapsed = now - started;
      ctx.clearRect(0, 0, width, height);
      const fadeOut = elapsed > 2600 ? Math.max(0, 1 - (elapsed - 2600) / 800) : 1;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > height + 16 && elapsed < 2400) {
          p.y = -12;
          p.x = Math.random() * width;
        }
        ctx.save();
        ctx.globalAlpha = 0.88 * fadeOut;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < 3400) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
