/**
 * Character visual configuration: maps visualId → sprite sheet + frame indices.
 * Used for both map NPCs and battle actors.
 */
import { Animation, AnimationStrategy, type SpriteSheet } from 'excalibur';
import { frameIndex as fi } from './characterSheets.js';

export type VisualId = 'warriorBlue' | 'archerGreen';

export type BattleAnimationId = 'idle' | 'walk' | 'melee' | 'ranged' | 'hit' | 'die';

/** Row indices for 8-direction pack: 0=down, 1=down-right, 2=right, 3=up-right, 4=up, 5=up-left, 6=left, 7=down-left */
export const ROW_DOWN = 0;
export const ROW_RIGHT = 2;
export const ROW_UP = 4;
export const ROW_LEFT = 6;

export interface CharacterVisualSheet {
  visualId: VisualId;
  sheet: SpriteSheet;
  /** Default facing row for idle (e.g. ROW_RIGHT = face east) */
  defaultRow: number;
}

export interface BattleAnimations {
  idle: ReturnType<SpriteSheet['getSprite']>;
  walk: Animation;
  melee: Animation;
  ranged: Animation;
  hit: Animation;
  die: Animation;
}

export function buildBattleAnimations(visual: CharacterVisualSheet): BattleAnimations {
  const { sheet, defaultRow } = visual;

  return {
    idle: sheet.getSprite(0, defaultRow),
    walk: Animation.fromSpriteSheet(
      sheet,
      [fi(defaultRow, 0), fi(defaultRow, 1), fi(defaultRow, 2), fi(defaultRow, 3)],
      110,
      AnimationStrategy.Loop,
    ),
    melee: Animation.fromSpriteSheet(
      sheet,
      [fi(defaultRow, 4), fi(defaultRow, 5), fi(defaultRow, 6), fi(defaultRow, 7)],
      85,
      AnimationStrategy.End,
    ),
    ranged: Animation.fromSpriteSheet(
      sheet,
      [
        fi(defaultRow, 8),
        fi(defaultRow, 9),
        fi(defaultRow, 10),
        fi(defaultRow, 11),
        fi(defaultRow, 9),
        fi(defaultRow, 10),
        fi(defaultRow, 11),
        fi(defaultRow, 10),
      ],
      75,
      AnimationStrategy.End,
    ),
    hit: Animation.fromSpriteSheet(
      sheet,
      [fi(defaultRow, 20)],
      180,
      AnimationStrategy.End,
    ),
    die: Animation.fromSpriteSheet(
      sheet,
      [fi(defaultRow, 22), fi(defaultRow, 23)],
      200,
      AnimationStrategy.End,
    ),
  };
}
