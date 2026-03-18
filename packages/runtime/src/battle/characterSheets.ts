/**
 * Loads Warrior / Archer sprite sheets from characters/*.png
 * Grid: 8 directions × 24 frames, 32×32 per frame (768×256).
 *
 * Column groups (0-based): 0–3 walk, 4–7 melee, 8–11 bow, 12–15 cast,
 * 16–19 emote, 20–21 hurt flash, 22–23 death.
 */
import { ImageSource, SpriteSheet, ImageFiltering } from 'excalibur';

const FRAME_W = 32;
const FRAME_H = 32;
const COLS = 24;
const ROWS = 8;

export async function loadBattleCharacterSheets(): Promise<{
  warrior: SpriteSheet;
  archer: SpriteSheet;
}> {
  const warriorSrc = new ImageSource('/characters/Warrior-Blue.png', false, ImageFiltering.Pixel);
  const archerSrc = new ImageSource('/characters/Archer-Green.png', false, ImageFiltering.Pixel);
  await Promise.all([warriorSrc.load(), archerSrc.load()]);

  const grid = {
    rows: ROWS,
    columns: COLS,
    spriteWidth: FRAME_W,
    spriteHeight: FRAME_H,
  };

  return {
    warrior: SpriteSheet.fromImageSource({ image: warriorSrc, grid }),
    archer: SpriteSheet.fromImageSource({ image: archerSrc, grid }),
  };
}

/** Linear frame index: row * 24 + col */
export function frameIndex(row: number, col: number): number {
  return row * COLS + col;
}
