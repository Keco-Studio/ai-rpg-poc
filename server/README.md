# AI 代理服务 (DeepSeek)

编辑器「AI 助手」通过本服务调用 DeepSeek，生成 PatchV1 修改建议。API Key 只保存在本机，不暴露给前端。

## 如何获取 DeepSeek API Key

1. 打开 **DeepSeek 开放平台**：**https://platform.deepseek.com/**
2. 注册/登录账号。
3. 进入 **API Keys** 页面，创建新的 API Key。
4. 复制生成的 Key（形如 `sk-xxxxxxxx...`），妥善保存。

## 配置到本机

1. 在项目根目录下进入 `server` 目录：
   ```bash
   cd ai-rpg-poc/server
   ```
2. 复制环境变量示例并填入你的 Key：
   ```bash
   cp .env.example .env
   ```
3. 用任意编辑器打开 `.env`，把 `DEEPSEEK_API_KEY=` 后面的占位换成你刚复制的 Key：
   ```env
   DEEPSEEK_API_KEY=sk-你复制的完整Key
   ```
4. 保存文件，**不要** 把 `.env` 提交到 Git（项目已配置 .gitignore 忽略 `.env`）。

## 本地运行

### 依赖与构建

在 **仓库根目录** `ai-rpg-poc` 下执行（会安装所有 workspace 依赖并构建 shared）：

```bash
cd ai-rpg-poc
npm install
npm run build --workspace=packages/shared
```

### 启动代理服务

```bash
cd server
cp .env.example .env   # 若尚未配置，先复制并编辑 .env 填入 QWEN_API_KEY
npm run dev           # 开发：tsx 直接跑 src
# 或
npm run build && npm run start   # 生产：编译后运行 dist
```

看到 `AI 代理已启动 (DeepSeek): http://localhost:8787` 即表示成功。若未设置 `DEEPSEEK_API_KEY`，终端会提示，请求时会返回错误。

### 与编辑器联调

1. 保持本服务在 **8787** 端口运行。
2. 在另一个终端启动编辑器：
   ```bash
   npm run dev --workspace=packages/editor
   ```
3. 编辑器已配置为默认请求 `http://localhost:8787` 的 `/api/ai-propose`，无需再改代码。在 AI 助手中输入自然语言，点击「Propose Changes」即可走 DeepSeek 生成 Patch。

### Office AI 决策

CEO Office 的「AI 决策」会请求 `/api/office/decide`，根据当前任务/代理快照和用户意图，让 DeepSeek 生成任务动作（创建任务、分配、更新状态），替代写死的任务驱动。

若 server 使用非默认端口（如 `PORT=8788`），需在 `packages/editor/.env` 中设置 `VITE_AI_SERVER_URL=http://localhost:8788`，并重启 editor。

## 环境变量说明

| 变量 | 必填 | 说明 |
|------|------|------|
| `DEEPSEEK_API_KEY` | 是 | DeepSeek API Key，在 platform.deepseek.com 创建 |
| `DEEPSEEK_MODEL` | 否 | 模型名，默认 `deepseek-chat`；可选 `deepseek-reasoner`（思考模式） |
| `PORT` | 否 | 本服务端口，默认 `8787` |

## 安全说明

- API Key 仅保存在本机 `server/.env`，不要提交到 Git，不要发给他人。
- 本服务仅供本地或内网使用；若需对外暴露，请加认证、HTTPS 等安全措施。
