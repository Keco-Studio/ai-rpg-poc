/**
 * Translates battle-core events into Excalibur pixel animations.
 * Similar to demoWorld's playBattleCoreEventsOnMap but for Excalibur Actors.
 */
import { Actor, Animation, AnimationStrategy, Vector } from 'excalibur';
import type { BattleCoreEvent, BattleCoreSessionState } from './battleCoreClient.js';
import type { BattleAnimations } from './visualConfig.js';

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

function paceWait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export type PlayBattleCoreEventsExInput = {
  state: BattleCoreSessionState;
  events: BattleCoreEvent[];
  leftActor: Actor;
  rightActor: Actor;
  leftAnims: BattleAnimations;
  rightAnims: BattleAnimations;
  mapW: number;
  mapH: number;
  tileSize: number;
};

export async function playBattleCoreEventsEx({
  state,
  events,
  leftActor,
  rightActor,
  leftAnims,
  rightAnims,
  mapW,
  mapH,
  tileSize,
}: PlayBattleCoreEventsExInput): Promise<void> {
  const midY = mapH / 2;
  const leftX = mapW * 0.28;
  const rightX = mapW * 0.72;
  const meetX = mapW * 0.46;

  const getActor = (actorId: string): Actor =>
    actorId === state.left.id ? leftActor : rightActor;
  const getAnims = (actorId: string): BattleAnimations =>
    actorId === state.left.id ? leftAnims : rightAnims;

  for (const event of events) {
    if (event.type === 'action_executed') {
      const actorId = String(event.payload.actorId || '');
      const targetId = String(event.payload.targetId || '');
      const action = String(event.payload.action || '');
      const actor = getActor(actorId);
      const target = getActor(targetId);
      const anims = getAnims(actorId);

      if (action === 'basic_attack') {
        const actorPos = actor.pos.clone();
        const targetPos = target.pos.clone();
        const dx = targetPos.x - actorPos.x;
        const dist = Math.max(1, Math.abs(dx));
        const step = Math.min(dist * 0.4, tileSize * 1.2);
        const toward = actorPos.clone();
        toward.x += dx > 0 ? step : -step;
        await actor.actions.moveTo(toward, 180).toPromise();
        await playOnce(actor, anims.melee);
        await paceWait(80);
        if (anims.idle) actor.graphics.use(anims.idle);
        await actor.actions.moveTo(actorPos, 160).toPromise();
      } else if (action === 'cast_skill') {
        const skillId = String(event.payload.skillId || '');
        const isRanged = skillId.includes('arrow') || skillId.includes('shot') || skillId.includes('bow');
        if (isRanged) {
          await playOnce(actor, anims.ranged);
        } else {
          await playOnce(actor, anims.melee);
        }
        if (anims.idle) actor.graphics.use(anims.idle);
      } else if (action === 'defend') {
        const backPos = actor.pos.clone();
        backPos.x += actor.pos.x < mapW / 2 ? -tileSize : tileSize;
        await actor.actions.moveTo(backPos, 140).toPromise();
      } else if (action === 'flee') {
        // Flee: run toward map edge (away from opponent) with walk animation
        const backPos = actor.pos.clone();
        const fleeDist = tileSize * 1.8;
        backPos.x += actor.pos.x < mapW / 2 ? -fleeDist : fleeDist;
        if (anims.walk) {
          actor.graphics.use(anims.walk);
          anims.walk.play();
        }
        await actor.actions.moveTo(backPos, 100).toPromise();
        if (anims.idle) actor.graphics.use(anims.idle);
      }
    } else if (event.type === 'damage_applied') {
      const targetId = String(event.payload.targetId || '');
      const target = getActor(targetId);
      const anims = getAnims(targetId);
      await playOnce(target, anims.hit);
      if (anims.idle) target.graphics.use(anims.idle);
      await paceWait(100);
    } else if (event.type === 'battle_ended') {
      const result = String(event.payload.result || state.result);
      if (result === 'left_win') {
        await playOnce(rightActor, rightAnims.die);
      } else if (result === 'right_win') {
        await playOnce(leftActor, leftAnims.die);
      }
      // result === 'fled': runner escaped, no death animation; both stay at current positions
    }
  }
}
