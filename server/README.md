# 千问 AI 代理服务

编辑器「AI 助手」通过本服务调用通义千问，生成 PatchV1 修改建议。API Key 只保存在本机，不暴露给前端。

## 如何获取 API Key（需要去千问页面申请）

**是的，需要到阿里云百炼（通义千问）控制台申请。**

### 步骤一：登录与开通

1. 打开 **阿里云百炼 / 通义千问** 控制台：  
   **https://bailian.console.aliyun.com/**
2. 使用 **阿里云账号** 登录（没有则先注册）。
3. 若未实名认证，按页面提示完成 **实名认证**。
4. 阅读并同意 **服务协议** 后，百炼/千问服务会自动开通。

### 步骤二：创建 API Key

1. 在控制台进入 **「API-KEY 管理」** 或 **「密钥管理」**：  
   直链：**https://bailian.console.aliyun.com/#/api-key**  
   （若地址有变，在控制台左侧菜单里找「API Key」「密钥管理」等）
2. 点击 **「创建新的 API-KEY」** 或 **「创建 API-Key」**。
3. 创建成功后，**复制并妥善保存** 生成的 Key（形如 `sk-xxxxxxxx...`），**只显示一次**，关闭后无法再查看。

### 步骤三：配置到本机

1. 在项目根目录下进入 `server` 目录：
   ```bash
   cd ai-rpg-poc/server
   ```
2. 复制环境变量示例并填入你的 Key：
   ```bash
   cp .env.example .env
   ```
3. 用任意编辑器打开 `.env`，把 `QWEN_API_KEY=` 后面的占位换成你刚复制的 Key：
   ```env
   QWEN_API_KEY=sk-你复制的完整Key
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

看到 `千问代理已启动: http://localhost:8787` 即表示成功。若未设置 `QWEN_API_KEY`，终端会提示，请求时会返回错误。

### 与编辑器联调

1. 保持本服务在 **8787** 端口运行。
2. 在另一个终端启动编辑器：
   ```bash
   npm run dev --workspace=packages/editor
   ```
3. 编辑器已配置为默认请求 `http://localhost:8787` 的 `/api/qwen-propose`，无需再改代码。在 AI 助手中输入自然语言，点击「Propose Changes」即可走千问生成 Patch。

## 环境变量说明

| 变量 | 必填 | 说明 |
|------|------|------|
| `QWEN_API_KEY` | 是 | 阿里云百炼/通义千问 API Key，在控制台创建 |
| `QWEN_MODEL` | 否 | 模型名，默认 `qwen-plus` |
| `PORT` | 否 | 本服务端口，默认 `8787` |

## 安全说明

- API Key 仅保存在本机 `server/.env`，不要提交到 Git，不要发给他人。
- 本服务仅供本地或内网使用；若需对外暴露，请加认证、HTTPS 等安全措施。
