import type {
  OfficeAgentState,
  OfficeSnapshot,
} from '@ai-rpg-maker/shared';
import { stepAgentMotion, type AgentMotion, type AgentPose } from './officeAnimator.js';
import type { AvatarId } from './officeSprites.js';
import {
  loadOfficeSprites,
  velocityToDirection,
  getWalkFrameIndex,
  type OfficeSpriteSheet,
} from './officeSprites.js';
import type { LoadedFurniture } from './officeFurniture.js';

const TILE = 16;
const FLOOR_INDEX_CORRIDOR = 0;
/** Screenshot-style: planning=meeting room (carpet), development=main office (wood), qa=breakroom (tile) */
const FLOOR_INDEX_PLANNING = 4;
const FLOOR_INDEX_DEVELOPMENT = 2;
const FLOOR_INDEX_QA = 3;
const WORLD_COLS = 48;
const WORLD_ROWS = 28;

interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label: string;
  floorIndex: number;
}

interface RuntimeAgent {
  id: string;
  name: string;
  departmentId: string;
  avatarId: AvatarId;
  motion: AgentMotion;
  seed: number;
  lastDir: number;
}

/** Screenshot layout: main office left, breakroom top right, meeting bottom right */
const rooms: Record<string, Room> = {
  development: { x: 0, y: 0, w: 24, h: 28, color: '#89b4fa', label: 'Development', floorIndex: FLOOR_INDEX_DEVELOPMENT },
  qa: { x: 24, y: 0, w: 24, h: 14, color: '#f9e2af', label: 'QA', floorIndex: FLOOR_INDEX_QA },
  planning: { x: 24, y: 14, w: 24, h: 14, color: '#6c7086', label: 'Planning', floorIndex: FLOOR_INDEX_PLANNING },
};

function pickTarget(departmentId: string, state: OfficeAgentState, seed: number): AgentPose {
  const room = rooms[departmentId] ?? rooms.development;
  if (state === 'idle') {
    return { x: (room.x + room.w * 0.5) * TILE, y: (room.y + room.h - 2) * TILE };
  }
  if (state === 'typing') {
    return { x: (room.x + 2 + (seed % 8)) * TILE, y: (room.y + 2 + (seed % 4)) * TILE };
  }
  if (state === 'reviewing') {
    return { x: (room.x + room.w - 3) * TILE, y: (room.y + 2) * TILE };
  }
  if (state === 'waiting') {
    return { x: (room.x + 2) * TILE, y: (room.y + room.h - 2) * TILE };
  }
  return { x: (room.x + room.w * 0.5) * TILE, y: (room.y + room.h * 0.5) * TILE };
}

export class OfficeScene {
  private ctx: CanvasRenderingContext2D;

  private width = 0;

  private height = 0;

  private dpr = 1;

  private agents: RuntimeAgent[] = [];

  private snapshot: OfficeSnapshot = { tasks: [], agents: [], departments: [] };

  private sprites: Record<AvatarId, OfficeSpriteSheet | null> | null = null;

  private floors: (HTMLImageElement | null)[] = [];

  private furniture: LoadedFurniture[] = [];

