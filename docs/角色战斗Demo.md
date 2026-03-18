# 角色战斗 Demo（characters 资源）

## 从整套动作里选了什么

`characters/` 下文件很多，Demo 只用到**同一规格**的两张图，避免混用不同网格：

| 文件 | 用途 |
|------|------|
| `Warrior-Blue.png` | 近战方：行走、挥剑、受击 |
| `Archer-Green.png` | 远程方：行走、射箭、受击 |

单张图布局：**8 行（8 个朝向）× 24 列 × 32×32 像素**（768×256）。

列分组（0 起算）：0–3 行走、4–7 近战、8–11 弓、12–15 施法、16–19 表情、20–21 受伤、22–23 倒地。

## 完整逻辑链（battle-core + 地图实体）

- **地图 NPC**：实体定义里加 `visualId`（warriorBlue/archerGreen）和 `battleProfile`（maxHp/atk/def），地图上会显示**像素小人**而非色块。
- **战斗触发**：按 **B** 或点 **Play Demo Battle**，选两个可参战 NPC，调用 **ProjectCarp battle-core** 跑真实战斗。
- **事件驱动**：battle-core 的 `action_executed`、`damage_applied`、`battle_ended` 等事件被翻译成 Excalibur 动画（走近、挥砍、射箭、受击、倒地）。
- **战斗结算**：败方 HP≤0 后，对应 NPC 从地图上移除。

若 battle-core 不可用（后端未启动），会退化为本地动画演示。

## 怎么玩

1. 开发：`npm run dev --workspace=packages/runtime`，点 **Play Demo Battle** 或按 **B**。  
2. 需保证 `characters/Warrior-Blue.png`、`Archer-Green.png` 在仓库根目录。  
3. 联调 battle-core：启动 ProjectCarp-backend（默认 `http://localhost:8088`），ai-rpg 会请求 `/api/battle-core/sessions`。  
4. 生产构建：`vite build` 会把两个 PNG 复制到 `dist/characters/`。

## 实体配置示例（project.json）

```json
"guard-entity": {
  "id": "guard-entity",
  "type": "npc",
  "name": "Guard",
  "sprite": { "tilesetId": "demo-tileset", "tileIndex": 32 },
  "visualId": "warriorBlue",
  "battleProfile": { "maxHp": 72, "atk": 8, "def": 3 }
}
```

## 编辑器流程

1. 打开 Editor：`npm run dev --workspace=packages/editor`
2. 左侧 **Entities** 中选中一个实体（如 Guard、Archer）
3. 下方出现 **Entity Def Panel**：可设置 **Character sprite (visualId)** 和 **Battle profile**
4. 选 `Warrior Blue` 或 `Archer Green` 后，地图上的该实体会显示为**像素小人**而非色块
5. 设置 HP/ATK/DEF 后，该实体可参与战斗
6. **Download** 导出 `project.json`，在 Runtime 中加载即可

新建项目时，demo 已包含 `guard-entity`（战士）和 `archer-entity`（弓手），可直接放置使用。

## 换别的职业皮肤

同一布局的 PNG 只需改 `characterSheets.ts` 路径，或在 schema 里扩展 `visualId` 枚举。
