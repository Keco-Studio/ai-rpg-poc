# AI-RPG-POC 架构与 Battle 核心说明

## 一、项目目录结构

```
ai-rpg-poc/
├── packages/           # 核心包
│   ├── shared/        # 共享 schema、patch、验证、AI 工具
│   ├── editor/        # 可视化编辑器
│   └── runtime/       # Excalibur 游戏运行时
├── examples/          # 示例项目
│   └── demo-project/  # 默认 demo（project.json）
├── characters/        # 角色精灵图（Warrior-Blue.png, Archer-Green.png）
├── docs/              # 文档
├── specs/             # 功能规格（001~004）
├── server/            # 后端服务（如 Qwen AI）
└── scripts/           # 构建脚本
```

---

## 二、各包职责与关键文件

### 2.1 packages/shared

| 路径 | 作用 |
|------|------|
| `src/schema/types.ts` | Zod  schema：Project、EntityDef、EntityInstance、BattleProfile、GameMap 等 |
| `src/schema/validate.ts` | `validateProject()`：结构校验 + 引用完整性 + 边界检查 |
| `src/patch/types.ts` | PatchOp 类型：placeEntity、moveEntity、deleteEntity、createEntityDef 等 |
| `src/patch/apply.ts` | `applyPatch()`：将 patch 应用到 project |
| `src/ai/` | AI 编排、冲突检测、guardrails、prompt 模板 |

**EntityInstance 支持实例级覆盖**（`overrides`）：

```ts
// shared/src/schema/types.ts
overrides: z.object({
  name: z.string().optional(),
  interaction: EntityInteractionSchema.optional(),
  visualId: z.enum(['warriorBlue', 'archerGreen']).optional(),
  battleProfile: BattleProfileSchema.optional(),
}).optional(),
```

### 2.2 packages/editor

| 路径 | 作用 |
|------|------|
| `src/components/EditorShell.tsx` | 主布局、工具栏、历史、AI 面板 |
| `src/components/MapViewport.tsx` | 地图画布、缩放平移、交互 |
| `src/components/ProjectBrowser.tsx` | 地图/图块集/实体列表、EntityDefPanel |
| `src/components/EntityDefPanel.tsx` | 编辑 visualId、battleProfile；实体工具下为「仅下次放置」 |
| `src/renderers/entityRenderer.ts` | 渲染实体（优先 `overrides?.visualId ?? def.visualId`） |
| `src/hooks/useMapInteraction.ts` | 刷子/橡皮/碰撞/实体/触发器 的鼠标交互 |
| `src/adapters/patchBuilders.ts` | `buildPlaceEntityOp()` 等，支持 overrides |
| `src/state/editorStore.ts` | 状态：project、activeTool、placementOverride、transaction |

### 2.3 packages/runtime

| 路径 | 作用 |
|------|------|
| `src/index.ts` | 入口：加载 project、创建引擎、编译场景、启动 |
| `src/loader/loadAssets.ts` | `loadProject()`、`loadProjectFromData()`、`loadTilesetImage()` |
| `src/compiler/compileMapScene.ts` | 编排：tileMap、collision、entities、triggers、battleDemo |
| `src/compiler/compileEntities.ts` | EntityInstance → Excalibur Actor，支持 overrides |
| `src/battle/worldEntity.ts` | `buildWorldEntity()`：实例 + 定义 → WorldEntity |
| `src/battle/characterSheets.ts` | 加载 Warrior/Archer 精灵图 |
| `src/battle/visualConfig.ts` | `buildBattleAnimations()`、VisualId、帧索引 |
| `src/battle/battleDemo.ts` | `attachBattleDemo()`：选 NPC、调 battle-core、播放动画 |
| `src/battle/battleCoreClient.ts` | HTTP 客户端：createSession、autoSim、getSession |
| `src/battle/playBattleCoreEventsEx.ts` | 将 battle-core 事件转为 Excalibur 动画 |
| `index.html` | 运行时页面，Import JSON / Load Default / Play Demo Battle 按钮 |

---

## 三、Battle 核心逻辑

### 3.1 数据流概览

```
project.json (EntityDef + EntityInstance)
    │
    ▼
compileEntities() → WorldEntity (visualId, battleProfile)
    │
    ▼
attachBattleDemo() → window.aiRpgBattle.playDemo()
    │
    ├─ getBattleCandidates()  # 过滤：alive + visualId + battleProfile
    ├─ pickRandomPair()       # 随机选 2 个
    ├─ createBattleCoreSession()  # POST /sessions
    ├─ while (ongoing) autoSimBattleCoreSession()  # POST /auto-sim
    ├─ playBattleCoreEventsEx()   # 事件 → 动画
    └─ 败方 scene.remove + kill，胜方留在战场位置
```

### 3.2 NPC 参战条件

```ts
// battleDemo.ts
const getBattleCandidates = () =>
  npcs.filter((npc) => {
    if (npc.isKilled()) return false;
    const we = (npc as unknown as Record<string, unknown>)['worldEntity'] as WorldEntity | undefined;
    return we?.battleProfile && we?.visualId;
  });
```

- 必须：`visualId`（warriorBlue / archerGreen）
- 必须：`battleProfile`（maxHp, atk, def）
- 排除已死亡 NPC（`npc.isKilled()`）

### 3.3 WorldEntity 构建（含实例覆盖）

