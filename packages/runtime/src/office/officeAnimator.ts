import type { OfficeAgentState } from '@ai-rpg-maker/shared';

export interface AgentPose {
  x: number;
  y: number;
}

export interface AgentMotion {
  state: OfficeAgentState;
  pose: AgentPose;
  target: AgentPose;
}

function speedByState(state: OfficeAgentState): number {
  switch (state) {
    case 'walking':
      return 1.6;
    case 'typing':
      return 1.1;
    case 'reviewing':
      return 0.95;
    case 'waiting':
      return 0.7;
    case 'idle':
    default:
      return 0.55;
  }
}

export function stepAgentMotion(motion: AgentMotion): AgentMotion {
  const speed = speedByState(motion.state);
  const dx = motion.target.x - motion.pose.x;
  const dy = motion.target.y - motion.pose.y;
  return {
    ...motion,
    pose: {
      x: motion.pose.x + Math.sign(dx) * Math.min(Math.abs(dx), speed),
      y: motion.pose.y + Math.sign(dy) * Math.min(Math.abs(dy), speed),
    },
  };
}

