import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const SRC = path.join(
  projectRoot,
  'examples/demo-project/assets/tilesets/sprite.png',
);
const DEST = path.join(
  projectRoot,
  'examples/demo-project/assets/tilesets/dungeon-tileset.png',
);

const CHAR_SRC = path.join(
  projectRoot,
  'examples/demo-project/assets/tilesets/characters.png',
);

// Target tileset: 8×8 tiles, each 16×16 px -> 128×128 image
const TILE_W = 16;
const TILE_H = 16;
const COLS = 8;
const ROWS = 8;

// Source grid: cut the 2048×2048 image into 8×8 big cells (256×256)
const SRC_COLS = 8;
const SRC_ROWS = 8;

async function main() {
  const srcMeta = await sharp(SRC).metadata();
  if (!srcMeta.width || !srcMeta.height) {
    throw new Error('Cannot read sprite.png size');
  }

  const bigW = srcMeta.width / SRC_COLS;
  const bigH = srcMeta.height / SRC_ROWS;

  const tiles = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const srcX = Math.floor(col * bigW);
      const srcY = Math.floor(row * bigH);
      const tile = await sharp(SRC)
        .extract({
          left: srcX,
          top: srcY,
          width: Math.floor(bigW),
          height: Math.floor(bigH),
        })
        .resize(TILE_W, TILE_H, { fit: 'fill' })
        .toBuffer();
      tiles.push({ col, row, buf: tile });
    }
  }

  const blank = sharp({
    create: {
      width: COLS * TILE_W,
      height: ROWS * TILE_H,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });

  const composites = tiles.map(({ col, row, buf }) => ({
    input: buf,
    left: col * TILE_W,
    top: row * TILE_H,
  }));

  // Optional: overlay character icons for player (tile 8) and guard (tile 32)
  try {
    const charMeta = await sharp(CHAR_SRC).metadata();
    if (charMeta.width && charMeta.height) {
      const cTileW = 16;
      const cTileH = 16;
      const cCols = Math.floor(charMeta.width / cTileW);

      // Helper to get a specific character frame (by tile col/row)
      async function charFrame(col, row) {
        return sharp(CHAR_SRC)
          .extract({
            left: col * cTileW,
            top: row * cTileH,
            width: cTileW,
            height: cTileH,
          })
          .toBuffer();
      }

      // 选一个绿色角色做玩家（大致位于右下角一组的中间帧）
      const playerBuf = await charFrame(13, 6);
      // 选一个蓝色角色做守卫（大致位于右上角一组的中间帧）
      const guardBuf = await charFrame(5, 2);

      function destForIndex(tileIndex) {
        const i = tileIndex - 1;
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        return { left: col * TILE_W, top: row * TILE_H };
      }

      const pPos = destForIndex(8);
      const gPos = destForIndex(32);

      composites.push(
        { input: playerBuf, ...pPos },
        { input: guardBuf, ...gPos },
      );
    }
  } catch (err) {
    console.warn('Characters overlay skipped:', err?.message ?? err);
  }

  await blank.composite(composites).png().toFile(DEST);
  console.log('Generated tileset:', DEST);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

