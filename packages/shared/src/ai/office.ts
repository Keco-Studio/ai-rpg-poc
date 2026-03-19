/**
 * Office Sim domain types.
 *
 * These types are intentionally provider-agnostic so runtime/editor can
 * consume a stable event contract before real agent execution is wired in.
 */

export type OfficeTaskStatus =
  | 'planned'
  | 'in_progress'
  | 'review'
  | 'done'
  | 'blocked';

export type OfficeAgentState =
  | 'idle'
  | 'walking'
  | 'typing'
  | 'waiting'
  | 'reviewing';

export type OfficeDepartmentId =
  | 'planning'
  | 'development'
  | 'qa';

export interface OfficeDepartment {
  id: OfficeDepartmentId;
  name: string;
}

export interface OfficeAgent {
  id: string;
  name: string;
  departmentId: OfficeDepartmentId;
  state: OfficeAgentState;
  avatarId?: 'worker' | 'warrior' | 'archer';
}

export interface OfficeTask {
  id: string;
  title: string;
  description?: string;
  status: OfficeTaskStatus;
  departmentId: OfficeDepartmentId;
  assigneeId: string;
  createdAt: number;
  updatedAt: number;
}

export interface OfficeSnapshot {
  tasks: OfficeTask[];
  agents: OfficeAgent[];
  departments: OfficeDepartment[];
}

export type OfficeEventType =
  | 'office/task_created'
  | 'office/task_status_changed'
  | 'office/task_assigned'
  | 'office/snapshot_loaded'
  | 'office/agent_state_changed';

export interface OfficeEventBase {
  type: OfficeEventType;
  ts: number;
}

export interface OfficeTaskCreatedEvent extends OfficeEventBase {
  type: 'office/task_created';
  task: OfficeTask;
}

export interface OfficeTaskStatusChangedEvent extends OfficeEventBase {
  type: 'office/task_status_changed';
  taskId: string;
  prevStatus: OfficeTaskStatus;
  nextStatus: OfficeTaskStatus;
}

export interface OfficeTaskAssignedEvent extends OfficeEventBase {
  type: 'office/task_assigned';
  taskId: string;
  assigneeId: string;
}

export interface OfficeSnapshotLoadedEvent extends OfficeEventBase {
  type: 'office/snapshot_loaded';
  snapshot: OfficeSnapshot;
}

export interface OfficeAgentStateChangedEvent extends OfficeEventBase {
  type: 'office/agent_state_changed';
  agentId: string;
  nextState: OfficeAgentState;
}

export type OfficeEvent =
  | OfficeTaskCreatedEvent
  | OfficeTaskStatusChangedEvent
  | OfficeTaskAssignedEvent
  | OfficeSnapshotLoadedEvent
  | OfficeAgentStateChangedEvent;

/**
 * Deterministic status -> behavior mapping for the visual simulation.
 */
/** AI 返回的动作类型，用于替代写死的任务驱动 */
export type OfficeAIAction =
  | { type: 'create_task'; payload: { title: string; description?: string; assigneeId: string; departmentId: OfficeDepartmentId } }
  | { type: 'assign_task'; payload: { taskId: string; assigneeId: string } }
  | { type: 'update_status'; payload: { taskId: string; status: OfficeTaskStatus } };

export interface OfficeAIDecideInput {
  snapshot: OfficeSnapshot;
  userPrompt?: string;
}

export interface OfficeAIDecideOutput {
  success: boolean;
  actions?: OfficeAIAction[];
  error?: string;
}

export function mapTaskStatusToAgentState(
  status: OfficeTaskStatus,
): OfficeAgentState {
  switch (status) {
    case 'planned':
      return 'walking';
    case 'in_progress':
      return 'typing';
    case 'review':
      return 'reviewing';
    case 'blocked':
      return 'waiting';
    case 'done':
      return 'idle';
    default:
      return 'idle';
  }
}

