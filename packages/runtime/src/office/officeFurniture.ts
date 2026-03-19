/**
 * Furniture placement for Screenshot-style office layout.
 * Uses public/assets/furniture from pixel-agents.
 */
const TILE = 16;
const BASE = '/assets/furniture';

interface FurnitureItem {
  path: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Draw y offset so bottom aligns to tile grid */
  anchorBottom?: boolean;
}

/** Layout: main office (left), breakroom (top right), meeting (bottom right) */
export const FURNITURE_LAYOUT: FurnitureItem[] = [
  // Main office - desks
  { path: `${BASE}/DESK/DESK_FRONT.png`, x: 3 * TILE, y: 6 * TILE, w: 48, h: 32, anchorBottom: true },
  { path: `${BASE}/DESK/DESK_FRONT.png`, x: 8 * TILE, y: 6 * TILE, w: 48, h: 32, anchorBottom: true },
  { path: `${BASE}/DESK/DESK_FRONT.png`, x: 3 * TILE, y: 12 * TILE, w: 48, h: 32, anchorBottom: true },
  { path: `${BASE}/DESK/DESK_FRONT.png`, x: 8 * TILE, y: 12 * TILE, w: 48, h: 32, anchorBottom: true },
  // Main office - bookshelves
  { path: `${BASE}/BOOKSHELF/BOOKSHELF.png`, x: 2 * TILE, y: 2 * TILE, w: 32, h: 16 },
  { path: `${BASE}/BOOKSHELF/BOOKSHELF.png`, x: 5 * TILE, y: 2 * TILE, w: 32, h: 16 },
  // Main office - plants
  { path: `${BASE}/PLANT/PLANT.png`, x: 1 * TILE, y: 20 * TILE, w: 16, h: 16 },
  { path: `${BASE}/LARGE_PLANT/LARGE_PLANT.png`, x: 20 * TILE, y: 4 * TILE, w: 32, h: 32 },
  // Breakroom
  { path: `${BASE}/CLOCK/CLOCK.png`, x: 26 * TILE, y: 2 * TILE, w: 32, h: 32 },
  { path: `${BASE}/BIN/BIN.png`, x: 38 * TILE, y: 4 * TILE, w: 16, h: 16 },
  { path: `${BASE}/COFFEE/COFFEE.png`, x: 30 * TILE, y: 6 * TILE, w: 16, h: 16 },
  // Meeting room
  { path: `${BASE}/SOFA/SOFA_FRONT.png`, x: 28 * TILE, y: 18 * TILE, w: 48, h: 24, anchorBottom: true },
  { path: `${BASE}/SOFA/SOFA_FRONT.png`, x: 36 * TILE, y: 18 * TILE, w: 48, h: 24, anchorBottom: true },
  { path: `${BASE}/COFFEE_TABLE/COFFEE_TABLE.png`, x: 32 * TILE, y: 20 * TILE, w: 32, h: 16 },
  { path: `${BASE}/LARGE_PAINTING/LARGE_PAINTING.png`, x: 40 * TILE, y: 16 * TILE, w: 32, h: 32 },
  { path: `${BASE}/DOUBLE_BOOKSHELF/DOUBLE_BOOKSHELF.png`, x: 26 * TILE, y: 22 * TILE, w: 32, h: 32 },
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed: ${src}`));
    img.src = src;
  });
}

export interface LoadedFurniture {
  image: HTMLImageElement;
  item: FurnitureItem;
}

export async function loadOfficeFurniture(): Promise<LoadedFurniture[]> {
  const results: LoadedFurniture[] = [];
  for (const item of FURNITURE_LAYOUT) {
    try {
      const image = await loadImage(item.path);
      results.push({ image, item });
    } catch {
      // skip failed
    }
  }
  return results;
}
