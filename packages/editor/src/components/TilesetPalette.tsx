/**
 * TilesetPalette — Scrollable grid of real tiles from the tileset image
 */

import React, { useCallback, useRef, useState } from 'react';
import type { TilesetPaletteProps } from './types.js';
import { tilesetImageUrl } from '../editorAssetBase.js';

export function TilesetPalette({
  tileset,
  selectedTileId,
  onSelectTile,
}: TilesetPaletteProps) {
  const cols = tileset.columns;
  const rows = Math.ceil(tileset.tileCount / cols);
  const tw = tileset.tileWidth;
  const th = tileset.tileHeight;
  const gap = 2;
  const cellH = th + gap;
  const viewportH = 220;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (el) setScrollTop(el.scrollTop);
  }, []);

  const rowStart = Math.max(0, Math.floor(scrollTop / cellH) - 4);
  const rowEnd = Math.min(rows, Math.ceil((scrollTop + viewportH) / cellH) + 4);

  const url = tilesetImageUrl(tileset.imagePath);
  const imgW = cols * tw;
  const imgH = rows * th;

  return (
    <div
      data-testid="tileset-palette"
      style={{
        background: '#1e1e2e',
        borderTop: '1px solid #313244',
        padding: 8,
      }}
    >
      <div style={{ fontSize: 11, color: '#6c7086', marginBottom: 4 }}>
        Tileset: {tileset.name} — {tileset.tileCount} tiles (scroll)
      </div>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{
          maxHeight: viewportH,
          overflowY: 'auto',
          overflowX: 'auto',
        }}
      >
        <div
          style={{
            height: rows * cellH,
            minWidth: cols * (tw + gap),
            position: 'relative',
          }}
        >
          {Array.from({ length: rowEnd - rowStart }, (_, dr) => {
            const row = rowStart + dr;
            return (
              <div
                key={row}
                style={{
                  position: 'absolute',
                  top: row * cellH,
                  left: 0,
                  display: 'flex',
                  gap: gap - 1,
                }}
              >
                {Array.from({ length: cols }, (_, col) => {
                  const tileId = row * cols + col + 1;
                  if (tileId > tileset.tileCount) {
                    return <span key={col} style={{ width: tw, height: th }} />;
                  }
                  const sel = tileId === selectedTileId;
                  return (
                    <button
                      type="button"
                      key={col}
                      data-tile-id={tileId}
                      onClick={() => onSelectTile(tileId)}
                      title={`Tile ${tileId}`}
                      className={sel ? 'selected' : ''}
                      style={{
                        width: tw,
                        height: th,
                        padding: 0,
                        flexShrink: 0,
                        border: sel ? '2px solid #89b4fa' : '1px solid #45475a',
                        boxSizing: 'border-box',
                        cursor: 'pointer',
                        backgroundColor: '#11111b',
                        backgroundImage: `url("${url}")`,
                        backgroundSize: `${imgW}px ${imgH}px`,
                        backgroundPosition: `-${col * tw}px -${row * th}px`,
                        imageRendering: 'pixelated',
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
