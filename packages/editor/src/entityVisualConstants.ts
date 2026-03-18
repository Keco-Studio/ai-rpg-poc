/**
 * Entity visual options — single source of truth for dropdown and placement.
 *
 * 色块 = tileset tile (no character sprite)
 * 战士 = warriorBlue
 * 弓手 = archerGreen
 */

export type VisualIdOption = 'tileset' | 'warriorBlue' | 'archerGreen';

export const VISUAL_ID_OPTIONS: { value: VisualIdOption; label: string }[] = [
  { value: 'tileset', label: '— Tileset tile (色块)' },
  { value: 'warriorBlue', label: 'Warrior Blue (战士)' },
  { value: 'archerGreen', label: 'Archer Green (弓手)' },
];

/** Battle profile for each character sprite — always in sync with visualId */
export const VISUAL_ID_BATTLE_PROFILES: Record<
  Exclude<VisualIdOption, 'tileset'>,
  { maxHp: number; atk: number; def: number }
> = {
  warriorBlue: { maxHp: 72, atk: 8, def: 3 },
  archerGreen: { maxHp: 68, atk: 7, def: 2 },
};

/** Default battle profile when using tileset (no combat) */
export const TILESET_DEFAULT_BP = { maxHp: 72, atk: 8, def: 3 };
