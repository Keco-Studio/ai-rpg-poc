/**
 * Entity Renderer
 *
 * Draws each entity instance. Prefer real sprite from tileset; fall back to
 * colored rectangle with type label when sprite is unavailable.
 */

import type { GameMap, EntityDef, Tileset } from '@ai-rpg-maker/shared';

/**
 * Render entity instances on the map.
 */
export function renderEntities(
  ctx: CanvasRenderingContext2D,
  map: GameMap,
  entityDefs: Record<string, EntityDef>,
  tileset: Tileset,
  tilesetImage: HTMLImageElement | null,
  tileSize: number,
): void {
  const cols = tileset.columns;
  const tileW = tileset.tileWidth;
  const tileH = tileset.tileHeight;

  for (const entity of map.entities) {
    const def = entityDefs[entity.entityDefId];
    const px = entity.position.x * tileSize;
    const py = entity.position.y * tileSize;

    const tileIndex = def?.sprite?.tileIndex ?? 0;
    const canDrawSprite =
      !!tilesetImage && tileIndex > 0 && tileIndex <= tileset.tileCount;

    if (canDrawSprite) {
      const i = tileIndex - 1;
      const srcX = (i % cols) * tileW;
      const srcY = Math.floor(i / cols) * tileH;

      ctx.globalAlpha = 1;
      ctx.drawImage(
        tilesetImage,
        srcX,
        srcY,
        tileW,
        tileH,
        px,
        py,
        tileW,
        tileH,
      );

      // Subtle outline so entities still stand out
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, tileW - 1, tileH - 1);
    } else {
      // Fallback: colored rectangle with label
      ctx.fillStyle = def ? getEntityColor(def.type) : '#a6e3a1';
      ctx.globalAlpha = 0.8;
      ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2);

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1e1e2e';
      ctx.font = `bold ${Math.max(7, tileSize / 3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = def ? def.name.charAt(0).toUpperCase() : '?';
      ctx.fillText(label, px + tileSize / 2, py + tileSize / 2);
    }
  }

  ctx.globalAlpha = 1;
}

function getEntityColor(type: string): string {
  switch (type) {
    case 'npc': return '#89b4fa';
    case 'door': return '#fab387';
    case 'item': return '#f9e2af';
    case 'decoration': return '#a6e3a1';
    default: return '#cba6f7';
  }
}
