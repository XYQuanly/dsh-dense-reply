![高密度回复 · Dense Reply — 结论先读，细节按需展开](docs/cover.svg)

<p align="center">
  <strong>DeepSeek Harness 插件</strong> · <a href="https://github.com/XYQuanly/dsh-dense-reply/tree/v1.0.2">v1.0.2</a> · <a href="LICENSE">MIT</a>
</p>
<p align="center">
  <a href="#快速安装">快速安装</a>　<a href="#选择回复密度">密度档位</a>　<a href="#阅读示例">阅读示例</a>　<a href="#常见问题">常见问题</a>
</p>

**高密度回复**把工具执行记录收进一张进度卡，让长回答按章节展开。排查故障时先看原因和处理办法，比较方案时先看取舍，需要核对时再展开依据。

## 快速安装

需要 **DSH 0.4.0-rc.1 或兼容版本**。运行时无需额外安装 npm 依赖。首次使用请先启动一次 DSH 桌面端，完全退出后再在终端执行安装命令。

```bash
dsh plugin --profile desktop add https://github.com/XYQuanly/dsh-dense-reply/releases/download/v1.0.2/dsh-dense-reply-1.0.2.tgz
```

也可以从 [GitHub Release](https://github.com/XYQuanly/dsh-dense-reply/releases/tag/v1.0.2) 下载压缩包和 SHA256SUMS，在下载目录执行 `dsh plugin --profile desktop add ./dsh-dense-reply-1.0.2.tgz`。

安装后，在 DSH 输入框下方选择 **均衡**。新开一个对话，试着问「比较本地缓存和共享缓存，给出推荐方案、代价和切换条件」。

<details>
<summary>通过 DSH 界面或对话安装</summary>

已下载源码时，在 **插件 → 添加插件** 中选择包含 `package.json` 的项目目录。保留该目录，供本地链接使用。

也可以把下面这句话发给 DSH Agent。

> 请将 https://github.com/XYQuanly/dsh-dense-reply.git 克隆到本地，然后调用 plugin_manager 的 install_bundle，用本地项目目录的绝对路径作为 target 安装插件。

</details>

## 选择回复密度

| 想看什么 | 档位 | 对话命令 |
| --- | --- | --- |
| 只看核心要点与必要条件，尽量控制在 150 字内 | 极简 | `/dense compact` |
| 先看结论，再按需展开依据 | **均衡 · 默认** | `/dense balanced` |
| 对照数据、指标和方案差异 | 图表 | `/dense visual` |
| 让模型根据问题决定篇幅 | 自动 | `/dense auto` |

底栏常驻三个档位。点击 **···** 可在「均衡」和「自动」之间切换、选择卡片主题，或关闭增强排版。窗口较窄时，档位会合并成一个按钮。

## 阅读示例

| 执行中 · 进度卡 | 个性化 · 底栏菜单 |
| :--- | :--- |
| ![执行时显示当前活动，可展开工具记录](docs/progress.png) | ![跟随、纸白和墨夜三种外观](docs/menu-preview.png) |
| 点击「查看执行详情」展开播报、分析和工具记录。 | 主题跟随 DSH，也可固定为纸白或墨夜。 |

**工作成果、故障诊断、方案决策**用不同的字段组织信息。卡片会把模型列出的风险和未验证事项放在详情之前。下图使用合成数据。

<p align="center"><img src="docs/tasks-paper.png" width="620" alt="纸白主题下的工作成果、故障诊断和方案决策示例"></p>

<details>
<summary>查看窄屏任务卡与更多主题示例</summary>

| 墨夜 · 窄屏任务卡 | 纸白 · 数据与流程 | 墨夜 · 数据与流程 |
| --- | --- | --- |
| ![窄屏任务卡](docs/tasks-ink.png) | ![纸白卡片](docs/paper.png) | ![墨夜卡片](docs/ink.png) |

</details>

<details>
<summary>长文、口播稿和结构化卡片怎么显示？</summary>

完成后的 Markdown 回复会强化标题和重点。独立标题紧接长列表时可以折叠。部分带结构的长段落超过 150 字符时会按中文句号换行。消息存档保持原样，手动选中复制可能带上新增的换行。

模型也可以用 `dense` 代码块输出 JSON。客户端根据 `kind` 渲染卡片，支持展开 `details`、复制卡片内容，以及通过 `followups` 把追问填入草稿，确认后再发送。复制全文包括证据标题、步骤状态、指标变化与补充依据，不含建议追问。

| 场景 | 支持的类型 |
| --- | --- |
| 成果、诊断、决策 | `result` · `diagnosis` · `decision` |
| 同单位正负值、指标、方案对比 | `chart` · `metrics` · `compare` |
| 步骤、流程、利弊 | `steps` · `flow` · `proscons` |
| 要点、键值、长文与口播稿 | `summary` · `kv` · `article` |

</details>

## 常见问题

<details>
<summary>进度收纳后，怎样查看原文和确认操作？</summary>

运行时，进度卡固定在本轮工具提示之前，任务结束后解除吸附。流式生成的短段落可能暂时在卡内预览。只有确认后续有工具调用才收纳为播报，已生成的最终回答仍按正文展示。状态标题优先使用 DSH 的活动类型，不推算完成百分比。

DSH 输入区负责提问、审批和计划确认。带有链接、输入框或原生确认控件的助手回复保留在原位。等待 DSH 提问时波形暂停。使用系统的「减少动态效果」选项可关闭波形动画。

符合收纳条件的文字播报统一归入执行详情，包括模型用普通文字提出的问题或风险提示。展开工具组和命令时，缩进和引导线区分各层内容。

</details>

<details>
<summary>会增加模型请求或上传会话吗？</summary>

插件向 DSH 正常发送的模型请求加入排版指令，会占用输入 Token。客户端不另发模型请求，不收集遥测数据，也不读取会话文件。排版通过已渲染的聊天内容完成。

插件在本地处理对话排版，不额外请求模型服务。主题保存在当前客户端的 `localStorage`。密度、开关和自定义指令保存在 DSH 插件配置中。自定义指令会作为系统提示的一部分发送给当前模型服务，请勿填写密钥或隐私信息。点击复制会写入系统剪贴板。点击追问时，若无法安全写入草稿，插件会尝试把追问复制到剪贴板。

</details>

<details>
<summary>如何自定义风格或使用键盘？</summary>

在插件设置的 `customInstruction` 中填写偏好。去除首尾空白后，最多注入前 800 个 Unicode 码点，配置原文保持不变。若 DSH 缺少 `@deepseek-ai/schemastery`，插件会跳过设置表单注册，继续读取静态配置和默认值。

配置表单不可用时隐藏底栏，卡片仍可渲染。底栏支持方向键、Home 和 End 移动焦点，Enter 或空格选择，Esc 关闭菜单。

</details>

<details>
<summary>为什么有些回答没有显示成卡片？</summary>

用户指定的格式和范围优先。回复结构、篇幅和卡片选择由提示词引导，效果取决于模型。插件无法发现模型遗漏的事实。

解析器兼容字段别名和部分尾逗号，忽略空行项（`null`），最多显示 3 个有效追问。未知类型通常按摘要处理，含位置单元格时可按对比表处理。对比表优先按声明的列定位，再追加具名字段。列名重复或同一单元格收到冲突值时，显示可复制的原始内容。

原文超过 131,072 个 UTF-16 代码单元，或解码换行数与条目、详情、风险项的合计超过 1,500 时，退回原文。对比表上限为 10,000 个数据单元格，顶层列表合计、长文要点和依据合计的上限各为 1,000 项。补充详情首次展开时才渲染正文。

原生排版增强依赖 DSH 聊天节点标记。「仅最终回答」模式隐藏的节点不会被强制显示。工具执行和权限审批由 DSH 控制。

</details>

<details>
<summary>如何关闭、恢复或卸载？</summary>

通过 **··· → 关闭增强排版** 或 `/dense off` 暂停插件。普通正文恢复原生排版，已渲染卡片仍保留。在菜单里选择「恢复增强排版」即可回到上次档位。

切档时，DSH 只需更新发生变化的指令段。关闭后插件不再提供风格指令，DSH 可能在旧会话追加撤回通知并保留之前的提示。

彻底卸载可在 DSH 插件页移除本插件。卡片内容仍保留在 `dense` 代码块中。卸载后继续旧会话时，宿主可能保留原指令且不追加撤回通知。需要完全排除旧提示影响时请新开会话。

</details>

## 开发与测试

在 Node.js 20+ 环境下运行 `npm test`，无需安装依赖。单元测试模拟 DSH 插槽和 React 接口。评测记录与集成脚本独立维护。提交问题时请用合成数据复现，避免上传真实会话、含原文的终端输出或截图。

[插件详情](docs/DETAIL.zh.md) · [English overview](docs/DETAIL.md) · [MIT License © 2026 XYQuanly](LICENSE)
