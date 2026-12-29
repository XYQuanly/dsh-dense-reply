# 高密度回复（@local/dsh-dense-reply）

解决 Agent 回复“字多信息少、读起来累”的问题，包含两层配合：

## 0.3.1 回复策略

模型按问题选择展示方式。单项换算直接给结果，指定 JSON 或译文时优先遵守格式。已有材料足以作答时提示模型跳过工具，需要核实或执行的任务仍正常使用工具。均衡档默认突出关键结论、依据与必要步骤。提问时明确要求展开即可获得更多细节。

这些行为由提示词引导，无法保证模型每次遵循。工具权限、实际执行与审批仍由 DSH 控制。[查看实测结果与限制](docs/BENCHMARK-031.md)。

## 0.3 任务卡

- `result` 汇报交付物与验证结果，`diagnosis` 整理排障证据与复测步骤，`decision` 展示推荐理由和代价。
- 风险、失败和未验证事项放在 `risks` 字符串数组中，始终展示在正文前。旧卡片中标题为“风险”“未验证事项”等的详情也会前置。插件无法发现模型遗漏的事实。
- 详情逐项展开。两种复制方式都保留风险，复制全文还会保留详情与换行。

![三种任务卡示例](docs/tasks-paper.png)

[窄屏示例](docs/tasks-ink.png) · [评测题与复测方法](docs/EVALUATION.zh.md)

## 1. 让模型少写废话（Host 提示词注入）
通过 `ctx.systemPrompt.section()` 注入高密度回复规则：
- **结论先行**：第一句话直接给答案或推荐动作，禁止“好的 / 当然 / 下面为你”等寒暄与复述问题。
- **砍掉零信息文字**：不复述工具调用流水账、不做段末重复总结。
- **分层折叠**：背景推理、证据与次要细节放进结构化卡片的 `details` 折叠区，用户想看再展开。
- **四档风格 + 开关**：
  - `auto`（自动）：通过提示词让模型按问题复杂度选择篇幅，不额外请求模型。
  - `compact`（极简结论）：正文 ≤ 150 字 + 最多 4 条要点或 1 张卡片。
  - `balanced`（均衡高密度，默认）：结论一句话 + 关键对比/指标卡片 + 简短补充。
  - `visual`（强可视化）：能画成对比、指标、流程的都放进卡片，正文导读 ≤ 3 行。

## 2. 让结构化内容真正“可视化”（Client 卡片渲染）
通过 `conversation.chat.markdown.fence`（语言 `dense`）把模型输出的紧凑 JSON 渲染为卡片。工具栏可选跟随 DSH、纸白或墨夜，偏好保存在当前客户端。

![纸白主题示例](docs/paper.png)

[查看墨夜窄屏效果](docs/ink.png)

- `chart`：同单位横向条形图，支持正负值和零值。示例数据如下。

```dense
{"kind":"chart","title":"订单变化","unit":"%","items":[{"label":"搜索","value":24},{"label":"邮件","value":-6}]}
```

- `summary` / `kv`：结论速览卡片
- `compare`：多方案横向对比表（支持高亮推荐项）
- `metrics`：大数字指标 + 变化徽标 + 进度条
- `steps`：带状态节点的步骤时间线
- `flow`：横向流程链
- `proscons`：优势 / 风险双栏

附加交互：
- **details 折叠**：默认收起详细依据与推导，点击展开。
- **followups 一键追问**：点击建议填入草稿，由你确认发送。插入失败时尝试复制到剪贴板。仅提供 setDraft 的旧接口会替换草稿。
- **复制摘要**：一键复制卡片纯文本要点。

## 3. 即时控制
- 输入框下方常驻胶囊工具栏：`⚡ 回复密度 [自动 | 极简 | 均衡 | 图表 | 关闭]`，点击即时热更新 Host 配置（`volatile` 字段，不重启插件、不打断当前对话）。
- 斜杠命令：`/dense auto`、`/dense compact`、`/dense balanced`、`/dense visual`、`/dense off`。
- 高级自定义：可在插件配置的 `customInstruction` 中追加自己的风格偏好（例如“每句话不超过 20 字”、“优先用表格”）。

## 安装

### 方式一：本地目录安装（本仓库已在本机时）
通过 DSH 界面 **插件（Plugins）→ 添加插件（Add plugin）** 选择本目录 `dsh-dense-reply`，或在对话中让 Agent 调用 `plugin_manager`（`install_bundle`，target 填本目录绝对路径）。

### 方式二：从 GitHub 安装（私人仓库需先克隆到本地）
这是私人仓库，直接通过 DSH 在线拉取需要认证；最稳妥的方式是先 clone 再本地安装：

```bash
git clone https://github.com/XYQuanly/dsh-dense-reply.git
dsh plugin --profile desktop add ./dsh-dense-reply
```

也可以在 DSH 对话里直接让 Agent 执行安装（它会调用内置插件管理器，无需你手动敲命令）：
> 帮我安装 GitHub 上的插件：把 https://github.com/XYQuanly/dsh-dense-reply.git 克隆到本地，然后用 plugin_manager 的 install_bundle 安装它。

## 卸载与关闭
- 临时关闭：点工具栏「关闭」或发送 `/dense off`。
- 彻底卸载：在插件页卸载本 bundle；提示词 section 与卡片插槽会随插件卸载自动清理（已生成的历史卡片会退回为普通 `dense` 代码块显示，不会丢内容）。

## 开发与验证

克隆后用 Node.js 20+ 执行 `npm test`，无需安装依赖。测试通过模拟 DSH 插槽和 React 接口检查卡片与交互。桌面端验收时，请在已有草稿中插入追问，确认内容与光标位置正确，再切换密度并检查下一轮回复。

对比卡按各行对象键的并集补齐列，缺值显示为「—」。超过 10,000 个数据单元格时展示原始文本，避免大表格卡住聊天窗口。

本地预览可执行 `npm install --no-save --package-lock=false react@18.3.1 react-dom@18.3.1` 后打开 `preview.html`。页面使用模拟配置和示例数据，不会修改 DSH 配置。
