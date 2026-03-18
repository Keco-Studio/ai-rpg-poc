/**
 * MapViewport — Canvas-based map renderer + interaction handlers
 *
 * Renders tile layers via tileRenderer, collision overlay via collisionRenderer.
 * Supports pan (middle-click drag) and zoom (scroll wheel).
 * Uses requestAnimationFrame with dirty flag for redraws.
 */

import React, { useRef, useEffect, useCallback, useState } from 'react';
import type { MapViewportProps } from './types.js';
import { renderTileLayers, renderGrid } from '../renderers/tileRenderer.js';
import { renderCollisionOverlay } from '../renderers/collisionRenderer.js';
import {
  renderEntities,
  type CharacterImages,
} from '../renderers/entityRenderer.js';
import { renderTriggers } from '../renderers/triggerRenderer.js';
import { useMapInteraction } from '../hooks/useMapInteraction.js';
import type { CellChange } from '../state/types.js';
import type { PatchOp } from '@ai-rpg-maker/shared';
import { tilesetImageUrl } from '../editorAssetBase.js';

const ZOOM_LEVELS = [0.5, 1, 2, 3, 4];

interface InternalMapViewportProps extends MapViewportProps {
  onBeginTransaction: () => void;
  onAddCells: (cells: CellChange[]) => void;
  onAddOps: (ops: PatchOp[]) => void;
  onCommitTransaction: (pendingCells?: CellChange[], pendingOps?: PatchOp[]) => void;
  onCancelTransaction: () => void;
}

export function MapViewport({
  map,
  tileset,
  activeTool,
  selectedTileId,
  activeLayerId,
  selectedEntityDefId,
  selectedEntityDefIdRef,
  getSelectedEntityDefId,
  entityDefs,
  placementOverride,
  placementOverrideRef,
  getPlacementOverride,
  onBeginTransaction,
  onAddCells,
  onAddOps,
  onCommitTransaction,
  onCancelTransaction,
}: InternalMapViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirtyRef = useRef(true);
  const mapRef = useRef(map);
  mapRef.current = map;
  const [tilesetImage, setTilesetImage] = useState<HTMLImageElement | null>(null);
  const [characterImages, setCharacterImages] = useState<CharacterImages>({
    warriorBlue: null,
    archerGreen: null,
  });
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(2); // Integer zoom only for crisp pixel art
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });

  const tileSize = tileset.tileWidth;

  useEffect(() => {
    const url = tilesetImageUrl(tileset.imagePath);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const done = () => {
      dirtyRef.current = true;
    };
    img.onload = () => {
      setTilesetImage(img);
      done();
    };
    img.onerror = () => {
      setTilesetImage(null);
      done();
    };
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [tileset.imagePath]);

  useEffect(() => {
    const load = (path: string) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = path;
      return img;
    };
    const w = load('/characters/Warrior-Blue.png');
    const a = load('/characters/Archer-Green.png');
    const onLoad = () => {
      setCharacterImages({
        warriorBlue: w.complete && w.naturalWidth > 0 ? w : null,
        archerGreen: a.complete && a.naturalWidth > 0 ? a : null,
      });
      dirtyRef.current = true;
    };
    w.onload = onLoad;
    a.onload = onLoad;
    if (w.complete && a.complete) onLoad();
  }, []);

  const interaction = useMapInteraction(
    {
      activeTool,
      selectedTileId,
      selectedEntityDefId,
      selectedEntityDefIdRef: selectedEntityDefIdRef ?? null,
      getSelectedEntityDefId: getSelectedEntityDefId ?? undefined,
      mapId: map.id,
      layerId: activeLayerId,
      mapWidth: map.width,
      mapHeight: map.height,
      tileSize,
      entities: map.entities ?? [],
      placementOverride: placementOverride ?? null,
      placementOverrideRef: placementOverrideRef ?? null,
      getPlacementOverride: getPlacementOverride ?? undefined,
      onBeginTransaction,
      onAddCells,
      onAddOps,
      onCommitTransaction,
      onCancelTransaction,
    },
    panX,
    panY,
    zoom,
  );

  // Mark dirty when map/tool state changes
  useEffect(() => {
    dirtyRef.current = true;
  }, [map, activeTool, activeLayerId, selectedTileId, panX, panY, zoom, tilesetImage]);

  // Render loop
  useEffect(() => {
    let animId: number;

    const render = () => {
      if (dirtyRef.current && canvasRef.current) {
        dirtyRef.current = false;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Set canvas size to fill container; use devicePixelRatio for crisp display on high-DPI
        const parent = canvas.parentElement;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (parent) {
          const w = parent.clientWidth;
          const h = parent.clientHeight;
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);

        // Render tile layers
        const currentMap = mapRef.current;
        renderTileLayers(ctx, currentMap, tileset, tilesetImage, activeLayerId);

        // Render grid
        renderGrid(ctx, currentMap, tileSize);

        // Render collision overlay (when collision tool active or always as subtle overlay)
        if (activeTool === 'collision') {
          renderCollisionOverlay(ctx, currentMap, tileSize);
        }

        // Render entities
        renderEntities(
          ctx,
          currentMap,
          entityDefs,
          tileset,
          tilesetImage,
          tileSize,
          characterImages,
        );

        // Render triggers
        renderTriggers(ctx, currentMap, tileSize);

        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    map,
    tileset,
    tilesetImage,
    characterImages,
    activeTool,
    activeLayerId,
    tileSize,
    panX,
    panY,
    zoom,
    entityDefs,
  ]);

  // Pan handling with middle mouse button
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (e.button === 1) {
        // Middle mouse button for panning
        isPanning.current = true;
        panStart.current = { x: e.clientX - panX, y: e.clientY - panY };
        e.preventDefault();
      } else {
        interaction.onMouseDown(e);
      }
    },
    [interaction, panX, panY],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isPanning.current) {
        setPanX(e.clientX - panStart.current.x);
        setPanY(e.clientY - panStart.current.y);
      } else {
        interaction.onMouseMove(e);
      }
      dirtyRef.current = true;
    },
    [interaction],
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isPanning.current) {
        isPanning.current = false;
      } else {
        interaction.onMouseUp(e);
      }
    },
    [interaction],
  );

  // Zoom with scroll wheel — discrete steps only for crisp pixel art (no 1.5x etc.)
  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setZoom((prev) => {
      const i = ZOOM_LEVELS.findIndex((z) => z >= prev) ?? ZOOM_LEVELS.length - 1;
      const delta = e.deltaY > 0 ? -1 : 1;
      const next = ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, i + delta))];
      return next ?? prev;
    });
    dirtyRef.current = true;
  }, []);

  return (
    <div
      style={{
        flex: 1,
        overflow: 'hidden',
        background: '#181825',
        position: 'relative',
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid="map-viewport"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: activeTool === 'entity' ? 'crosshair' : 'default',
          imageRendering: 'pixelated',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        onKeyDown={interaction.onKeyDown}
        tabIndex={0}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 4,
          right: 8,
          fontSize: 11,
          color: '#6c7086',
          pointerEvents: 'none',
        }}
      >
        {zoom * 100}% | {map.width}×{map.height}
      </div>
    </div>
  );
}
