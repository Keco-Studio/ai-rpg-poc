/**
 * Qwen AI Provider
 *
 * Calls the Alibaba DashScope-compatible Chat Completions API
 * and expects the returned `content` to be a PatchV1 JSON string.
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
}

const DEFAULT_ENDPOINT =
  'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

export function createQwenProvider(config: QwenProviderConfig): AIProvider {
  const apiKey = config.apiKey?.trim();
  const endpoint = config.endpoint ?? DEFAULT_ENDPOINT;
  const model = config.model ?? 'qwen-plus';
  const temperature = config.temperature ?? 0.1;
  const timeout = config.timeout ?? 60000;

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
            messages: [
              { role: 'system', content: input.systemPrompt },
              { role: 'user', content: input.userPrompt },
            ],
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
