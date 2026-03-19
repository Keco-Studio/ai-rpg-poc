/**
 * Qwen AI Provider
 *
 * Calls the Alibaba DashScope-compatible Chat Completions API
 * and expects the returned `content` to be a PatchV1 JSON string.
 *
 * DashScope 要求：messages 非空，最后一条必须是 user；仅首条可为 system。
 * "messages parameter length invalid" 常因 content 为空或总输入超限导致。
 */

import type { AIProvider, AIInput, AIRawResponse } from '@ai-rpg-maker/shared';
import { createProviderError } from '@ai-rpg-maker/shared';

export interface QwenProviderConfig {
  /** Alibaba Bailian / DashScope API key (required) */
  apiKey: string;
  /** Model name, defaults to qwen-plus */
  model?: string;
  /** Compatible API endpoint */
  endpoint?: string;
  /** Sampling temperature 0–1, default 0.1 for stable JSON outputs */
  temperature?: number;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Max chars for user prompt (project summary + request). ~4 chars/token. Default 80k ≈ 20k tokens */
  maxUserPromptChars?: number;
}

const DEFAULT_ENDPOINT =
  'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

/** ~4 chars per token; 80k chars ≈ 20k tokens, safe for qwen-plus (30k) and qwen3-max */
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

export function createQwenProvider(config: QwenProviderConfig): AIProvider {
  const apiKey = config.apiKey?.trim();
  const endpoint = config.endpoint ?? DEFAULT_ENDPOINT;
  const model = config.model ?? 'qwen-plus';
  const temperature = config.temperature ?? 0.1;
  const timeout = config.timeout ?? 60000;
  const maxUserPromptChars = config.maxUserPromptChars ?? DEFAULT_MAX_USER_PROMPT_CHARS;

  return {
    name: 'qwen',
    version: '1.0.0',
    modelId: model,
    async proposePatch(input: AIInput): Promise<AIRawResponse> {
      if (!apiKey) {
        return createProviderError(
          'auth_error',
          '未配置 QWEN_API_KEY，请在 server/.env 中设置',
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
            `千问 API HTTP ${res.status}: ${text.slice(0, 200)}`,
          );
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };

        if (data.error?.message) {
          return createProviderError(
            'provider_error',
            `千问返回错误: ${data.error.message}`,
          );
        }

        const content =
          data.choices?.[0]?.message?.content?.trim();

        if (content == null || content === '') {
          return createProviderError(
            'provider_error',
            '千问返回内容为空，请检查模型是否按要求输出 PatchV1 JSON',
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
