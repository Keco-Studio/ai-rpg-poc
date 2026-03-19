import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  OfficeDepartmentId,
  OfficeEvent,
  OfficeSnapshot,
  OfficeTask,
  OfficeTaskStatus,
} from '@ai-rpg-maker/shared';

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

        <h4 style={{ margin: '8px 0 0', color: '#cdd6f4', fontSize: 13 }}>Agents</h4>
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

