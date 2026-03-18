/**
 * World entity: runtime representation of an NPC/entity with combat capability.
 * Built from EntityInstance + EntityDef, used by battle system.
 */
import type { EntityInstance, EntityDef, BattleProfile } from '@ai-rpg-maker/shared';
import type { VisualId } from './visualConfig.js';

export interface WorldEntity {
  instanceId: string;
  entityDefId: string;
  name: string;
  tileX: number;
  tileY: number;
  visualId: VisualId | null;
  battleProfile: BattleProfile | null;
}

const DEFAULT_BATTLE_PROFILE = { maxHp: 72, atk: 8, def: 3 };

export function buildWorldEntity(
  instance: EntityInstance,
  def: EntityDef,
): WorldEntity {
  const overrides = instance.overrides as { visualId?: VisualId; battleProfile?: BattleProfile } | undefined;
  const visualId = (overrides?.visualId ?? def.visualId) ?? null;
  const battleProfile = (overrides?.battleProfile ?? def.battleProfile) ?? (visualId ? DEFAULT_BATTLE_PROFILE : null);
  return {
    instanceId: instance.instanceId,
    entityDefId: instance.entityDefId,
    name: def.name,
    tileX: instance.position.x,
    tileY: instance.position.y,
    visualId,
    battleProfile,
  };
}
