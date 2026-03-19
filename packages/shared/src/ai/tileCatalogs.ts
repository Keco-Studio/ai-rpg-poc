/**
 * Tile Catalogs for AI Context
 *
 * Maps tile IDs to semantic labels for dungeon-tileset.png (8×8 grid, 64 tiles).
 * Generated from sprite.png via generate-dungeon-tileset-from-sprite.mjs.
 *
 * IMPORTANT: Only tiles 1, 9, 48 are verified in demo. Use these for reliable rendering.
 * Tiles 8 and 32 are overwritten with character sprites - avoid for terrain.
 */

export interface TileCatalogEntry {
  tileId: number;
  label: string;
  /** If true, this tile is verified to render correctly in demo */
  verified?: boolean;
}

/**
 * Tile catalog for demo-tileset (64 tiles, 8×8 from sprite.png).
 * Row 0 (1-7): ground; tile 8 = character overlay.
 * Row 1 (9-16): paths/transitions.
 * Rows 2-7 (17-64): layout varies by sprite - use sparingly.
 */
export const DEMO_TILESET_CATALOG: TileCatalogEntry[] = [
  // Row 0 - ground (verified: 1)
  { tileId: 1, label: 'grass', verified: true },
  { tileId: 2, label: 'grass dark' },
  { tileId: 3, label: 'grass variant' },
  { tileId: 4, label: 'dirt' },
  { tileId: 5, label: 'dirt path' },
  { tileId: 6, label: 'dirt edge' },
  { tileId: 7, label: 'dirt corner' },
  // tile 8 = character overlay, avoid
  // Row 1 - paths (verified: 9)
  { tileId: 9, label: 'stone path', verified: true },
  { tileId: 10, label: 'path edge' },
  { tileId: 11, label: 'path corner' },
  { tileId: 12, label: 'gravel' },
  { tileId: 13, label: 'wood floor' },
  { tileId: 14, label: 'stone' },
  { tileId: 15, label: 'stone dark' },
  { tileId: 16, label: 'cobble' },
  // Rows 2-5 - use only 48 (verified)
  { tileId: 17, label: 'wall/water - layout varies' },
  { tileId: 18, label: 'wall/water - layout varies' },
  { tileId: 19, label: 'wall/water - layout varies' },
  { tileId: 20, label: 'wall/water - layout varies' },
  { tileId: 21, label: 'structure - layout varies' },
  { tileId: 22, label: 'structure - layout varies' },
  { tileId: 23, label: 'structure - layout varies' },
  { tileId: 24, label: 'structure - layout varies' },
  { tileId: 25, label: 'decoration - layout varies' },
  { tileId: 26, label: 'decoration - layout varies' },
  { tileId: 27, label: 'decoration - layout varies' },
  { tileId: 28, label: 'decoration - layout varies' },
  { tileId: 29, label: 'decoration - layout varies' },
  { tileId: 30, label: 'decoration - layout varies' },
  { tileId: 31, label: 'decoration - layout varies' },
  // tile 32 = character overlay, avoid
  { tileId: 33, label: 'tree/shrub - layout varies' },
  { tileId: 34, label: 'tree/shrub - layout varies' },
  { tileId: 35, label: 'tree/shrub - layout varies' },
  { tileId: 36, label: 'tree stump' },
  { tileId: 37, label: 'bush' },
  { tileId: 38, label: 'bush berries' },
  { tileId: 39, label: 'bush flowers' },
  { tileId: 40, label: 'grass tall' },
  { tileId: 41, label: 'flower' },
  { tileId: 42, label: 'flower' },
  { tileId: 43, label: 'flower' },
  { tileId: 44, label: 'flower' },
  { tileId: 45, label: 'crop' },
  { tileId: 46, label: 'crop' },
  { tileId: 47, label: 'crop' },
  { tileId: 48, label: 'barrel', verified: true },
  { tileId: 49, label: 'chest' },
  { tileId: 50, label: 'crate' },
  { tileId: 51, label: 'sign' },
  { tileId: 52, label: 'sign' },
  { tileId: 53, label: 'lantern' },
  { tileId: 54, label: 'well' },
  { tileId: 55, label: 'fountain' },
  { tileId: 56, label: 'bench' },
  { tileId: 57, label: 'table' },
  { tileId: 58, label: 'chair' },
  { tileId: 59, label: 'pot' },
  { tileId: 60, label: 'rock' },
  { tileId: 61, label: 'rock large' },
  { tileId: 62, label: 'log' },
  { tileId: 63, label: 'straw' },
  { tileId: 64, label: 'hay' },
];

const CATALOG_BY_TILESET_ID: Record<string, TileCatalogEntry[]> = {
  'demo-tileset': DEMO_TILESET_CATALOG,
  'dungeon': DEMO_TILESET_CATALOG, // alias
};

/**
 * Get tile catalog for a tileset, if available.
 * Returns entries for tiles 1..tileCount that have semantic labels.
 */
export function getTileCatalog(tilesetId: string, tileCount: number): TileCatalogEntry[] {
  const catalog = CATALOG_BY_TILESET_ID[tilesetId];
  if (!catalog) return [];
  return catalog.filter((e) => e.tileId >= 1 && e.tileId <= tileCount);
}
