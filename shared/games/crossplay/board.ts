import type { BonusSquare, CrossplaySize, CrossplayTile } from "./types";
import { cryptoRandomId, cryptoRandomInt } from "../../random";

/**
 * Exact 100-tile NYT Crossplay distribution and letter point values.
 */
export const CROSSPLAY_TILE_SPEC: ReadonlyArray<{
  letter: string;
  count: number;
  points: number;
}> = [
  { letter: "?", count: 3, points: 0 },
  { letter: "A", count: 9, points: 1 },
  { letter: "B", count: 2, points: 4 },
  { letter: "C", count: 2, points: 3 },
  { letter: "D", count: 4, points: 2 },
  { letter: "E", count: 12, points: 1 },
  { letter: "F", count: 2, points: 4 },
  { letter: "G", count: 3, points: 4 },
  { letter: "H", count: 3, points: 3 },
  { letter: "I", count: 8, points: 1 },
  { letter: "J", count: 1, points: 10 },
  { letter: "K", count: 1, points: 6 },
  { letter: "L", count: 4, points: 2 },
  { letter: "M", count: 2, points: 3 },
  { letter: "N", count: 5, points: 1 },
  { letter: "O", count: 8, points: 1 },
  { letter: "P", count: 2, points: 3 },
  { letter: "Q", count: 1, points: 10 },
  { letter: "R", count: 6, points: 1 },
  { letter: "S", count: 5, points: 1 },
  { letter: "T", count: 6, points: 1 },
  { letter: "U", count: 3, points: 2 },
  { letter: "V", count: 2, points: 6 },
  { letter: "W", count: 2, points: 5 },
  { letter: "X", count: 1, points: 8 },
  { letter: "Y", count: 2, points: 4 },
  { letter: "Z", count: 1, points: 10 }
];

export function buildCrossplayBag(): CrossplayTile[] {
  const tiles: CrossplayTile[] = [];
  for (const spec of CROSSPLAY_TILE_SPEC) {
    for (let i = 0; i < spec.count; i++) {
      tiles.push({
        id: `t_${spec.letter === "?" ? "blank" : spec.letter}_${i}_${cryptoRandomId(4)}`,
        letter: spec.letter,
        points: spec.points
      });
    }
  }
  // Fisher-Yates cryptographic shuffle
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = tiles[i]!;
    tiles[i] = tiles[j]!;
    tiles[j] = tmp;
  }
  return tiles;
}

/**
 * Generates the bonus square matrix:
 * - Size 15: Authentic NYT Crossplay layout:
 *   neutral START at (7,7), 8 TW (4th square in from corners along edges),
 *   8 DW, 20 TL (4 corners + inner ring), 20 DL.
 * - Size 11: Compact symmetric Blitz layout with neutral START at (5,5).
 */
export function buildBonusGrid(size: CrossplaySize): BonusSquare[] {
  const grid = new Array<BonusSquare>(size * size).fill("NONE");
  const set = (r: number, c: number, kind: BonusSquare) => {
    grid[r * size + c] = kind;
  };

  if (size === 15) {
    set(7, 7, "START");

    // 8 Triple Word: 4th square from each corner along outer edges
    const twCoords: [number, number][] = [
      [0, 3], [0, 11],
      [3, 0], [3, 14],
      [11, 0], [11, 14],
      [14, 3], [14, 11]
    ];
    for (const [r, c] of twCoords) set(r, c, "TW");

    // 8 Double Word
    const dwCoords: [number, number][] = [
      [2, 2], [2, 12],
      [4, 4], [4, 10],
      [10, 4], [10, 10],
      [12, 2], [12, 12]
    ];
    for (const [r, c] of dwCoords) set(r, c, "DW");

    // 20 Triple Letter (4 corners + 16 symmetric interior/outer spots)
    const tlCoords: [number, number][] = [
      [0, 0], [0, 14], [14, 0], [14, 14],
      [1, 5], [1, 9], [5, 1], [5, 13],
      [9, 1], [9, 13], [13, 5], [13, 9],
      [5, 5], [5, 9], [9, 5], [9, 9],
      [3, 7], [7, 3], [7, 11], [11, 7]
    ];
    for (const [r, c] of tlCoords) set(r, c, "TL");

    // 20 Double Letter
    const dlCoords: [number, number][] = [
      [0, 7], [7, 0], [7, 14], [14, 7],
      [1, 1], [1, 13], [13, 1], [13, 13],
      [2, 6], [2, 8], [6, 2], [6, 12],
      [8, 2], [8, 12], [12, 6], [12, 8],
      [6, 6], [6, 8], [8, 6], [8, 8]
    ];
    for (const [r, c] of dlCoords) set(r, c, "DL");

    return grid;
  }

  // Size 11 Quick Blitz
  set(5, 5, "START");

  const tw11: [number, number][] = [
    [0, 3], [0, 7],
    [3, 0], [3, 10],
    [7, 0], [7, 10],
    [10, 3], [10, 7]
  ];
  for (const [r, c] of tw11) set(r, c, "TW");

  const dw11: [number, number][] = [
    [2, 2], [2, 8],
    [8, 2], [8, 8]
  ];
  for (const [r, c] of dw11) set(r, c, "DW");

  const tl11: [number, number][] = [
    [0, 0], [0, 10], [10, 0], [10, 10],
    [3, 5], [5, 3], [5, 7], [7, 5]
  ];
  for (const [r, c] of tl11) set(r, c, "TL");

  const dl11: [number, number][] = [
    [1, 1], [1, 9], [9, 1], [9, 9],
    [4, 4], [4, 6], [6, 4], [6, 6],
    [0, 5], [5, 0], [5, 10], [10, 5]
  ];
  for (const [r, c] of dl11) set(r, c, "DL");

  return grid;
}
