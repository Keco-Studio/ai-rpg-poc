/**
 * AI RPG Maker - Runtime Entry Point
 *
 * Initializes the game engine, loads the demo project, compiles the map scene,
 * and starts the game loop.
 */

import { createEngine } from './game/createEngine.js';
import { loadProject, loadProjectFromData, loadTilesetImage, sliceTileset } from './loader/loadAssets.js';
import { compileMapScene } from './compiler/compileMapScene.js';
import { loadBattleCharacterSheets } from './battle/characterSheets.js';
import { DebugOverlay } from './ui/debugOverlay.js';
import { startOfficeMode } from './office/index.js';

/** Default project path (relative to Vite public/dev server root) */
const DEFAULT_PROJECT_URL = '/examples/demo-project/project.json';
const DEFAULT_ASSETS_BASE = '/examples/demo-project';

/**
 * Read project URL from ?project= query parameter.
 * Assets base is derived from the project URL's directory.
 *
 * Examples:
 *   ?project=/projects/my-project.json  → assets from /projects/
 *   (no param)                          → default demo project
 */
function resolveProjectPaths(): { projectUrl: string; assetsBase: string } {
  const params = new URLSearchParams(window.location.search);
  const projectParam = params.get('project');
  if (projectParam) {
    const assetsBase = projectParam.substring(0, projectParam.lastIndexOf('/')) || '.';
    return { projectUrl: projectParam, assetsBase };
  }
  return { projectUrl: DEFAULT_PROJECT_URL, assetsBase: DEFAULT_ASSETS_BASE };
}

const IMPORTED_PROJECT_KEY = 'aiRpgRuntime_importedProject';

async function main(): Promise<void> {
  console.log('[RPG Runtime] Starting...');

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'office') {
      await startOfficeMode();
      console.log('[RPG Runtime] Office mode running.');
      return;
    }

    // Step 1: Load and validate project (from import or URL)
    let project: Awaited<ReturnType<typeof loadProject>>;
    let assetsBase: string;

    const importedJson = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(IMPORTED_PROJECT_KEY) : null;
    if (importedJson) {
      const data = JSON.parse(importedJson);
      project = loadProjectFromData(data);
      assetsBase = DEFAULT_ASSETS_BASE;
      console.log(`[RPG Runtime] Loaded imported project: "${project.metadata.name}"`);
    } else {
      const { projectUrl, assetsBase: base } = resolveProjectPaths();
      assetsBase = base;
      console.log(`[RPG Runtime] Loading project from: ${projectUrl}`);
      project = await loadProject(projectUrl);
      console.log(`[RPG Runtime] Project loaded: "${project.metadata.name}"`);
    }

    // Step 2: Create engine with pixel-crisp settings
    const tileSize = project.config.tileSize;
    const viewportWidth = project.config.viewportSize.width * tileSize;
    const viewportHeight = project.config.viewportSize.height * tileSize;

    const engine = createEngine({
      canvasElementId: 'game-canvas',
      width: viewportWidth,
      height: viewportHeight,
    });

    // Step 3: Load tileset images
    const startingMap = project.maps[project.config.startingMap];
    if (!startingMap) {
      throw new Error(`Starting map '${project.config.startingMap}' not found`);
    }

    const tileset = project.tilesets[startingMap.tilesetId];
    if (!tileset) {
      throw new Error(`Tileset '${startingMap.tilesetId}' not found`);
    }

    console.log(`[RPG Runtime] Loading tileset: ${tileset.name}...`);
    const tilesetImage = await loadTilesetImage(tileset, assetsBase);
    const spriteSheet = sliceTileset(tilesetImage, tileset);

    let battleSheets: Awaited<ReturnType<typeof loadBattleCharacterSheets>> | null = null;
    try {
      battleSheets = await loadBattleCharacterSheets();
      console.log('[RPG Runtime] Battle character sheets loaded (Warrior / Archer).');
    } catch (e) {
      console.warn('[RPG Runtime] Battle sheets unavailable (place PNGs under repo /characters):', e);
    }

    // Step 4: Create debug overlay
    const debugOverlay = new DebugOverlay();

    // Step 5: Compile map scene
    console.log(`[RPG Runtime] Compiling map: ${startingMap.name}...`);
    const scene = compileMapScene(
      engine,
      startingMap,
      project,
      spriteSheet,
      tileSize,
      debugOverlay,
      battleSheets,
    );

    // Step 6: Add scene and start game
    engine.addScene('main', scene);
    engine.goToScene('main');

    console.log('[RPG Runtime] Starting game engine...');
    await engine.start();
    console.log('[RPG Runtime] Game running!');
  } catch (error) {
    console.error('[RPG Runtime] Failed to start:', error);
    showFatalError(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Shows a fatal error message when the game fails to start.
 */
function showFatalError(message: string): void {
  const overlay = document.getElementById('error-overlay');
  const errorList = document.getElementById('error-list');
  if (overlay && errorList) {
    errorList.innerHTML = `
      <div class="error-item">
        <div class="error-code">[FATAL]</div>
        <div>${message}</div>
      </div>
    `;
    overlay.style.display = 'block';
  }
}

// Start the application
main();
