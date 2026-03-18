/**
 * Battle demo: uses battle-core when available, else local animation-only.
 * NPCs with visualId + battleProfile fight; dead NPCs removed from map.
 */
import {
  Actor,
  Animation,
  AnimationStrategy,
  type Engine,
  type Scene,
  type SpriteSheet,
  Vector,
} from 'excalibur';
import { frameIndex as fi } from './characterSheets.js';
import type { WorldEntity } from './worldEntity.js';
import {
  createBattleCoreSession,
  getBattleCoreSession,
  autoSimBattleCoreSession,
  type BattleCoreSessionState,
  type BattleCoreEvent,
} from './battleCoreClient.js';
import { buildBattleAnimations, ROW_RIGHT, ROW_LEFT, type CharacterVisualSheet } from './visualConfig.js';
import { playBattleCoreEventsEx } from './playBattleCoreEventsEx.js';

export type BattleDemoContext = {
  engine: Engine;
  scene: Scene;
  player: Actor | null;
  npcs: Actor[];
  worldEntities: Map<string, WorldEntity>;
  tileSize: number;
  mapWidth: number;
  mapHeight: number;
  battleSheets: { warrior: SpriteSheet; archer: SpriteSheet } | null;
};

function playOnce(actor: Actor, anim: Animation): Promise<void> {
  const a = anim.clone();
  a.strategy = AnimationStrategy.End;
  actor.graphics.use(a);
  a.play();
  const frameCount = a.frames?.length ?? 4;
  const durationMs = frameCount * 150 + 150;
  return new Promise((resolve) => {
    a.events.once('end', () => resolve());
    setTimeout(resolve, durationMs);
  });
}

function loopWalk(sheet: SpriteSheet, row: number): Animation {
  return Animation.fromSpriteSheet(
    sheet,
    [fi(row, 0), fi(row, 1), fi(row, 2), fi(row, 3)],
    110,
    AnimationStrategy.Loop,
  );
}

/** Pick 2 random NPCs from candidates for variety. */
function pickRandomPair<T>(arr: T[]): [T, T] | null {
  if (arr.length < 2) return null;
  const i = Math.floor(Math.random() * arr.length);
  let j = Math.floor(Math.random() * arr.length);
  while (j === i) j = Math.floor(Math.random() * arr.length);
  return [arr[i]!, arr[j]!];
}

