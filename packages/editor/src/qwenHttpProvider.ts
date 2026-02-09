/**
 * 千问代理 HTTP Provider
 *
 * 编辑器通过本模块请求本地千问代理服务（server），
 * 不直接携带 API Key，由 server 使用 .env 中的 QWEN_API_KEY 调用千问。
 */

import type { AIProvider, AIInput, AIRawResponse } from '@ai-rpg-maker/shared';
import { createProviderError } from '@ai-rpg-maker/shared';

/** 默认代理地址（与 server 默认端口一致） */
const DEFAULT_BASE_URL = 'http://localhost:8787';

export function createQwenHttpProvider(baseUrl: string = DEFAULT_BASE_URL): AIProvider {
  const url = baseUrl.replace(/\/$/, '');
  const proposeUrl = `${url}/api/qwen-propose`;

  return {
    name: 'qwen-http',
    version: '1.0.0',
    async proposePatch(input: AIInput): Promise<AIRawResponse> {
      try {
        const res = await fetch(proposeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });

        if (!res.ok) {
          const text = await res.text();
          return createProviderError(
            'provider_error',
            `千问代理 HTTP ${res.status}: ${text.slice(0, 200)}`,
          );
        }

        const data = (await res.json()) as AIRawResponse;
        return data;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return createProviderError(
          'network_error',
          `无法连接千问代理（${url}），请确认 server 已启动。${msg}`,
        );
      }
    },
  };
}
