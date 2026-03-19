/**
 * AI 代理 HTTP 服务
 *
 * 接收编辑器的 AIInput，调用 DeepSeek API，返回 AIRawResponse。
 * API Key 仅保存在服务端，不暴露给前端。
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createDeepSeekProvider } from './deepseekProvider.js';
import { decideOfficeActions } from './officeDecide.js';
import type { AIInput, OfficeAIDecideInput } from '@ai-rpg-maker/shared';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

const apiKey = process.env.DEEPSEEK_API_KEY ?? '';
const aiProvider = createDeepSeekProvider({
  apiKey,
  model: process.env.DEEPSEEK_MODEL ?? 'deepseek-chat',
  temperature: 0.1,
  timeout: 60000,
});

app.post('/api/ai-propose', async (req, res) => {
  const input = req.body as AIInput;
  if (
    !input ||
    typeof input.systemPrompt !== 'string' ||
    typeof input.userPrompt !== 'string' ||
    !input.projectSummary
  ) {
    res.status(400).json({
      success: false,
      error: '请求体需包含 systemPrompt、userPrompt、projectSummary',
    });
    return;
  }

  const result = await aiProvider.proposePatch(input);
  res.json(result);
});

// 兼容旧路径（原千问代理）
app.post('/api/qwen-propose', async (req, res) => {
  const input = req.body as AIInput;
  if (
    !input ||
    typeof input.systemPrompt !== 'string' ||
    typeof input.userPrompt !== 'string' ||
    !input.projectSummary
  ) {
    res.status(400).json({
      success: false,
      error: '请求体需包含 systemPrompt、userPrompt、projectSummary',
    });
    return;
  }
  const result = await aiProvider.proposePatch(input);
  res.json(result);
});

app.post('/api/office/decide', async (req, res) => {
  const input = req.body as OfficeAIDecideInput;
  if (!input?.snapshot || !Array.isArray(input.snapshot.tasks) || !Array.isArray(input.snapshot.agents)) {
    res.status(400).json({ success: false, error: '请求体需包含 snapshot { tasks, agents, departments }' });
    return;
  }
  const result = await decideOfficeActions(input, apiKey, process.env.DEEPSEEK_MODEL ?? 'deepseek-chat');
  res.json(result);
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, provider: 'deepseek' });
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const hasKey = Boolean(apiKey);
  console.log(`AI 代理已启动 (DeepSeek): http://localhost:${port}`);
  if (!hasKey) {
    console.warn('未设置 DEEPSEEK_API_KEY，请在 server/.env 中配置后重启');
  }
});
