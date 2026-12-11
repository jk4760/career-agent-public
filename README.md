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

## 一致性与边界

- 简历方向报告会把 preferences 纳入冻结快照、输入 hash 和实际模型 Prompt；resume 与 preferences 使用 `sourceType + sourceId` 复合键，避免同 ID 覆盖。偏好可指导方向，但不能被冒充为个人经历证据。
- 岗位筛选以标题为准，支持产品／数据分析的受控同义词；不再用 JD 中的产品、AI 等词把销售、法务或其他非目标标题补救为合格。AI Native 不能放行工程标题；远程仅接受国内或未标注海外地区的岗位。
- 目标行业参与 LLM 匹配评分，Prompt 版本为 `v1.3`；规则分降级路径不新增行业权重。仅修改行业会触发受控重评，保存完全相同内容不触发。
- 灵感自动保存按 ID 串行。409 时保留本地与远端版本，普通重试不会覆盖远端；可加载远端并保留本地副本，只有明确确认后才用本地内容覆盖。
- 首次列表与本地草稿合并，不会隐藏新保存记录或复活已删除记录。首次创建响应在途时删除也会等待该 ID 的保存链完成后再执行 DELETE。
- 评分采用单实例互斥，第二个近同时任务返回 busy，不重复调用付费上游；异常后释放 running。反馈取消旧事件与插入新事件处于同一事务。
- 推送为 at-least-once，内存中的评分、生成任务和报告状态不扩展为多实例共享；不承诺 exactly-once。

## 失效岗位校验

```bash
ops/daily.sh validate-jobs
```

该内网任务串行访问岗位来源页，默认每个请求超时 10 秒、间隔 1.5 秒。只有 HTTP 404/410 或可见正文明确说明职位／岗位不存在、已下线、已关闭或已失效时才设置 `archived_at`；403、302、429、5xx、超时和响应过大均不会下架。正常 200 页面可解除归档。

归档是可审计的软下架，不删除岗位、反馈或历史报告。归档岗位不再进入岗位列表、详情、评分、飞书推送和新简历方向报告；历史报告快照保持原文。任务返回 `checked / archived / restored / stillArchived / active / skipped / error` 计数及逐岗结果。

`ops/crontab.example` 提供每月 1 日、15 日的双周调度示例，需人工确认后安装；代码部署不会自动修改 crontab。`0012_outstanding_falcon.sql` 只新增校验与归档字段，生产 migration 和首次真实校验应单独执行。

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

灵感库另提供真实 UI 回归：`ops/test-inspirations-e2e.sh`。该脚本连接本机真实 API，强制延迟首次列表响应，验证新建草稿不会被加载结果覆盖，并检查自动保存、失败重试、数据库读取、刷新和删除闭环。需要本机已安装 Python Playwright；每次创建唯一测试记录并清理，不得指向生产数据库。

其他真实 UI 回归：`ops/test-inspiration-races-e2e.sh`（5 个保存／删除竞态）、`ops/test-questions-e2e.sh`（可见删除、失败保留与重试）、`ops/test-feedback-e2e.sh`（反馈失败持续提示与重试）。这些脚本同样只创建唯一虚构测试记录并清理。
