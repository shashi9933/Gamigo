export interface OvalSeatPosition {
  playerId: string;
  angleDeg: number;
  xPct: number;
  yPct: number;
  /** Offset in px from oval center toward this seat for smooth card throw/draw flight */
  vectorX: number;
  vectorY: number;
}

/**
 * Computes evenly spaced seats along a horizontal oval around the viewer (anchored at bottom 90°).
 * All opponents receive equal angular spacing around the ellipse.
 */
export function computeOvalSeats(
  playerOrder: string[],
  viewerId: string,
  options?: { rx?: number; ry?: number; cx?: number; cy?: number }
): OvalSeatPosition[] {
  const rx = options?.rx ?? 41;
  const ry = options?.ry ?? 37;
  const cx = options?.cx ?? 50;
  const cy = options?.cy ?? 57;

  const total = playerOrder.length;
  if (total === 0) return [];

  const viewerIdx = playerOrder.indexOf(viewerId);
  const rotated =
    viewerIdx >= 0
      ? [...playerOrder.slice(viewerIdx), ...playerOrder.slice(0, viewerIdx)]
      : playerOrder;

  const opponents = viewerIdx >= 0 ? rotated.slice(1) : rotated;
  const slotCount = viewerIdx >= 0 ? total : total + 1;

  return opponents.map((playerId, i) => {
    const step = i + 1;
    const angleDeg = 90 + (step * 360) / slotCount;
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Clamp inside safe stage margins so oval seats stay balanced on narrow phones
    const rawX = cx + rx * cos;
    const xPct = Math.max(13, Math.min(87, rawX));
    const yPct = Math.max(18, Math.min(84, cy + ry * sin));

    return {
      playerId,
      angleDeg,
      xPct,
      yPct,
      vectorX: Math.round(cos * 115),
      vectorY: Math.round(sin * 75)
    };
  });
}
