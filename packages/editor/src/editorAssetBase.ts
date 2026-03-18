/**
 * Base URL for resolving project `imagePath` in the editor dev server.
 * Served by `demoProjectStaticPlugin` in vite.config (examples/demo-project).
 */
export const EDITOR_PROJECT_ASSET_BASE =
  (import.meta as { env?: { VITE_PROJECT_ASSET_BASE?: string } }).env
    ?.VITE_PROJECT_ASSET_BASE ?? '/demo-project';

export function tilesetImageUrl(imagePath: string): string {
  const p = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
  return `${EDITOR_PROJECT_ASSET_BASE}/${p}`;
}
