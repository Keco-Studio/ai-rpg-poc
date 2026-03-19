import type {
  OfficeAgent,
  OfficeDepartment,
  OfficeDepartmentId,
  OfficeEvent,
  OfficeSnapshot,
  OfficeTask,
  OfficeTaskStatus,
} from '@ai-rpg-maker/shared';
import { mapTaskStatusToAgentState } from '@ai-rpg-maker/shared';

const STORAGE_KEY = 'aiRpgOfficeSimSnapshot_v1';

type OfficeListener = (event: OfficeEvent, snapshot: OfficeSnapshot) => void;

function now(): number {
  return Date.now();
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

const DEFAULT_DEPARTMENTS: OfficeDepartment[] = [
  { id: 'planning', name: 'Planning' },
  { id: 'development', name: 'Development' },
  { id: 'qa', name: 'QA' },
];

const DEFAULT_AGENTS: OfficeAgent[] = [
  { id: 'agent-sage', name: 'Sage', departmentId: 'planning', state: 'idle', avatarId: 'worker' },
  { id: 'agent-nova', name: 'Nova', departmentId: 'development', state: 'idle', avatarId: 'warrior' },
  { id: 'agent-lint', name: 'Lint', departmentId: 'qa', state: 'idle', avatarId: 'archer' },
];

function cloneSnapshot(snapshot: OfficeSnapshot): OfficeSnapshot {
  return {
    tasks: snapshot.tasks.map((task) => ({ ...task })),
    agents: snapshot.agents.map((agent) => ({ ...agent })),
    departments: snapshot.departments.map((dept) => ({ ...dept })),
  };
}

function loadSnapshot(): OfficeSnapshot {
  if (typeof window === 'undefined') {
    return { tasks: [], agents: [...DEFAULT_AGENTS], departments: [...DEFAULT_DEPARTMENTS] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { tasks: [], agents: [...DEFAULT_AGENTS], departments: [...DEFAULT_DEPARTMENTS] };
    }
    const parsed = JSON.parse(raw) as OfficeSnapshot;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.agents) || !Array.isArray(parsed.departments)) {
      return { tasks: [], agents: [...DEFAULT_AGENTS], departments: [...DEFAULT_DEPARTMENTS] };
    }
    return parsed;
  } catch {
    return { tasks: [], agents: [...DEFAULT_AGENTS], departments: [...DEFAULT_DEPARTMENTS] };
  }
}

export class OfficeSimStore {
  private snapshot: OfficeSnapshot;

  private listeners = new Set<OfficeListener>();

  constructor(initial?: OfficeSnapshot) {
    this.snapshot = initial ? cloneSnapshot(initial) : loadSnapshot();
  }

  getSnapshot(): OfficeSnapshot {
    return cloneSnapshot(this.snapshot);
  }

  subscribe(listener: OfficeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: OfficeEvent): void {
    this.persist();
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(event, snapshot);
    }
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));
  }

  load(): void {
    this.snapshot = loadSnapshot();
    this.emit({
      type: 'office/snapshot_loaded',
      ts: now(),
      snapshot: this.getSnapshot(),
    });
  }

  createTask(input: {
    title: string;
    description?: string;
    assigneeId: string;
    departmentId: OfficeDepartmentId;
  }): OfficeTask {
    const task: OfficeTask = {
      id: makeId('task'),
      title: input.title,
      description: input.description,
      status: 'planned',
      assigneeId: input.assigneeId,
      departmentId: input.departmentId,
      createdAt: now(),
      updatedAt: now(),
    };
    this.snapshot.tasks = [task, ...this.snapshot.tasks];

    const mappedState = mapTaskStatusToAgentState(task.status);
    this.updateAgentState(task.assigneeId, mappedState);

    this.emit({
      type: 'office/task_created',
      ts: now(),
      task,
    });
    return task;
  }

  assignTask(taskId: string, assigneeId: string): void {
    const task = this.snapshot.tasks.find((item) => item.id === taskId);
    if (!task) return;
    task.assigneeId = assigneeId;
    task.updatedAt = now();
    this.updateAgentState(assigneeId, mapTaskStatusToAgentState(task.status));
    this.emit({
      type: 'office/task_assigned',
      ts: now(),
      taskId,
      assigneeId,
    });
  }

  updateTaskStatus(taskId: string, nextStatus: OfficeTaskStatus): void {
    const task = this.snapshot.tasks.find((item) => item.id === taskId);
    if (!task) return;
    if (task.status === nextStatus) return;
    const prevStatus = task.status;
    task.status = nextStatus;
    task.updatedAt = now();
    this.updateAgentState(task.assigneeId, mapTaskStatusToAgentState(nextStatus));
    this.emit({
      type: 'office/task_status_changed',
      ts: now(),
      taskId,
      prevStatus,
      nextStatus,
    });
  }

  private updateAgentState(agentId: string, nextState: OfficeAgent['state']): void {
    const agent = this.snapshot.agents.find((item) => item.id === agentId);
    if (!agent || agent.state === nextState) return;
    agent.state = nextState;
    this.emit({
      type: 'office/agent_state_changed',
      ts: now(),
      agentId: agent.id,
      nextState,
    });
  }
}

