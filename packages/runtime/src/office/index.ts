import type { OfficeSnapshot } from '@ai-rpg-maker/shared';
import { OfficeScene } from './OfficeScene.js';
import { loadOfficeSprites } from './officeSprites.js';
import { loadOfficeFloors } from './officeTiles.js';
import { loadOfficeFurniture } from './officeFurniture.js';

const IMPORTED_PROJECT_KEY = 'aiRpgRuntime_importedProject';

function parseSnapshot(raw: unknown): OfficeSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as OfficeSnapshot;
  if (!Array.isArray(data.tasks) || !Array.isArray(data.agents) || !Array.isArray(data.departments)) {
    return null;
  }
  return data;
}

function ensureCanvas(): HTMLCanvasElement {
  const existing = document.getElementById('game-canvas');
  if (existing instanceof HTMLCanvasElement) {
    return existing;
  }
  const canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  const container = document.getElementById('game-container') ?? document.body;
  container.innerHTML = '';
  const backLink = document.createElement('a');
  backLink.href = location.pathname;
  backLink.textContent = '← Map';
  backLink.style.cssText = 'position:absolute;top:16px;right:16px;z-index:200;padding:6px 10px;font-size:12px;background:rgba(100,116,139,0.9);color:#fff;border-radius:4px;text-decoration:none;';
  container.appendChild(canvas);
  container.appendChild(backLink);
  return canvas;
}

export async function startOfficeMode(): Promise<void> {
  const canvas = ensureCanvas();
  const scene = new OfficeScene(canvas);

  const [spritesRes, floorsRes, furnitureRes] = await Promise.allSettled([
    loadOfficeSprites(),
    loadOfficeFloors(),
    loadOfficeFurniture(),
  ]);
  if (spritesRes.status === 'fulfilled') scene.setSprites(spritesRes.value);
  else console.warn('[Office] Sprite load failed:', spritesRes.reason);
  if (floorsRes.status === 'fulfilled') scene.setFloors(floorsRes.value);
  else console.warn('[Office] Floor load failed:', floorsRes.reason);
  if (furnitureRes.status === 'fulfilled') scene.setFurniture(furnitureRes.value);
  else console.warn('[Office] Furniture load failed:', furnitureRes.reason);

  const bootstrapRaw = typeof sessionStorage !== 'undefined'
    ? sessionStorage.getItem(IMPORTED_PROJECT_KEY)
    : null;

  if (bootstrapRaw) {
    try {
      const parsed = JSON.parse(bootstrapRaw);
      const maybeSnapshot = parseSnapshot(parsed);
      if (maybeSnapshot) scene.setSnapshot(maybeSnapshot);
    } catch {
      // Ignore invalid persisted preview payload.
    }
  } else {
    const demoSnapshot: OfficeSnapshot = {
      tasks: [
        { id: 't1', title: 'Demo Task', status: 'in_progress', departmentId: 'development', assigneeId: 'a1', createdAt: Date.now(), updatedAt: Date.now() },
      ],
      agents: [
        { id: 'a1', name: 'Sage', departmentId: 'development', state: 'typing', avatarId: 'worker' },
        { id: 'a2', name: 'Nova', departmentId: 'qa', state: 'idle', avatarId: 'warrior' },
        { id: 'a3', name: 'Lint', departmentId: 'planning', state: 'reviewing', avatarId: 'archer' },
      ],
      departments: [
        { id: 'planning', name: 'Planning' },
        { id: 'development', name: 'Development' },
        { id: 'qa', name: 'QA' },
      ],
    };
    scene.setSnapshot(demoSnapshot);
  }

  window.addEventListener('resize', () => scene.resize());
  window.addEventListener('message', (event) => {
    const data = event.data ?? {};
    if (data.type === 'office/load_state') {
      const maybeSnapshot = parseSnapshot(data.snapshot);
      if (maybeSnapshot) scene.setSnapshot(maybeSnapshot);
      return;
    }
    if (data.type === 'office/event') {
      // Reserved for granular event-sync. MVP uses full snapshots.
      // Keep listener so editor can already emit event packets.
    }
  });

  function loop() {
    scene.tick();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.parent?.postMessage({ type: 'office_preview_ready' }, '*');
}

