/**
 * EditorShell — Top-level layout component
 *
 * Layout: ToolBar (top), ProjectBrowser (left sidebar), MapViewport (center),
 * TilesetPalette (bottom), panels for HistoryPanel and AiPanel (right).
 * Wraps children in EditorProvider context. Loads demo project on mount.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EditorShellProps } from './types.js';
import { EditorProvider, useEditorStore } from '../hooks/useEditorStore.js';
import { ToolBar } from './ToolBar.js';
import { TilesetPalette } from './TilesetPalette.js';
import { MapViewport } from './MapViewport.js';
import { ProjectBrowser } from './ProjectBrowser.js';
import { HistoryPanel } from './HistoryPanel.js';
import { AiPanel } from './ai/AiPanel.js';
import { ConflictModal } from './ConflictModal.js';
import { OfficeSimPanel } from './office/OfficeSimPanel.js';
import { useTransaction } from '../hooks/useTransaction.js';
import { OfficeSimStore } from '../state/officeSimStore.js';
import type { ToolType, CellChange } from '../state/types.js';
import type {
  PatchOp,
  AIProvider,
  ProposedPatchResult,
  ConflictDetectionResult,
  ConflictResolution,
  OfficeSnapshot,
  OfficeTaskStatus,
  OfficeEvent,
} from '@ai-rpg-maker/shared';
import { applyPatch, buildConflictHunks } from '@ai-rpg-maker/shared';
import type { HistoryPanelEntry } from './types.js';

function EditorShellInner({ aiProvider }: { aiProvider: AIProvider }) {
  const { state, dispatch } = useEditorStore();
  const {
    beginTransaction,
    addCells,
    addOps,
    commitTransaction,
    cancelTransaction,
    historyStack,
  } = useTransaction(state, dispatch);

  const [conflictData, setConflictData] = React.useState<ConflictDetectionResult | null>(null);
  const [activeView, setActiveView] = useState<'editor' | 'office'>('editor');
  const officeStoreRef = useRef<OfficeSimStore | null>(null);
  if (!officeStoreRef.current) {
    officeStoreRef.current = new OfficeSimStore();
  }
  const [officeSnapshot, setOfficeSnapshot] = useState<OfficeSnapshot>(
    officeStoreRef.current.getSnapshot(),
  );
  const [lastOfficeEvent, setLastOfficeEvent] = useState<OfficeEvent | null>(null);

  // Ref for placementOverride so click handler gets latest value (avoids stale closure before re-render).
  const placementOverrideRef = useRef<{ visualId?: 'tileset' | 'warriorBlue' | 'archerGreen'; battleProfile?: { maxHp: number; atk: number; def: number } } | null>(null);
  placementOverrideRef.current = state.placementOverride;

  // Ref for selectedEntityDefId — avoids stale closure when user selects entity then immediately clicks map
  // (React may not have re-rendered yet, so options.selectedEntityDefId would still be the previous value).
  const selectedEntityDefIdRef = useRef<string | null>(null);
  selectedEntityDefIdRef.current = state.selectedEntityDefId;

  // Current map and tileset
  const activeMap = state.activeMapId
    ? state.project.maps[state.activeMapId]
    : null;
  const activeTileset = activeMap
    ? state.project.tilesets[activeMap.tilesetId]
    : null;

  // Undo/redo
  const canUndo = historyStack.canUndo();
  const canRedo = historyStack.canRedo();

  const handleUndo = useCallback(() => {
    if (!historyStack.canUndo()) return;
    const result = historyStack.undo(state.project);
    if (result) {
      dispatch({ type: 'UNDO', result });
    }
  }, [historyStack, state.project, dispatch]);

  const handleRedo = useCallback(() => {
    if (!historyStack.canRedo()) return;
    const result = historyStack.redo(state.project);
    if (result) {
      dispatch({ type: 'REDO', result });
    }
  }, [historyStack, state.project, dispatch]);

  // Tool selection — auto-select first entity def when switching to entity tool
  const handleSelectTool = useCallback(
    (tool: ToolType) => {
      dispatch({ type: 'SET_TOOL', tool });
      if (tool === 'entity' && !state.selectedEntityDefId) {
        const defIds = Object.keys(state.project.entityDefs);
        if (defIds.length > 0) {
          placementOverrideRef.current = null;
          selectedEntityDefIdRef.current = defIds[0];
          dispatch({ type: 'SET_ENTITY_DEF', entityDefId: defIds[0] });
        }
      }
    },
    [dispatch, state.selectedEntityDefId, state.project.entityDefs],
  );

  // Download project JSON
  const handleDownloadProject = useCallback(() => {
    const json = JSON.stringify(state.project, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `project-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state.project]);

  // Load project JSON
  const handleLoadProject = useCallback(
    (json: string) => {
      try {
        const project = JSON.parse(json);
        dispatch({ type: 'SET_PROJECT', project });
        // Auto-select first map
        const mapIds = Object.keys(project.maps);
        if (mapIds.length > 0) {
          dispatch({ type: 'SET_ACTIVE_MAP', mapId: mapIds[0] });
        }
      } catch (err) {
        console.error('[EditorShell] Failed to load project JSON:', err);
      }
    },
    [dispatch],
  );

  // Tile selection
  const handleSelectTile = useCallback(
    (tileId: number) => dispatch({ type: 'SET_TILE', tileId }),
    [dispatch],
  );

  // Map selection
  const handleSelectMap = useCallback(
    (mapId: string) => dispatch({ type: 'SET_ACTIVE_MAP', mapId }),
    [dispatch],
  );

  // Entity def selection — clear placement override when switching entity def
  const handleSelectEntityDef = useCallback(
    (entityDefId: string) => {
      placementOverrideRef.current = null;
      selectedEntityDefIdRef.current = entityDefId;
      dispatch({ type: 'SET_ENTITY_DEF', entityDefId });
    },
    [dispatch],
  );

  // Entity def updates (visualId, battleProfile) — when NOT entity tool
  const handleUpdateEntityDef = useCallback(
    (
      entityDefId: string,
      updates: Partial<{
        visualId?: 'warriorBlue' | 'archerGreen';
        battleProfile: { maxHp: number; atk: number; def: number };
      }>,
    ) => {
      dispatch({ type: 'UPDATE_ENTITY_DEF', entityDefId, updates });
    },
    [dispatch],
  );

  // Placement override — when entity tool, only affects next placement
  const handleSetPlacementOverride = useCallback(
    (override: { visualId?: 'tileset' | 'warriorBlue' | 'archerGreen'; battleProfile?: { maxHp: number; atk: number; def: number } } | null) => {
      placementOverrideRef.current = override;
      dispatch({ type: 'SET_PLACEMENT_OVERRIDE', override });
    },
    [dispatch],
  );

  // Getter for placement override — called at placement time to avoid stale closure
  const getPlacementOverride = useCallback(
    () => placementOverrideRef.current ?? state.placementOverride,
    [state.placementOverride],
  );

  // Getter for selected entity def — called at placement time to avoid stale closure
  const getSelectedEntityDefId = useCallback(
    () => selectedEntityDefIdRef.current ?? state.selectedEntityDefId,
    [state.selectedEntityDefId],
  );

  // Transaction callbacks for MapViewport
  const handleBeginTransaction = useCallback(() => {
    if (state.activeMapId) {
      beginTransaction(
        state.activeTool,
        state.activeMapId,
        state.activeLayerId,
      );
    }
  }, [beginTransaction, state.activeTool, state.activeMapId, state.activeLayerId]);

  const handleAddCells = useCallback(
    (cells: CellChange[]) => addCells(cells),
    [addCells],
  );

  const handleAddOps = useCallback(
    (ops: PatchOp[]) => addOps(ops),
    [addOps],
  );

  const handleCommitTransaction = useCallback(
    (pendingCells?: CellChange[], pendingOps?: PatchOp[]) => commitTransaction(pendingCells, pendingOps),
    [commitTransaction],
  );

  const handleCancelTransaction = useCallback(
    () => cancelTransaction(),
    [cancelTransaction],
  );

  // AI Panel apply handler
  const handleAiApply = useCallback(
    (proposalResult: ProposedPatchResult) => {
      if (!proposalResult.patch) return;
      const result = applyPatch(state.project, proposalResult.patch);
      const conflictHunks = buildConflictHunks(result.project, proposalResult.patch);

      // Also push to history stack
      historyStack.applyAndPush(state.project, proposalResult.patch);

      dispatch({
        type: 'APPLY_PATCH',
        result,
        meta: {
          origin: 'ai',
          summary: `AI: ${proposalResult.message || 'Applied AI patch'}`,
          timestamp: Date.now(),
          conflictHunks,
        },
      });
    },
    [state.project, historyStack, dispatch],
  );

  // Conflict resolution handler
  const handleConflictResolve = useCallback(
    (resolution: ConflictResolution) => {
      setConflictData(null);
      if (resolution === 'cancel') return;
      if (resolution === 'force') {
        const result = historyStack.undo(state.project);
        if (result) dispatch({ type: 'FORCE_UNDO', result });
      }
      // partial undo is handled in Phase 6
    },
    [historyStack, state.project, dispatch],
  );

  // History panel entries
  const historyEntries: HistoryPanelEntry[] = useMemo(() => {
    return state.historyMeta.map((meta, i) => ({
      summary: meta.summary,
      timestamp: meta.timestamp,
      origin: meta.origin,
      isUndone: i >= state.historyMeta.length - state.undoneCount,
    }));
  }, [state.historyMeta, state.undoneCount]);

  useEffect(() => {
    if (!officeStoreRef.current) return;
    const unsubscribe = officeStoreRef.current.subscribe((event, snapshot) => {
      setLastOfficeEvent(event);
      setOfficeSnapshot(snapshot);
    });
    officeStoreRef.current.load();
    setOfficeSnapshot(officeStoreRef.current.getSnapshot());
    return unsubscribe;
  }, []);

  const handleCreateOfficeTask = useCallback(
    (input: {
      title: string;
      description?: string;
      assigneeId: string;
      departmentId: 'planning' | 'development' | 'qa';
    }) => {
      officeStoreRef.current?.createTask(input);
    },
    [],
  );

  const handleUpdateOfficeTaskStatus = useCallback(
    (taskId: string, nextStatus: OfficeTaskStatus) => {
      officeStoreRef.current?.updateTaskStatus(taskId, nextStatus);
    },
    [],
  );

  const handleAssignOfficeTask = useCallback(
    (taskId: string, assigneeId: string) => {
      officeStoreRef.current?.assignTask(taskId, assigneeId);
    },
    [],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }} data-testid="editor-shell">
      {/* Toolbar */}
      <ToolBar
        activeTool={state.activeTool}
        onSelectTool={handleSelectTool}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onDownloadProject={handleDownloadProject}
        onLoadProject={handleLoadProject}
      />
      <div
        style={{
          display: 'flex',
          gap: 8,
          padding: '8px 12px',
          background: '#181825',
          borderBottom: '1px solid #313244',
        }}
      >
        <button
          onClick={() => setActiveView('editor')}
          style={{
            border: '1px solid #313244',
            background: activeView === 'editor' ? '#89b4fa' : '#1e1e2e',
            color: activeView === 'editor' ? '#11111b' : '#cdd6f4',
            borderRadius: 4,
            padding: '4px 8px',
            cursor: 'pointer',
          }}
        >
          Editor
        </button>
        <button
          onClick={() => setActiveView('office')}
          style={{
            border: '1px solid #313244',
            background: activeView === 'office' ? '#a6e3a1' : '#1e1e2e',
            color: activeView === 'office' ? '#11111b' : '#cdd6f4',
            borderRadius: 4,
            padding: '4px 8px',
            cursor: 'pointer',
          }}
        >
          Office
        </button>
      </div>

      {/* Main content */}
      {activeView === 'office' ? (
        <OfficeSimPanel
          snapshot={officeSnapshot}
          lastEvent={lastOfficeEvent}
          onCreateTask={handleCreateOfficeTask}
          onUpdateTaskStatus={handleUpdateOfficeTaskStatus}
          onAssignTask={handleAssignOfficeTask}
        />
      ) : (
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left sidebar - Project Browser */}
        <ProjectBrowser
          project={state.project}
          activeMapId={state.activeMapId}
          selectedEntityDefId={state.selectedEntityDefId}
          activeTool={state.activeTool}
          placementOverride={state.placementOverride}
          onSelectMap={handleSelectMap}
          onSelectEntityDef={handleSelectEntityDef}
          onUpdateEntityDef={handleUpdateEntityDef}
          onSetPlacementOverride={handleSetPlacementOverride}
        />

        {/* Center - Map Viewport */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {activeMap && activeTileset ? (
            <MapViewport
              map={activeMap}
              tileset={activeTileset}
              activeTool={state.activeTool}
              selectedTileId={state.selectedTileId}
              activeLayerId={state.activeLayerId}
              selectedEntityDefId={state.selectedEntityDefId}
              selectedEntityDefIdRef={selectedEntityDefIdRef}
              getSelectedEntityDefId={getSelectedEntityDefId}
              entityDefs={state.project.entityDefs}
              placementOverride={state.placementOverride}
              placementOverrideRef={placementOverrideRef}
              getPlacementOverride={getPlacementOverride}
              onTransactionCommit={() => {}}
              onOpsCommit={() => {}}
              onBeginTransaction={handleBeginTransaction}
              onAddCells={handleAddCells}
              onAddOps={handleAddOps}
              onCommitTransaction={handleCommitTransaction}
              onCancelTransaction={handleCancelTransaction}
            />
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#6c7086',
              }}
            >
              No map selected
            </div>
          )}

          {/* Bottom - Tileset Palette */}
          {activeTileset && (
            <TilesetPalette
              tileset={activeTileset}
              selectedTileId={state.selectedTileId}
              onSelectTile={handleSelectTile}
            />
          )}
        </div>

        {/* Right sidebar - Panels */}
        <div
          style={{
            width: 280,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            borderLeft: '1px solid #313244',
            background: '#1e1e2e',
            overflow: 'hidden',
          }}
        >
          <HistoryPanel
            entries={historyEntries}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />

          <AiPanel
            project={state.project}
            provider={aiProvider}
            onApply={handleAiApply}
          />
        </div>
      </div>
      )}

      {/* Conflict Modal */}
      {conflictData && (
        <ConflictModal
          conflicts={conflictData}
          onResolve={handleConflictResolve}
        />
      )}
    </div>
  );
}

/**
 * EditorShell — Top-level component with context provider
 */
export function EditorShell({ initialProject, aiProvider }: EditorShellProps) {
  return (
    <EditorProvider initialProject={initialProject}>
      <EditorShellInner aiProvider={aiProvider} />
    </EditorProvider>
  );
}
