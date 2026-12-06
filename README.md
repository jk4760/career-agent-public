# NextCareer

个人求职工作台：把岗位筛选、简历方向准备、面试素材和 AI 助手放在同一个工作流中。

## 功能模块

| 模块 | 功能 |
| --- | --- |
| 岗位流 | 浏览采集岗位，按匹配分或时间排序；标记感兴趣、不合适、已投递及原因；查看岗位详情与匹配依据。 |
| 简历方向建议 | 根据有效感兴趣岗位、当前简历和所选素材，生成简历方向建议；支持更新、完整重建和历史报告。位于「岗位流 → 感兴趣」。 |
| 素材库 | 管理结构化经历故事、能力域、标签和附件；支持文档导入、编辑，以及保存确认后的 AI 回复。 |
| 灵感库 | 桌面端轻量笔记，支持富文本、搜索、自动保存、失败重试和版本防覆盖；不会默认加入 AI 上下文。 |
| 问题库 | 维护面试问题与回答草稿，关联素材故事，记录把握度；支持保存确认后的 AI 问答。 |
| 偏好设置 | 配置职能、行业、地点、薪资、经验和关键词，用于岗位筛选与匹配。 |
| AI 助手与历史对话 | 新建会话时选择已配置模型，创建后模型固定；支持历史对话、上下文选择和 AI 回复沉淀。 |
| 采集与飞书闭环 | 低频采集岗位、Kimi 匹配评分、飞书推送与反馈回写；定时任务始终使用既有 Kimi 配置。 |

## 一套代码，两种运行状态

本项目不维护“真实版”和“公开版”两套代码：

- **本地或私有部署**：通用代码 + 私有 `.env` + 真实 PostgreSQL 数据库 + 私有附件。
- **公开 GitHub**：通用代码、migration、虚构 Demo 和测试；不包含真实简历、灵感、反馈、会话、数据库导出、运行日志或密钥。

`.env`、`backups/`、`uploads/`、日志和私有数据目录均由 `.gitignore` 排除。服务器真实配置不会因发布代码而同步到 GitHub。

## 无数据库公开 Demo

要求：Node.js 22 或更高版本。公开 Demo 不需要 Docker、PostgreSQL、`.env` 或任何模型 Key。

```bash
npm ci
VITE_DEMO_MODE=true npm run build --workspace web
npm run preview --workspace web -- --host 127.0.0.1 --port 4188
```

打开 `http://127.0.0.1:4188`。页面会显示「公开 Demo · 虚构数据」：

- 岗位、素材、灵感、问题、偏好、AI 会话和报告均使用完全虚构的 Alex 数据；
- AI 对话和报告由浏览器内 fake provider 生成，不调用外部模型；
- 新建和编辑内容只保存在当前浏览器的 `nextcareer.public-demo.v1` 存储中，不上传到服务器；
- 附件只保存在当前浏览器，公开 Demo 单文件上限 2 MB；
- 点击顶栏「重置」可清空 Demo 修改并恢复初始虚构数据。

`VITE_DEMO_MODE` 只应在公开演示构建时显式开启。本地真实使用不要设置该变量。

## 私有部署

要求：Docker 与 Docker Compose。

```bash
cp .env.example .env
# 编辑 .env，至少填写 DB_PASSWORD、AUTH_USER、AUTH_PASS
docker compose up -d --build
```

打开 `http://localhost`，输入自行设置的 Basic Auth 账号。

默认功能开关为关闭。需要 AI 对话或简历方向建议时，在私有 `.env` 中设置：

```bash
AI_CHAT_ENABLED=true
RESUME_STRATEGY_ENABLED=true
MOONSHOT_MODEL=kimi-k3.1-pro
MOONSHOT_API_KEY=replace-with-your-own-key
```

真实 Key 只写本机或服务器 `.env`，不要写入代码、README、测试或 Git。第二模型只影响 AI 对话；未配置时不影响其他模块。岗位评分、报告和定时任务继续使用既有 Kimi 配置。

私有部署也提供数据库版虚构 seed，但不会在生产启动、migration 或定时任务中自动执行，只允许显式用于 `nextcareer_demo` 数据库：

```bash
# DATABASE_URL 必须指向隔离的 nextcareer_demo 数据库
NEXTCAREER_DEMO_SEED=1 npm run seed --workspace api
```

## 技术栈

- Web：React、TypeScript、Vite、Tailwind CSS、TipTap
- API：Hono、Drizzle、Zod、Node.js 22
- 数据：PostgreSQL 16；附件使用本地持久卷
- 采集与运维：Python、Docker Compose、飞书机器人

## 验证

```bash
npm ci
npx tsc --noEmit -p api/tsconfig.json
npm run build --workspace web
npm run lint --workspace web
npx tsx --test web/test/jobSorting.test.ts
npm test --workspace api
ops/check-public-safety.sh
```

API 测试需要单独配置的隔离测试数据库和 fake provider，不得使用真实个人数据库。公开推送前应确认安全脚本没有当前文件或历史阻断项。
