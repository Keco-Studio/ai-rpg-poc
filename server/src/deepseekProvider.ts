/**
 * DeepSeek AI Provider
 *
 * Calls the DeepSeek OpenAI-compatible Chat Completions API
 * and expects the returned `content` to be a PatchV1 JSON string.
 *
 * API 文档: https://platform.deepseek.com/api-docs/
 * 模型: deepseek-chat (标准), deepseek-reasoner (思考模式)
 */

import type { AIProvider, AIInput, AIRawResponse } from '@ai-rpg-maker/shared';
import { createProviderError } from '@ai-rpg-maker/shared';

export interface DeepSeekProviderConfig {
  /** DeepSeek API key (required) */
  apiKey: string;
  /** Model name, defaults to deepseek-chat */
  model?: string;
  /** API endpoint */
  endpoint?: string;
  /** Sampling temperature 0–1, default 0.1 for stable JSON outputs */
  temperature?: number;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Max chars for user prompt. Default 80k ≈ 20k tokens (DeepSeek supports 128K context) */
  maxUserPromptChars?: number;
}

const DEFAULT_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';

const DEFAULT_MAX_USER_PROMPT_CHARS = 80_000;

function sanitizePrompt(value: unknown, fallback: string): string {
  if (value == null) return fallback;
  const s = String(value).trim();
  return s.length > 0 ? s : fallback;
}

function truncateUserPrompt(prompt: string, maxChars: number): string {
  if (prompt.length <= maxChars) return prompt;
  const head = prompt.slice(0, Math.floor(maxChars * 0.7));
  const tail = prompt.slice(-Math.floor(maxChars * 0.2));
  return `${head}\n\n[... 中间内容已截断以符合 API 长度限制 ...]\n\n${tail}`;
}

export function createDeepSeekProvider(config: DeepSeekProviderConfig): AIProvider {
  const apiKey = config.apiKey?.trim();
  const endpoint = config.endpoint ?? DEFAULT_ENDPOINT;
  const model = config.model ?? 'deepseek-chat';
  const temperature = config.temperature ?? 0.1;
  const timeout = config.timeout ?? 60000;
  const maxUserPromptChars = config.maxUserPromptChars ?? DEFAULT_MAX_USER_PROMPT_CHARS;

  return {
    name: 'deepseek',
    version: '1.0.0',
    modelId: model,
    async proposePatch(input: AIInput): Promise<AIRawResponse> {
      if (!apiKey) {
        return createProviderError(
          'auth_error',
          '未配置 DEEPSEEK_API_KEY，请在 server/.env 中设置',
        );
      }

      const systemPrompt = sanitizePrompt(
        input.systemPrompt,
        'You are a game project assistant. Output only valid PatchV1 JSON.',
      );
      let userPrompt = sanitizePrompt(
        input.userPrompt,
        'Generate an empty patch with ops: [].',
      );
      userPrompt = truncateUserPrompt(userPrompt, maxUserPromptChars);

      const messages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: userPrompt },
      ];

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature,
            max_tokens: 8192,
            messages,
          }),
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const text = await res.text();
          return createProviderError(
            'provider_error',
            `DeepSeek API HTTP ${res.status}: ${text.slice(0, 200)}`,
          );
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };

        if (data.error?.message) {
          return createProviderError(
            'provider_error',
            `DeepSeek 返回错误: ${data.error.message}`,
          );
        }

        const content = data.choices?.[0]?.message?.content?.trim();

        if (content == null || content === '') {
          return createProviderError(
            'provider_error',
            'DeepSeek 返回内容为空，请检查模型是否按要求输出 PatchV1 JSON',
          );
        }

        return {
          success: true,
          rawText: content,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('abort')) {
          return createProviderError('timeout_error', `请求超时（${timeout}ms）`);
        }
        return createProviderError('network_error', msg);
      }
    },
  };
}
