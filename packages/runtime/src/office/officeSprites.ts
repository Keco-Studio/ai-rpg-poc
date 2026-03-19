/**
 * Loads office character sprites (worker, warrior, archer).
 * Same grid as battle: 8 rows × 24 cols, 32×32 per frame.
 * Walk: cols 0–3; idle uses walk frame 0.
 */
export type AvatarId = 'worker' | 'warrior' | 'archer';

const FRAME_W = 32;
const FRAME_H = 32;
const COLS = 24;
const ROWS = 8;

const AVATAR_PATHS: Record<AvatarId, string> = {
  worker: '/characters/Human-Worker-Cyan.png',
  warrior: '/characters/Warrior-Blue.png',
  archer: '/characters/Archer-Green.png',
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${src}`));
    img.src = src;
  });
}

export interface OfficeSpriteSheet {
  image: HTMLImageElement;
  frameW: number;
  frameH: number;
  cols: number;
  rows: number;
}

export async function loadOfficeSprites(): Promise<Record<AvatarId, OfficeSpriteSheet | null>> {
  const entries = await Promise.all(
    (Object.entries(AVATAR_PATHS) as [AvatarId, string][]).map(async ([id, src]) => {
      try {
        const image = await loadImage(src);
        return [id, { image, frameW: FRAME_W, frameH: FRAME_H, cols: COLS, rows: ROWS }] as const;
      } catch {
        return [id, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries) as Record<AvatarId, OfficeSpriteSheet | null>;
}

/** Direction index 0–7: 0=down, 1=down-right, 2=right, 3=up-right, 4=up, 5=up-left, 6=left, 7=down-left */
export function velocityToDirection(dx: number, dy: number): number {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return 0;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const idx = Math.round((90 - angle) / 45) % 8;
  return idx < 0 ? idx + 8 : idx;
}

/** Walk animation: cols 0–3. Frame cycles 0,1,2,3 based on time. */
export function getWalkFrameIndex(row: number, frameCycle: number): number {
  const col = frameCycle % 4;
  return row * COLS + col;
}
