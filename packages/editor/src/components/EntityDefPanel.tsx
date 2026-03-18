/**
 * EntityDefPanel — Edit visualId and battleProfile for selected entity def.
 *
 * Two modes:
 * - Entity tool active: edits apply to next placement only (placementOverride)
 * - Other tools: edits apply to the entity def (all instances)
 *
 * Display and values are always in sync via entityVisualConstants.
 */

import React from 'react';
import type { EntityDef } from '@ai-rpg-maker/shared';
import {
  type VisualIdOption,
  VISUAL_ID_OPTIONS,
  VISUAL_ID_BATTLE_PROFILES,
  TILESET_DEFAULT_BP,
} from '../entityVisualConstants.js';

export interface PlacementOverride {
  visualId?: VisualIdOption;
  battleProfile?: { maxHp: number; atk: number; def: number };
}

export interface EntityDefPanelProps {
  entityDef: EntityDef | null;
  activeTool: 'brush' | 'rect' | 'erase' | 'collision' | 'entity' | 'trigger';
  placementOverride: PlacementOverride | null;
  onUpdate: (updates: {
    visualId?: 'warriorBlue' | 'archerGreen';
    battleProfile?: { maxHp: number; atk: number; def: number };
  }) => void;
  onSetPlacementOverride: (override: PlacementOverride | null) => void;
}

/** Map entityDef.visualId to our option value (undefined → tileset) */
function defVisualToOption(v: 'warriorBlue' | 'archerGreen' | undefined): VisualIdOption {
  return v ?? 'tileset';
}

/** Get battle profile for a visualId option — always in sync */
function getBattleProfileForOption(opt: VisualIdOption): { maxHp: number; atk: number; def: number } {
  return opt === 'tileset' ? TILESET_DEFAULT_BP : VISUAL_ID_BATTLE_PROFILES[opt];
}

export function EntityDefPanel({
  entityDef,
  activeTool,
  placementOverride,
  onUpdate,
  onSetPlacementOverride,
}: EntityDefPanelProps) {
  if (!entityDef) return null;

  const isPlacementOnly = activeTool === 'entity';

  // Display: placement mode uses placementOverride; else use entityDef
  const displayVisualId: VisualIdOption = isPlacementOnly
    ? (placementOverride?.visualId ?? defVisualToOption(entityDef.visualId))
    : defVisualToOption(entityDef.visualId);

  const displayBp =
    (isPlacementOnly
      ? placementOverride?.battleProfile ?? entityDef.battleProfile
      : entityDef.battleProfile) ?? getBattleProfileForOption(displayVisualId);

  const handleVisualChange = (opt: VisualIdOption) => {
    const bp = getBattleProfileForOption(opt);
    if (isPlacementOnly) {
      onSetPlacementOverride({
        ...placementOverride,
        visualId: opt,
        battleProfile: bp,
      });
    } else {
      onUpdate({
        visualId: opt === 'tileset' ? undefined : opt,
        battleProfile: bp,
      });
    }
  };

  const handleBpChange = (field: 'maxHp' | 'atk' | 'def', value: number) => {
    const newBp = { ...displayBp, [field]: value };
    if (isPlacementOnly) {
      onSetPlacementOverride({
        ...placementOverride,
        battleProfile: newBp,
      });
    } else {
      onUpdate({ battleProfile: newBp });
    }
  };

  return (
    <div
      data-testid="entity-def-panel"
      style={{
        padding: 8,
        background: '#1e1e2e',
        borderTop: '1px solid #313244',
        fontSize: 11,
      }}
    >
      <div style={{ color: '#89b4fa', fontWeight: 600, marginBottom: 6 }}>
        {entityDef.name}
        {isPlacementOnly && (
          <span style={{ color: '#a6e3a1', fontSize: 10, marginLeft: 4 }}>(仅下次放置)</span>
        )}
      </div>
      <div style={{ marginBottom: 6 }}>
        <label style={{ color: '#6c7086', display: 'block', marginBottom: 2 }}>
          Character sprite (visualId)
        </label>
        <select
          value={displayVisualId}
          onChange={(e) => handleVisualChange(e.target.value as VisualIdOption)}
          style={{
            width: '100%',
            background: '#313244',
            padding: 4,
            border: '1px solid #45475a',
            borderRadius: 4,
            color: '#cdd6f4',
          }}
        >
          {VISUAL_ID_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div style={{ marginBottom: 6 }}>
        <label style={{ color: '#6c7086', display: 'block', marginBottom: 2 }}>
          Battle profile (可参战)
        </label>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <input
            type="number"
            min={1}
            placeholder="HP"
            value={displayBp.maxHp}
            onChange={(e) =>
              handleBpChange('maxHp', Math.max(1, parseInt(e.target.value, 10) || 1))
            }
            style={{
              width: 48,
              background: '#313244',
              padding: 4,
              border: '1px solid #45475a',
              borderRadius: 4,
              color: '#cdd6f4',
            }}
          />
          <input
            type="number"
            min={0}
            placeholder="ATK"
            value={displayBp.atk}
            onChange={(e) =>
              handleBpChange('atk', Math.max(0, parseInt(e.target.value, 10) || 0))
            }
            style={{
              width: 48,
              background: '#313244',
              padding: 4,
              border: '1px solid #45475a',
              borderRadius: 4,
              color: '#cdd6f4',
            }}
          />
          <input
            type="number"
            min={0}
            placeholder="DEF"
            value={displayBp.def}
            onChange={(e) =>
              handleBpChange('def', Math.max(0, parseInt(e.target.value, 10) || 0))
            }
            style={{
              width: 48,
              background: '#313244',
              padding: 4,
              border: '1px solid #45475a',
              borderRadius: 4,
              color: '#cdd6f4',
            }}
          />
        </div>
      </div>
    </div>
  );
}
