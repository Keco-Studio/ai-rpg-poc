/**
 * Loads office floor tiles from public/assets (pixel-agents).
 * Floors are 16×16. Prefer /assets from public, fallback to /office-assets.
 */
const FLOOR_BASES = ['/assets', '/office-assets'];
const FLOOR_NAMES = ['floor_0', 'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];

function floorUrl(base: string, name: string): string {
  return `${base}/floors/${name}.png`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${src}`));
    img.src = src;
  });
}

export async function loadOfficeFloors(): Promise<(HTMLImageElement | null)[]> {
  const results: (HTMLImageElement | null)[] = [];
  for (const name of FLOOR_NAMES) {
    let img: HTMLImageElement | null = null;
    for (const base of FLOOR_BASES) {
      try {
        img = await loadImage(floorUrl(base, name));
        break;
      } catch {
        // try next base
      }
    }
    results.push(img);
  }
  return results;
}
