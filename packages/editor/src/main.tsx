import React from 'react';
import { createRoot } from 'react-dom/client';
import { EditorShell } from './components/EditorShell.js';
import { createDemoProject } from './demoProject.js';
import { MockProvider } from '@ai-rpg-maker/shared';
import type { AIRawResponse } from '@ai-rpg-maker/shared';
import { createAiHttpProvider } from './qwenHttpProvider.js';

const demoProject = createDemoProject();

// 使用 AI 代理：VITE_AI_SERVER_URL 或 VITE_QWEN_SERVER_URL 或默认 http://localhost:8788
const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
const aiServerUrl =
  metaEnv?.VITE_AI_SERVER_URL ?? metaEnv?.VITE_QWEN_SERVER_URL ?? 'http://localhost:8788';
const useAi = true; // 改为 false 可切回纯 Mock

const aiProvider = useAi
  ? createAiHttpProvider(aiServerUrl)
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
