import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  OfficeAIAction,
  OfficeDepartmentId,
  OfficeEvent,
  OfficeSnapshot,
  OfficeTask,
  OfficeTaskStatus,
} from '@ai-rpg-maker/shared';

/** 通过 Vite 代理到 server (localhost:8787)，避免跨域 */
const AI_API = '/api';

interface OfficeSimPanelProps {
  snapshot: OfficeSnapshot;
  lastEvent: OfficeEvent | null;
  onCreateTask: (input: {
    title: string;
    description?: string;
    assigneeId: string;
    departmentId: OfficeDepartmentId;
  }) => void;
  onUpdateTaskStatus: (taskId: string, nextStatus: OfficeTaskStatus) => void;
  onAssignTask: (taskId: string, assigneeId: string) => void;
}

const STATUS_OPTIONS: OfficeTaskStatus[] = [
  'planned',
  'in_progress',
  'review',
  'blocked',
  'done',
];

export function OfficeSimPanel({
  snapshot,
  lastEvent,
  onCreateTask,
  onUpdateTaskStatus,
  onAssignTask,
}: OfficeSimPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState<OfficeDepartmentId>('development');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const departmentAgents = useMemo(
    () => snapshot.agents.filter((agent) => agent.departmentId === departmentId),
    [snapshot.agents, departmentId],
  );
  const [assigneeId, setAssigneeId] = useState<string>('');

  useEffect(() => {
    if (!assigneeId && departmentAgents.length > 0) {
      setAssigneeId(departmentAgents[0].id);
    }
    if (assigneeId && !departmentAgents.some((agent) => agent.id === assigneeId)) {
      setAssigneeId(departmentAgents.length > 0 ? departmentAgents[0].id : '');
    }
  }, [departmentAgents, assigneeId]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'office_preview_ready') {
        setPreviewReady(true);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  useEffect(() => {
    if (!previewReady || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'office/load_state', snapshot },
      '*',
    );
  }, [previewReady, snapshot]);

  useEffect(() => {
    if (!previewReady || !iframeRef.current?.contentWindow || !lastEvent) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'office/event', event: lastEvent },
      '*',
    );
  }, [previewReady, lastEvent]);

  function handleCreateTask() {
    const normalizedTitle = title.trim();
    if (!normalizedTitle || !assigneeId) return;
    onCreateTask({
      title: normalizedTitle,
      description: description.trim() || undefined,
      assigneeId,
      departmentId,
    });
    setTitle('');
    setDescription('');
  }

  async function handleAIDecide() {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch(`${AI_API}/office/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshot,
          userPrompt: aiPrompt.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { success: boolean; actions?: OfficeAIAction[]; error?: string };
      if (!data.success) {
        setAiError(data.error ?? '请求失败');
        return;
      }
      const actions = data.actions ?? [];
      for (const action of actions) {
        if (action.type === 'create_task') {
          onCreateTask({
            title: action.payload.title,
            description: action.payload.description,
            assigneeId: action.payload.assigneeId,
            departmentId: action.payload.departmentId,
          });
        } else if (action.type === 'assign_task') {
          onAssignTask(action.payload.taskId, action.payload.assigneeId);
        } else if (action.type === 'update_status') {
          onUpdateTaskStatus(action.payload.taskId, action.payload.status);
        }
      }
      if (actions.length > 0) setAiPrompt('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAiError(msg.includes('fetch') || msg.includes('Failed') ? '无法连接 AI 服务，请先启动 server: cd server && npm run dev' : msg);
    } finally {
      setAiLoading(false);
    }
  }

  function renderTaskRow(task: OfficeTask) {
    return (
      <tr key={task.id}>
        <td>{task.title}</td>
        <td>
          <select
            value={task.status}
            onChange={(event) => onUpdateTaskStatus(task.id, event.target.value as OfficeTaskStatus)}
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </td>
        <td>
          <select
            value={task.assigneeId}
            onChange={(event) => onAssignTask(task.id, event.target.value)}
          >
            {snapshot.agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </td>
      </tr>
    );
  }

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
      <div
        style={{
          width: 360,
          flexShrink: 0,
          borderRight: '1px solid #313244',
          background: '#181825',
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          overflowY: 'auto',
        }}
      >
        <h3 style={{ margin: 0, color: '#cdd6f4', fontSize: 14 }}>CEO Office Panel</h3>
        <label style={{ color: '#a6adc8', fontSize: 12 }}>
          Task Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            style={{ width: '100%', marginTop: 4, padding: 6 }}
            placeholder="e.g. Build login page"
          />
        </label>
        <label style={{ color: '#a6adc8', fontSize: 12 }}>
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            style={{ width: '100%', marginTop: 4, padding: 6, resize: 'vertical' }}
            placeholder="Optional notes for the team"
          />
        </label>
        <label style={{ color: '#a6adc8', fontSize: 12 }}>
          Department
          <select
            value={departmentId}
            onChange={(event) => setDepartmentId(event.target.value as OfficeDepartmentId)}
            style={{ width: '100%', marginTop: 4, padding: 6 }}
          >
            {snapshot.departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <label style={{ color: '#a6adc8', fontSize: 12 }}>
          Assignee
          <select
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
            style={{ width: '100%', marginTop: 4, padding: 6 }}
          >
            {departmentAgents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={handleCreateTask}
          style={{
            background: '#89b4fa',
            color: '#11111b',
            border: 'none',
            borderRadius: 4,
            padding: '8px 10px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Create Task
        </button>

        <h4 style={{ margin: '12px 0 4px', color: '#cdd6f4', fontSize: 13 }}>AI 决策 (DeepSeek)</h4>
        <textarea
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="例如：今天要做登录功能"
          rows={2}
          style={{ width: '100%', padding: 6, resize: 'vertical', fontSize: 12 }}
        />
        <button
          onClick={handleAIDecide}
          disabled={aiLoading}
          style={{
            background: aiLoading ? '#45475a' : '#a6e3a1',
            color: aiLoading ? '#6c7086' : '#11111b',
            border: 'none',
            borderRadius: 4,
            padding: '8px 10px',
            cursor: aiLoading ? 'not-allowed' : 'pointer',
            fontWeight: 600,
          }}
        >
          {aiLoading ? 'AI 思考中...' : 'AI 决策'}
        </button>
        {aiError && (
          <div style={{ color: '#f38ba8', fontSize: 11 }}>{aiError}</div>
        )}

        <h4 style={{ margin: '12px 0 4px', color: '#cdd6f4', fontSize: 13 }}>Agents</h4>
        <ul style={{ margin: 0, paddingLeft: 18, color: '#bac2de', fontSize: 12 }}>
          {snapshot.agents.map((agent) => (
            <li key={agent.id}>
              {agent.name} ({agent.departmentId}) - {agent.state}
            </li>
          ))}
        </ul>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <div style={{ padding: 10, borderBottom: '1px solid #313244', background: '#1e1e2e' }}>
          <div style={{ color: '#a6adc8', fontSize: 12 }}>Office Tasks</div>
          <div style={{ overflowX: 'auto', marginTop: 6 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', color: '#cdd6f4', fontSize: 12 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Title</th>
                  <th style={{ textAlign: 'left' }}>Status</th>
                  <th style={{ textAlign: 'left' }}>Assignee</th>
                </tr>
              </thead>
              <tbody>{snapshot.tasks.map(renderTaskRow)}</tbody>
            </table>
          </div>
        </div>
        <iframe
          ref={iframeRef}
          src="/office-sim.html"
          title="Office Simulation Preview"
          style={{ flex: 1, border: 'none', width: '100%' }}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
}

