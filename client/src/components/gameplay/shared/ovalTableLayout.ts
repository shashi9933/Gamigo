import type { CSSProperties } from "react";

export interface OvalSeatPosition {
  playerId: string;
  angleDeg: number;
  xPct: number;
  yPct: number;
  /** Offset in px from oval center toward this seat for smooth card throw/draw flight */
  vectorX: number;
  vectorY: number;
}

export interface OvalSeatPlacement {
  style: CSSProperties;
  isRightSide: boolean;
  isTopSeat: boolean;
}

/**
 * Returns non-clipping anchor CSS and horizontal orientation (`isRightSide`, `isTopSeat`) for an
 * opponent pod so avatars & miniature cards stay completely outside the 3D oval table rim
 * across portrait mobile, landscape mobile, tablet, and desktop.
 */
export function getOvalSeatPlacement(
  seat: OvalSeatPosition,
  centerYPct = 54
): OvalSeatPlacement {
  const isTopSeat = seat.yPct < 33;
  const isRightSide = !isTopSeat && seat.xPct > 55;
  const isSideMid = !isTopSeat && Math.abs(seat.yPct - centerYPct) < 22;

  if (isTopSeat) {
    return {
      isRightSide: false,
      isTopSeat: true,
      style: {
        left: `${Math.max(16, Math.min(84, seat.xPct))}%`,
        top: "1%",
        transform: "translate(-50%, 0)"
      }
    };
  }

  if (isSideMid) {
    return {
      isRightSide,
      isTopSeat: false,
      style: isRightSide
        ? { right: "1.5%", top: `${seat.yPct}%`, transform: "translate(0, -50%)" }
        : { left: "1.5%", top: `${seat.yPct}%`, transform: "translate(0, -50%)" }
    };
  }

  const clampedX =
    seat.xPct < 50 ? Math.max(4, Math.min(22, seat.xPct)) : Math.max(78, Math.min(96, seat.xPct));

  return {
    isRightSide,
    isTopSeat: false,
    style: {
      left: `${clampedX}%`,
      top: `${Math.max(16, Math.min(88, seat.yPct))}%`,
      transform: "translate(-50%, -50%)"
    }
  };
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
  const ry = options?.ry ?? 38;
  const cx = options?.cx ?? 50;
  const cy = options?.cy ?? 54;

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

    const xPct = Math.max(9, Math.min(91, cx + rx * cos));
    const yPct = Math.max(14, Math.min(86, cy + ry * sin));

    return {
      playerId,
      angleDeg,
      xPct,
      yPct,
      vectorX: Math.round(cos * 125),
      vectorY: Math.round(sin * 75)
    };
  });
}