export function attachBattleDemo(ctx: BattleDemoContext): void {
  const { scene, npcs, worldEntities, tileSize, mapWidth, mapHeight, battleSheets } = ctx;
  if (typeof window === 'undefined') return;

  let demoRunning = false;

  /** Alive NPCs with battleProfile + visualId; recomputed each battle to exclude dead. */
  const getBattleCandidates = () =>
    npcs.filter((npc) => {
      if (npc.isKilled()) return false;
      const we = (npc as unknown as Record<string, unknown>)['worldEntity'] as WorldEntity | undefined;
      return we?.battleProfile && we?.visualId;
    });

  const fallbackDemo = async (a: Actor, b: Actor) => {
    const speed = 120;
    const ts = a.width;
    const aPos = a.pos.clone();
    const bPos = b.pos.clone();
    const midX = (aPos.x + bPos.x) / 2;
    const aTarget = aPos.clone();
    aTarget.x = midX - ts * 0.6;
    const bTarget = bPos.clone();
    bTarget.x = midX + ts * 0.6;
    await a.actions.moveTo(aTarget as Vector, speed).toPromise();
    await b.actions.moveTo(bTarget as Vector, speed).toPromise();
    const hitOffset = ts * 0.25;
    const aForward = aTarget.clone();
    aForward.x += hitOffset;
    await a.actions.moveTo(aForward as Vector, speed * 2).toPromise();
    await a.actions.moveTo(aTarget as Vector, speed * 2).toPromise();
    const bBack = bTarget.clone();
    bBack.x += hitOffset;
    await b.actions.moveTo(bBack as Vector, speed * 1.5).toPromise();
    await Promise.all([
      a.actions.moveTo(aPos as Vector, speed).toPromise(),
      b.actions.moveTo(bPos as Vector, speed).toPromise(),
    ]);
  };

  async function playFullDemo(): Promise<void> {
    if (demoRunning) return;
    demoRunning = true;
    try {
      const battleCandidates = getBattleCandidates();
      if (!battleSheets) {
        const pair = pickRandomPair(battleCandidates);
        if (pair) await fallbackDemo(pair[0], pair[1]);
        else console.warn('[aiRpgBattle] No character sheets and <2 battle-enabled NPCs.');
        return;
      }

      const pair = pickRandomPair(battleCandidates);
      const leftNpc = pair?.[0];
      const rightNpc = pair?.[1];
      if (!leftNpc || !rightNpc) {
        console.warn('[aiRpgBattle] Need 2+ battle-enabled NPCs (visualId + battleProfile).');
        return;
      }

      const leftWe = (leftNpc as unknown as Record<string, unknown>)['worldEntity'] as WorldEntity;
      const rightWe = (rightNpc as unknown as Record<string, unknown>)['worldEntity'] as WorldEntity;
      if (!leftWe?.battleProfile || !rightWe?.battleProfile || !leftWe.visualId || !rightWe.visualId) {
        await fallbackDemo(leftNpc, rightNpc);
        return;
      }

      const { warrior: wSheet, archer: aSheet } = battleSheets;
      const mapW = mapWidth * tileSize;
      const mapH = mapHeight * tileSize;
      const midY = mapH / 2;
      const meetX = mapW * 0.46;
      const scale = tileSize / 32;

      const leftPos = leftNpc.pos.clone();
      const rightPos = rightNpc.pos.clone();

      leftNpc.graphics.visible = false;
      rightNpc.graphics.visible = false;

      const leftVisual: CharacterVisualSheet = {
        visualId: leftWe.visualId,
        sheet: leftWe.visualId === 'warriorBlue' ? wSheet : aSheet,
        defaultRow: ROW_RIGHT,
      };
      const rightVisual: CharacterVisualSheet = {
        visualId: rightWe.visualId,
        sheet: rightWe.visualId === 'warriorBlue' ? wSheet : aSheet,
        defaultRow: ROW_LEFT,
      };
      const leftAnims = buildBattleAnimations(leftVisual);
      const rightAnims = buildBattleAnimations(rightVisual);

      const warrior = new Actor({
        pos: leftPos.clone(),
        width: 32,
        height: 32,
        z: 500,
      });
      warrior.scale = new Vector(scale, scale);
      if (leftAnims.idle) warrior.graphics.use(leftAnims.idle);

      const archer = new Actor({
        pos: rightPos.clone(),
        width: 32,
        height: 32,
        z: 500,
      });
      archer.scale = new Vector(scale, scale);
      if (rightAnims.idle) archer.graphics.use(rightAnims.idle);

      scene.add(warrior);
      scene.add(archer);

      let state: BattleCoreSessionState
      try {
        state = await createBattleCoreSession({
          leftId: leftWe.instanceId,
          rightId: rightWe.instanceId,
          leftName: leftWe.name,
          rightName: rightWe.name,
          leftHp: leftWe.battleProfile.maxHp,
          rightHp: rightWe.battleProfile.maxHp,
          leftAtk: leftWe.battleProfile.atk,
          rightAtk: rightWe.battleProfile.atk,
          leftDef: leftWe.battleProfile.def,
          rightDef: rightWe.battleProfile.def,
          leftSkillIds: leftWe.battleProfile.skillIds,
          rightSkillIds: rightWe.battleProfile.skillIds,
        });
      } catch (err) {
        console.warn(
          '[aiRpgBattle] battle-core unavailable (start ProjectCarp-backend or check CORS), using local animation demo:',
          err,
        );
        const wWalkAnim = loopWalk(wSheet, ROW_RIGHT);
        const aWalkAnim = loopWalk(aSheet, ROW_LEFT);
        warrior.graphics.use(wWalkAnim);
        archer.graphics.use(aWalkAnim);
        wWalkAnim.play();
        aWalkAnim.play();
        await Promise.all([
          warrior.actions.moveTo(new Vector(meetX - tileSize * 1.2, midY), 140).toPromise(),
          archer.actions.moveTo(new Vector(meetX + tileSize * 1.2, midY), 140).toPromise(),
        ]);
        if (leftAnims.idle) warrior.graphics.use(leftAnims.idle);
        if (rightAnims.idle) archer.graphics.use(rightAnims.idle);
        await playOnce(warrior, leftAnims.melee);
        await playOnce(archer, rightAnims.hit);
        await playOnce(archer, rightAnims.ranged);
        await playOnce(warrior, leftAnims.hit);
        warrior.graphics.use(wWalkAnim);
        archer.graphics.use(aWalkAnim);
        wWalkAnim.play();
        aWalkAnim.play();
        await Promise.all([
          warrior.actions.moveTo(new Vector(meetX - tileSize * 1.2, midY), 120).toPromise(),
          archer.actions.moveTo(new Vector(meetX + tileSize * 1.2, midY), 120).toPromise(),
        ]);
        if (leftAnims.idle) warrior.graphics.use(leftAnims.idle);
        if (rightAnims.idle) archer.graphics.use(rightAnims.idle);
        await playOnce(warrior, leftAnims.melee);
        await playOnce(archer, rightAnims.hit);
        await playOnce(archer, rightAnims.ranged);
        await playOnce(warrior, leftAnims.hit);
        warrior.kill();
        archer.kill();
        leftNpc.graphics.visible = true;
        rightNpc.graphics.visible = true;
        return;
      }
      const wWalkAnim = loopWalk(wSheet, ROW_RIGHT);
      const aWalkAnim = loopWalk(aSheet, ROW_LEFT);
      warrior.graphics.use(wWalkAnim);
      archer.graphics.use(aWalkAnim);
      wWalkAnim.play();
      aWalkAnim.play();
      await Promise.all([
        warrior.actions.moveTo(new Vector(meetX - tileSize * 1.2, midY), 120).toPromise(),
        archer.actions.moveTo(new Vector(meetX + tileSize * 1.2, midY), 120).toPromise(),
      ]);
      await new Promise((r) => setTimeout(r, 150));
      if (leftAnims.idle) warrior.graphics.use(leftAnims.idle);
      if (rightAnims.idle) archer.graphics.use(rightAnims.idle);

      const seenEventIds = new Set<string>();
      let guard = 0;
      while (state.result === 'ongoing' && guard < 140) {
        const next = await autoSimBattleCoreSession({
          sessionId: state.sessionId,
          maxTicks: 1,
        });
        state = next;

        let allEvents = state.events || state.recentEvents || [];
        if (allEvents.length === 0) {
          const polled = await getBattleCoreSession(state.sessionId);
          allEvents = polled.events || polled.recentEvents || [];
        }
        const fresh: BattleCoreEvent[] = [];
        for (const e of allEvents) {
          if (e?.eventId && !seenEventIds.has(e.eventId)) {
            seenEventIds.add(e.eventId);
            fresh.push(e);
          }
        }

        if (fresh.length > 0) {
          await playBattleCoreEventsEx({
            state,
            events: fresh,
            leftActor: warrior,
            rightActor: archer,
            leftAnims,
            rightAnims,
            mapW,
            mapH,
            tileSize,
          });
        }

        await new Promise((r) => setTimeout(r, 320));
        guard += 1;
      }

      if (state.result === 'left_win') {
        await playOnce(archer, rightAnims.die);
      } else if (state.result === 'right_win') {
        await playOnce(warrior, leftAnims.die);
      }

      await new Promise((r) => setTimeout(r, 400));

      const deadInstanceId =
        state.result === 'left_win'
          ? rightWe.instanceId
          : state.result === 'right_win'
            ? leftWe.instanceId
            : null;
      if (deadInstanceId) {
        const deadNpc = npcs.find((n) => {
          const we = (n as unknown as Record<string, unknown>)['worldEntity'] as WorldEntity | undefined;
          return we?.instanceId === deadInstanceId;
        });
        if (deadNpc) {
          scene.remove(deadNpc);
          deadNpc.kill();
        }
      }

      if (state.result === 'left_win') {
        leftNpc.pos = warrior.pos.clone();
        leftNpc.graphics.visible = true;
      } else if (state.result === 'right_win') {
        rightNpc.pos = archer.pos.clone();
        rightNpc.graphics.visible = true;
      } else {
        leftNpc.pos = warrior.pos.clone();
        rightNpc.pos = archer.pos.clone();
        leftNpc.graphics.visible = true;
        rightNpc.graphics.visible = true;
      }
      warrior.kill();
      archer.kill();
    } finally {
      demoRunning = false;
    }
  }

  if (!battleSheets && getBattleCandidates().length < 2) {
    (window as unknown as { aiRpgBattle: { playDemo: () => void } }).aiRpgBattle = {
      playDemo: () => {
        console.warn('[aiRpgBattle] Need characters/*.png served at /characters and 2+ battle-enabled NPCs.');
      },
    };
    return;
  }

  (window as unknown as { aiRpgBattle: { playDemo: () => Promise<void> } }).aiRpgBattle = {
    playDemo: () => playFullDemo(),
  };
}
