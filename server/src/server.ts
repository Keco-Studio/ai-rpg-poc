/**
 * Qwen proxy HTTP service
 *
 * Receives AIInput from the editor, calls the Qwen API,
 * and returns an AIRawResponse.
 * This keeps the API key on the server side and out of the frontend.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createQwenProvider } from './qwenProvider.js';
import type { AIInput } from '@ai-rpg-maker/shared';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

const apiKey = process.env.QWEN_API_KEY ?? '';
const qwenProvider = createQwenProvider({
  apiKey,
  model: process.env.QWEN_MODEL ?? 'qwen-plus',
  temperature: 0.1,
  timeout: 60000,
});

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

  const result = await qwenProvider.proposePatch(input);
  res.json(result);
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, provider: 'qwen' });
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const hasKey = Boolean(apiKey);
  console.log(`千问代理已启动: http://localhost:${port}`);
  if (!hasKey) {
    console.warn('未设置 QWEN_API_KEY，请在 server/.env 中配置后重启');
  }
});