  private frameCycle = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.resize();
  }

  setSprites(sprites: Record<AvatarId, OfficeSpriteSheet | null>): void {
    this.sprites = sprites;
  }

  setFloors(floors: (HTMLImageElement | null)[]): void {
    this.floors = floors;
  }

  setFurniture(furniture: LoadedFurniture[]): void {
    this.furniture = furniture;
  }

  resize(): void {
    const parent = this.canvas.parentElement ?? this.canvas;
    this.width = parent.clientWidth;
    this.height = parent.clientHeight;
    this.dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setSnapshot(snapshot: OfficeSnapshot): void {
    this.snapshot = snapshot;
    const byId = new Map(this.agents.map((agent) => [agent.id, agent]));
    const next: RuntimeAgent[] = [];
    for (const src of snapshot.agents) {
      const found = byId.get(src.id);
      if (found) {
        found.departmentId = src.departmentId;
        found.avatarId = (src.avatarId ?? found.avatarId ?? 'worker') as AvatarId;
        found.motion.state = src.state;
        found.motion.target = pickTarget(src.departmentId, src.state, found.seed);
        next.push(found);
      } else {
        const seed = Math.floor(Math.random() * 1000);
        const target = pickTarget(src.departmentId, src.state, seed);
        next.push({
          id: src.id,
          name: src.name,
          departmentId: src.departmentId,
          avatarId: (src.avatarId ?? 'worker') as AvatarId,
          seed,
          lastDir: 0,
          motion: { state: src.state, pose: { ...target }, target },
        });
      }
    }
    this.agents = next;
  }

  tick(): void {
    this.frameCycle += 1;
    this.clear();
    const worldW = WORLD_COLS * TILE;
    const worldH = WORLD_ROWS * TILE;
    const offsetX = Math.max(0, Math.floor((this.width - worldW) / 2));
    const offsetY = Math.max(0, Math.floor((this.height - worldH) / 2));

    this.ctx.save();
    this.ctx.translate(offsetX, offsetY);
    this.drawFloors(worldW, worldH);
    this.drawFurniture();
    this.drawRooms();

    this.agents = this.agents.map((agent) => {
      const stepped = { ...agent, motion: stepAgentMotion(agent.motion) };
      const dx = stepped.motion.target.x - stepped.motion.pose.x;
      const dy = stepped.motion.target.y - stepped.motion.pose.y;
      const dir = velocityToDirection(dx, dy);
      stepped.lastDir = Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01 ? dir : agent.lastDir;
      this.drawAgent(stepped);
      return stepped;
    });
    this.ctx.restore();
    this.drawTaskList();
  }

  private clear(): void {
    this.ctx.fillStyle = '#2a2a3a';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawFloors(worldW: number, worldH: number): void {
    const baseFloor = this.floors[FLOOR_INDEX_CORRIDOR];
    if (baseFloor) {
      this.ctx.imageSmoothingEnabled = false;
      for (let col = 0; col < WORLD_COLS; col++) {
        for (let row = 0; row < WORLD_ROWS; row++) {
          this.ctx.drawImage(baseFloor, col * TILE, row * TILE, TILE, TILE);
        }
      }
    } else {
      this.ctx.fillStyle = '#1e1e2e';
      this.ctx.fillRect(0, 0, worldW, worldH);
    }
    for (const room of Object.values(rooms)) {
      const img = this.floors[room.floorIndex] ?? this.floors[FLOOR_INDEX_CORRIDOR];
      if (img) {
        for (let col = room.x; col < room.x + room.w; col++) {
          for (let row = room.y; row < room.y + room.h; row++) {
            this.ctx.drawImage(img, col * TILE, row * TILE, TILE, TILE);
          }
        }
      }
    }
  }

  private drawFurniture(): void {
    this.ctx.imageSmoothingEnabled = false;
    for (const { image, item } of this.furniture) {
      const drawY = item.anchorBottom ? item.y - item.h : item.y;
      this.ctx.drawImage(image, item.x, drawY, item.w, item.h);
    }
  }

  private drawRooms(): void {
    for (const room of Object.values(rooms)) {
      const x = room.x * TILE;
      const y = room.y * TILE;
      const w = room.w * TILE;
      const h = room.h * TILE;
      this.ctx.strokeStyle = room.color;
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(x, y, w, h);
      this.ctx.fillStyle = '#cdd6f4';
      this.ctx.font = '12px sans-serif';
      this.ctx.fillText(room.label, x + 8, y + 16);
    }
  }

  private drawAgent(agent: RuntimeAgent): void {
    const { x, y } = agent.motion.pose;
    const sheet = this.sprites?.[agent.avatarId];

    if (sheet) {
      const row = agent.lastDir;
      const frameIdx = getWalkFrameIndex(row, Math.floor(this.frameCycle / 8));
      const col = frameIdx % sheet.cols;
      const r = Math.floor(frameIdx / sheet.cols);
      const sx = col * sheet.frameW;
      const sy = r * sheet.frameH;
      const drawW = 80;
      const drawH = 80;
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(
        sheet.image,
        sx, sy, sheet.frameW, sheet.frameH,
        x - drawW / 2, y - drawH, drawW, drawH,
      );
    } else {
      const colors: Record<OfficeAgentState, string> = {
        idle: '#a6e3a1',
        walking: '#89b4fa',
        typing: '#f38ba8',
        waiting: '#fab387',
        reviewing: '#f9e2af',
      };
      const paletteByAvatar = {
        worker: { skin: '#f5cba7', hair: '#8d6e63', cloth: '#81c784' },
        warrior: { skin: '#f5cba7', hair: '#5d4037', cloth: '#64b5f6' },
        archer: { skin: '#f5cba7', hair: '#6d4c41', cloth: '#aed581' },
      };
      const palette = paletteByAvatar[agent.avatarId];
      this.ctx.fillStyle = colors[agent.motion.state];
      this.ctx.globalAlpha = 0.2;
      this.ctx.fillRect(x - 9, y - 13, 18, 16);
      this.ctx.globalAlpha = 1;
      this.ctx.fillStyle = palette.hair;
      this.ctx.fillRect(x - 5, y - 12, 10, 4);
      this.ctx.fillStyle = palette.skin;
      this.ctx.fillRect(x - 5, y - 8, 10, 6);
      this.ctx.fillStyle = palette.cloth;
      this.ctx.fillRect(x - 5, y - 2, 10, 8);
    }
    this.ctx.fillStyle = '#cdd6f4';
    this.ctx.font = '10px sans-serif';
    this.ctx.fillText(agent.name, x - 12, y + 14);
  }

  private drawTaskList(): void {
    const panelW = 180;
    const panelX = this.width - panelW - 10;
    const panelH = Math.min(this.height - 24, 230);
    const panelY = this.height - panelH - 10;
    this.ctx.fillStyle = 'rgba(17, 17, 27, 0.92)';
    this.ctx.fillRect(panelX, panelY, panelW, panelH);
    this.ctx.strokeStyle = '#313244';
    this.ctx.strokeRect(panelX, panelY, panelW, panelH);
    this.ctx.fillStyle = '#cdd6f4';
    this.ctx.font = '12px sans-serif';
    this.ctx.fillText('Office Tasks', panelX + 10, panelY + 18);
    const statusShort: Record<string, string> = {
      planned: 'plan', in_progress: 'doing', review: 'review', done: 'done', blocked: 'block',
    };
    this.snapshot.tasks.slice(0, 10).forEach((task, index) => {
      const y = panelY + 40 + index * 22;
      this.ctx.fillStyle = '#bac2de';
      this.ctx.fillText(task.title.slice(0, 14), panelX + 10, y);
      this.ctx.fillStyle = '#89b4fa';
      const status = statusShort[task.status] ?? task.status.slice(0, 6);
      this.ctx.fillText(status, panelX + panelW - 50, y);
    });
  }
}

