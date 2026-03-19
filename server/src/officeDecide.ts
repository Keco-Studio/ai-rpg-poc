/**
 * Office AI Decision - 使用 DeepSeek 根据当前快照和用户意图生成任务动作
 */

import type { OfficeAIAction, OfficeAIDecideInput, OfficeAIDecideOutput, OfficeTaskStatus } from '@ai-rpg-maker/shared';

const ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';

function buildPrompt(input: OfficeAIDecideInput): string {
  const { snapshot, userPrompt } = input;
  const agents = snapshot.agents.map((a) => `- ${a.name} (id: ${a.id}, dept: ${a.departmentId}, state: ${a.state})`).join('\n');
  const tasks = snapshot.tasks.map((t) => `- id: ${t.id}, title: ${t.title} [${t.status}] assignee: ${t.assigneeId}`).join('\n');
  const depts = snapshot.departments.map((d) => d.id).join(', ');

  return `你是一个 CEO 办公室的任务调度 AI。根据当前状态和用户意图，输出要执行的动作。

## 当前状态
**Agents:**
${agents}

**Tasks:**
${tasks || '(无任务)'}

**Departments:** ${depts}

## 用户意图
${userPrompt || '请根据当前状态，合理推进任务或创建新任务。'}

## 输出格式
只输出一个 JSON 数组，每个元素是一个动作对象。动作类型：
1. create_task: { "type": "create_task", "payload": { "title": "任务标题", "assigneeId": "agent-xxx", "departmentId": "development" } }
2. assign_task: { "type": "assign_task", "payload": { "taskId": "task-xxx", "assigneeId": "agent-xxx" } }
3. update_status: { "type": "update_status", "payload": { "taskId": "task-xxx", "status": "in_progress" } }

status 可选: planned, in_progress, review, blocked, done
departmentId 可选: planning, development, qa

只输出 JSON 数组，不要其他文字。若无动作则输出 []。`;
}

function parseActions(raw: string): OfficeAIAction[] {
  const trimmed = raw.trim();
  const jsonMatch = trimmed.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];
  try {
    const arr = JSON.parse(jsonMatch[0]) as unknown[];
    if (!Array.isArray(arr)) return [];
    const actions: OfficeAIAction[] = [];
    for (const item of arr) {
      if (item && typeof item === 'object' && 'type' in item && 'payload' in item) {
        const a = item as { type: string; payload: unknown };
        if (a.type === 'create_task' && a.payload && typeof a.payload === 'object') {
          const p = a.payload as Record<string, unknown>;
          if (typeof p.title === 'string' && typeof p.assigneeId === 'string' && typeof p.departmentId === 'string') {
            actions.push({
              type: 'create_task',
              payload: {
                title: p.title,
                description: typeof p.description === 'string' ? p.description : undefined,
                assigneeId: p.assigneeId,
                departmentId: p.departmentId as 'planning' | 'development' | 'qa',
              },
            });
          }
        } else if (a.type === 'assign_task' && a.payload && typeof a.payload === 'object') {
          const p = a.payload as Record<string, unknown>;
          if (typeof p.taskId === 'string' && typeof p.assigneeId === 'string') {
            actions.push({ type: 'assign_task', payload: { taskId: p.taskId, assigneeId: p.assigneeId } });
          }
        } else if (a.type === 'update_status' && a.payload && typeof a.payload === 'object') {
          const p = a.payload as Record<string, unknown>;
          if (typeof p.taskId === 'string' && typeof p.status === 'string') {
            const valid: OfficeTaskStatus[] = ['planned', 'in_progress', 'review', 'blocked', 'done'];
            if (valid.includes(p.status as OfficeTaskStatus)) {
              actions.push({
                type: 'update_status',
                payload: { taskId: p.taskId, status: p.status as OfficeTaskStatus },
              });
            }
          }
        }
      }
    }
    return actions;
  } catch {
    return [];
  }
}

export async function decideOfficeActions(
  input: OfficeAIDecideInput,
  apiKey: string,
  model = 'deepseek-chat',
): Promise<OfficeAIDecideOutput> {
  if (!apiKey?.trim()) {
    return { success: false, error: '未配置 DEEPSEEK_API_KEY' };
  }

  const userPrompt = buildPrompt(input);

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 2048,
        messages: [
          {
            role: 'system',
            content: '你输出纯 JSON 数组，每个元素是 { type, payload } 格式的动作。不要输出 markdown 或解释。',
          },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return { success: false, error: `DeepSeek API ${res.status}: ${text.slice(0, 200)}` };
    }

    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return { success: false, error: 'DeepSeek 返回内容为空' };
    }

    const actions = parseActions(content);
    return { success: true, actions };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}
