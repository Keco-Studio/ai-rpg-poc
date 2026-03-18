/**
 * HTTP client for ProjectCarp battle-core API.
 * Reuses same session/auto-sim/get contract as demoWorld.
 */

const DEFAULT_BASE =
  typeof window !== 'undefined' && (window as unknown as { BATTLE_CORE_URL?: string }).BATTLE_CORE_URL
    ? (window as unknown as { BATTLE_CORE_URL: string }).BATTLE_CORE_URL
    : 'http://localhost:8088/api/battle-core';

export type BattleCoreFighter = {
  id: string;
  name: string;
  position: { x: number; y: number };
  resources: {
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    stamina: number;
    maxStamina: number;
    rage: number;
    maxRage: number;
    shield: number;
    maxShield: number;
  };
  skillSlots: Array<{ skillId: string; cooldownTick: number }>;
  effects: Array<{ effectType: string; remainingTick: number }>;
};

export type BattleCoreEvent = {
  eventId: string;
  tick: number;
  type: string;
  payload: Record<string, unknown>;
};

export type BattleCoreSessionState = {
  sessionId: string;
  tick: number;
  result: 'ongoing' | 'left_win' | 'right_win' | 'draw' | 'fled';
  left: BattleCoreFighter;
  right: BattleCoreFighter;
  queueSize: number;
  events?: BattleCoreEvent[];
  recentEvents?: BattleCoreEvent[];
};

export async function createBattleCoreSession(payload: {
  leftId?: string;
  rightId?: string;
  leftName?: string;
  rightName?: string;
  leftHp?: number;
  rightHp?: number;
  leftAtk?: number;
  rightAtk?: number;
  leftDef?: number;
  rightDef?: number;
  leftSkillIds?: string[];
  rightSkillIds?: string[];
}): Promise<BattleCoreSessionState> {
  const res = await fetch(`${DEFAULT_BASE}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`battle-core createSession: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function getBattleCoreSession(
  sessionId: string,
): Promise<BattleCoreSessionState> {
  const res = await fetch(`${DEFAULT_BASE}/sessions/${sessionId}`);
  if (!res.ok) throw new Error(`battle-core getSession: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function autoSimBattleCoreSession(payload: {
  sessionId: string;
  maxTicks?: number;
}): Promise<BattleCoreSessionState & { ticksRan?: number }> {
  const res = await fetch(
    `${DEFAULT_BASE}/sessions/${payload.sessionId}/auto-sim`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxTicks: payload.maxTicks ?? 1 }),
    },
  );
  if (!res.ok) throw new Error(`battle-core autoSim: ${res.status} ${res.statusText}`);
  return res.json();
}