```ts
// worldEntity.ts
export function buildWorldEntity(instance: EntityInstance, def: EntityDef): WorldEntity {
  const visualId = (instance.overrides?.visualId ?? def.visualId) ?? null;
  const battleProfile = (instance.overrides?.battleProfile ?? def.battleProfile) ?? (visualId ? DEFAULT_BATTLE_PROFILE : null);
  return {
    instanceId: instance.instanceId,
    entityDefId: instance.entityDefId,
    name: def.name,
    tileX: instance.position.x,
    tileY: instance.position.y,
    visualId,
    battleProfile,
  };
}
```

### 3.4 后端决策（battle-core auto-sim）

```ts
// battleCoreClient.ts
export async function autoSimBattleCoreSession(payload: {
  sessionId: string;
  maxTicks?: number;
}): Promise<BattleCoreSessionState> {
  const res = await fetch(
    `${DEFAULT_BASE}/sessions/${payload.sessionId}/auto-sim`,
    { method: 'POST', body: JSON.stringify({ maxTicks: payload.maxTicks ?? 1 }) },
  );
  return res.json();
}
```

- 默认：`http://localhost:8088/api/battle-core`
- 决策：策略模板（steady_trade、aggressive_finish、kite_and_cast 等）+ 技能选择
- 动作：basic_attack、cast_skill、defend、dash、dodge、flee

### 3.5 事件 → 动画

```ts
// playBattleCoreEventsEx.ts
for (const event of events) {
  if (event.type === 'action_executed') {
    if (action === 'basic_attack') {
      await actor.actions.moveTo(toward, 180).toPromise();
      await playOnce(actor, anims.melee);
      await actor.actions.moveTo(actorPos, 160).toPromise();
    } else if (action === 'cast_skill') {
      const isRanged = skillId.includes('arrow') || skillId.includes('shot') || skillId.includes('bow');
      await playOnce(actor, isRanged ? anims.ranged : anims.melee);
    }
  } else if (event.type === 'damage_applied') {
    await playOnce(target, anims.hit);
  } else if (event.type === 'battle_ended') {
    await playOnce(loserActor, loserAnims.die);
  }
}
```

---

## 四、NPC 配置与实例覆盖

### 4.1 project.json 中的实体定义

```json
"guard-entity": {
  "id": "guard-entity",
  "type": "npc",
  "name": "Guard",
  "sprite": { "tilesetId": "demo-tileset", "tileIndex": 32 },
  "visualId": "warriorBlue",
  "battleProfile": { "maxHp": 72, "atk": 8, "def": 3 },
  "interaction": { "type": "dialogue", "data": { "dialogueId": "guard-greeting" } }
}
```

### 4.2 实例级覆盖（仅影响该实例）

```json
{
  "instanceId": "instance-xxx",
  "entityDefId": "guard-entity",
  "position": { "x": 5, "y": 5 },
  "overrides": {
    "visualId": "archerGreen",
    "battleProfile": { "maxHp": 68, "atk": 7, "def": 2 }
  }
}
```

### 4.3 编辑器中的「仅下次放置」

- 使用**实体工具**时，在 EntityDefPanel 修改 visualId / battleProfile 只影响**下一次放置**
- 面板会显示「(仅下次放置)」
- `placementOverride` 通过 `buildPlaceEntityOp(..., overrides)` 写入新实例的 `overrides`

---

## 五、今日工作小结

### 5.1 优化 tile 色块图

- 地图 NPC 原先用 tileset 色块显示
- 引入 `visualId`（warriorBlue / archerGreen）后，有 `visualId` 的 NPC 使用角色精灵图
- 无 `visualId` 时仍用 `sprite.tileIndex` 作为 fallback

### 5.2 引入动作资源

- `characters/Warrior-Blue.png`、`Archer-Green.png`：8×24 帧，32×32 像素
- `characterSheets.ts` 加载并切片为 SpriteSheet
- `visualConfig.ts` 的 `buildBattleAnimations()` 提供 idle、walk、melee、ranged、hit、die 等动画

### 5.3 接入后端决策

- 通过 `battleCoreClient` 调用 ProjectCarp battle-core
- `createBattleCoreSession` 创建会话
- `autoSimBattleCoreSession` 每 tick 推进战斗并返回事件
- `playBattleCoreEventsEx` 将事件转为 Excalibur 动画

### 5.4 遇到的问题与修复

| 问题 | 处理 |
|------|------|
| 点击 Play 后多出第 5 个实体 | 原因：battle 会生成 2 个战斗 Actor 替换 2 个 NPC；修正：移除重复实体、统一 scale |
| 战斗角色比地图 NPC 大 | 将 battle 的 scale 改为 `tileSize / 32`，与地图 NPC 一致 |
| project.json 出现重复实体 | 删除重复实例；在 useMapInteraction 中禁止同一格重复放置 |
| 战斗后 NPC 回到原位 | 改为在战场位置直接 kill，胜方留在战场位置 |
| 每次都是前两个 NPC 参战 | 改为 `pickRandomPair()` 随机选 2 个 |
| 死掉的 NPC 再次出现 | `getBattleCandidates()` 过滤 `npc.isKilled()`，每次战斗前重新计算 |
| 修改 visualId 影响所有实例 | 增加 `placementOverride` 和实例 `overrides`，实体工具下只影响下次放置 |
| Import JSON 需手动复制 | 增加 Import JSON 按钮，支持文件选择并写入 sessionStorage 后刷新 |
| compileEntities 中 overrides 类型错误 | 将 map 参数改为 `EntityInstance[]`，并对 overrides 做类型断言 |

### 5.5 其他改动

- **Import JSON**：runtime 页面支持导入 project JSON，用 sessionStorage 暂存后刷新加载
- **Load Default**：清除导入的 project，恢复默认
- **实体实例 overrides**：schema 与 patch 支持 `visualId`、`battleProfile` 的实例级覆盖
