import React from 'react';
import { createRoot } from 'react-dom/client';
import { EditorShell } from './components/EditorShell.js';
import { createDemoProject } from './demoProject.js';
import { MockProvider } from '@ai-rpg-maker/shared';
import type { AIRawResponse } from '@ai-rpg-maker/shared';
import { createQwenHttpProvider } from './qwenHttpProvider.js';

const demoProject = createDemoProject();

// 使用千问代理：有 VITE_QWEN_SERVER_URL 或默认 http://localhost:8787 时走真实 AI
// 否则使用 Mock（无 server 时也能玩编辑器）
const qwenServerUrl =
  (import.meta as unknown as { env?: { VITE_QWEN_SERVER_URL?: string } }).env
    ?.VITE_QWEN_SERVER_URL ?? 'http://localhost:8788';
const useQwen = true; // 改为 false 可切回纯 Mock

const aiProvider = useQwen
  ? createQwenHttpProvider(qwenServerUrl)
  : (() => {
      const validPatchJson = JSON.stringify({
        patchVersion: 1,
        patchId: 'mock-patch-1',
        baseSchemaVersion: 1,
        ops: [],
      });
      return new MockProvider({
        responses: [{ success: true, rawText: validPatchJson }],
      });
    })();

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <EditorShell initialProject={demoProject} aiProvider={aiProvider} />
  </React.StrictMode>,
);
