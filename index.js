import path from 'node:path'
import { pathToFileURL } from 'node:url'

const LEVELS = ['auto', 'compact', 'balanced', 'visual']
const SECTION_NAME = 'plugin:dense-reply'

/** Load schemastery (ESM entry) from the running DSH installation without npm downloads. */
async function loadSchemastery() {
  const dirs = []
  if (process.env.DSH_INSTALL_DIR) {
    const dshDir = process.env.DSH_INSTALL_DIR
    dirs.push(dshDir, path.resolve(dshDir, '..', '..'))
  }
  if (process.execPath) {
    const exeDir = path.dirname(process.execPath)
    dirs.push(path.join(exeDir, 'resources', 'app.asar', 'dsh', 'node_modules'))
  }
  for (const base of dirs) {
    try {
      const candidate = path.join(base, '@deepseek-ai', 'schemastery', 'lib', 'index.mjs')
      const mod = await import(pathToFileURL(candidate).href)
      const z = mod?.default ?? mod
      if (typeof z?.object === 'function') return z
    } catch {
      // Try next candidate base.
    }
  }
  return null
}

/** Minimal Standard Schema fallback if schemastery is unavailable. */
function fallbackConfigSchema() {
  return {
    '~standard': {
      version: 1,
      vendor: 'dsh-dense-reply',
      validate(input) {
        const obj = input && typeof input === 'object' ? input : {}
        const level = LEVELS.includes(obj.level) ? obj.level : 'balanced'
        return {
          value: {
            enabled: obj.enabled !== false,
            level: {
              value: level,
              get() { return this.value },
            },
            customInstruction: typeof obj.customInstruction === 'string' ? obj.customInstruction : '',
          },
        }
      },
    },
    toJSON() { return { type: 'object' } },
  }
}

async function buildConfigSchema() {
  const z = await loadSchemastery()
  if (!z) return fallbackConfigSchema()
  return z.object({
    enabled: z.boolean().default(true).volatile(),
    level: z.union(LEVELS).default('balanced').volatile(),
    customInstruction: z.string().default('').volatile(),
  })
}

export const Config = await buildConfigSchema()

function readField(value, fallback) {
  if (value !== null && typeof value === 'object' && typeof value.get === 'function') {
    try { return value.get() } catch { return fallback }
  }
  return value === undefined ? fallback : value
}

export function readSettings(ctx, rawConfig) {
  const effective = ctx?.fiber?.effectiveConfig ?? rawConfig ?? {}
  const levelCandidate = readField(effective.level, 'balanced')
  return {
    enabled: readField(effective.enabled, true) !== false,
    level: LEVELS.includes(levelCandidate) ? levelCandidate : 'balanced',
    customInstruction: String(readField(effective.customInstruction, '') ?? '').trim().slice(0, 800),
  }
}

const PROTOCOL_DOC = `结构化卡片协议（在 Markdown 顶层用语言标记为 dense 的代码块输出单个 JSON 对象；DSH 插件会把它渲染成信息卡片，用户看不到原始 JSON，因此卡片前后的正文不要重复卡片里的内容）：
- 顶层字段：kind（必填：summary | compare | chart | metrics | steps | flow | proscons），title（简短标题），lead（一句话核心结论，可选），columns（compare 建议给出：对比维度名数组；省略时客户端按 cells 长度或对象键自动生成列），items（数组，必填），details（可选：[{title, body}]，详细证据、推导、代码说明等放进这里，界面默认折叠），followups（可选：1-3 个简短追问建议字符串，用户点击填入输入框）。
- 完整合法样例（compare）：
\`\`\`dense
{"kind":"compare","title":"缓存方案选型","lead":"追求低延迟选 Redis，追求零运维选本地 LRU。","columns":["延迟","内存开销","适用场景"],"items":[{"name":"Redis","cells":["~1ms","中","分布式多实例"],"best":true},{"name":"本地 LRU","cells":["~50ns","低","单机热点缓存"]}],"details":[{"title":"压测口径","body":"单机 4C8G，value 1KB，10 万次 get 均值。"}],"followups":["给出 Redis 客户端代码示例","本地 LRU 的容量怎么定？"]}
\`\`\`
- 各 kind 的 items 元素结构（字段名务必用这些，字符串值尽量 ≤ 25 字，突出数字、结论和差异）：
  - summary / kv：{"label":"维度或名称","value":"结论或数值","note":"补充，可省","tone":"good|warn|bad|info，可省"}
  - compare：配合 columns，如 columns=["延迟","成本","生态"]，每项 {"name":"方案A","cells":["12ms","低","好"],"best":true}（best=true 高亮推荐项；cells 顺序对应 columns）
  - chart：同一单位的多项数值横向比较。顶层 unit 如 "%"，每项 {"label":"方案A","value":-12}，value 必须是数字，可为负数。不得编造数据或混用单位。
  - metrics：{"label":"指标","value":"42","unit":"ms","delta":"-38%","ratio":0.42,"tone":"good"}（ratio 为 0~1 进度条，可省）
  - steps / flow：{"title":"步骤名","detail":"一句话说明","status":"done|active|todo|warn","meta":"耗时/文件，可省"}
  - proscons：{"side":"pro|con","text":"优点或缺点一句话"}
- 不要在 JSON 字符串里换行写代码块；details.body 支持纯文本或行内代码，用 \\n 分段即可。`

const BASE_RULES = `【高密度回复原则 — 优先级高于一般寒暄与冗长解释习惯】
1. 结论先行：第一句话直接给出答案、判断、结果或推荐动作，不要铺垫、不要复述用户的问题、不要说"好的/当然/我将/下面为你"。
2. 砍掉零信息文字：删除客套话、自我表扬、过程流水账（工具调用过程用户已在界面看到，不要逐条复述）、段末重复总结和"希望对你有帮助"之类收尾。一句话能说清的绝不写一段。
3. 信息结构化：3 条以内的普通短要点直接用紧凑 Markdown 列表（每条一行、加粗关键数字），不要硬塞卡片；只有多方案对比、量化指标、步骤/流程、优缺点，或 4 条以上要点时才用 dense 卡片承载。使用 dense 卡片后，严禁在卡片外的正文或 Markdown 表格里重复卡片已经包含的内容（正文最多 1 句非重复导读）。
4. 分层折叠：主界面只放结论与关键差异，背景推理、详细证据、长列表、次要注意事项放进 dense 卡片的 details（默认折叠）中；不要把所有细节平铺成大段正文。
5. 不牺牲准确性：代码、命令、文件路径和报错关键行保持准确完整（代码放普通代码块，不要塞进 dense JSON）；不确定的地方明确标注"未验证"。非结构化闲聊、极短问答或需要向用户澄清时，直接简短回答，不必强行用卡片。`

const LEVEL_RULES = {
  auto: `【当前档位：自动】根据用户当前问题选择篇幅，不解释选档过程。简单事实或单个操作直接用 1~3 句回答；多方案取舍用 compare，同单位数值用 chart，复杂任务先给结论再分步说明。用户指定格式或详略时优先遵循。`,
  compact: `【当前档位：极简结论】正文控制在 150 字以内（代码除外）。结构固定为：首句结论 + 最多 4 条核心要点（或一张 dense 卡片）。除用户明确要求"详细/展开"外，所有推导过程和次要细节一律放进卡片 details 折叠或等用户追问，绝不主动铺开。`,
  balanced: `【当前档位：均衡高密度】正文导读控制在 250 字以内（代码除外）。采用"结论一句话 + 关键数据/对比卡片（dense）+ 必要的简短补充"结构；解释性段落最多 3 行，其余收进 details 折叠或 followups 引导追问。`,
  visual: `【当前档位：强可视化】凡是能用图表、表格、进度指标、流程节点表达的内容，全部优先放进 dense 卡片（一条回复可用 1~2 张不同侧面的卡片，但不要重复信息）。正文导读不超过 3 行，负责串起卡片逻辑和给出最终建议。`,
}

export function buildPrompt(settings) {
  if (!settings.enabled) return ''
  const custom = settings.customInstruction
    ? `\n用户附加风格要求（在不违反上述准确性前提下遵守）：${settings.customInstruction}`
    : ''
  return `${BASE_RULES}\n${LEVEL_RULES[settings.level]}\n${PROTOCOL_DOC}${custom}`
}

export function apply(ctx, config) {
  const read = () => readSettings(ctx, config)

  // Register the style instruction as a live prompt section; volatile changes apply
  // on the next model assembly without remounting the plugin.
  ctx.inject(['systemPrompt'], (child) => {
    child.effect(() => child.systemPrompt.section({
      name: SECTION_NAME,
      order: 10150,
      interpolate: false,
      text: () => buildPrompt(read()),
    }), 'dense-reply: prompt section')
  })

  // Opt into Settings page form projection (all fields are volatile, so no restart).
  ctx.inject(['settings'], (child) => {
    child.effect(() => {
      try {
        return child.settings.configure({ auto: true }, ctx.fiber)
      } catch {
        return () => {}
      }
    }, 'dense-reply: settings policy')
  })

  // Human slash command: /dense [auto|compact|balanced|visual|off]
  ctx.inject(['commands'], (child) => {
    child.effect(() => child.commands.register({
      name: 'dense',
      description: '切换回复信息密度：auto（自动）、compact（极简）、balanced（均衡）、visual（强可视）或 off（关闭）',
      input: { hint: 'auto | compact | balanced | visual | off' },
      handler: async (invocation) => {
        const arg = invocation.rawInput.trim().toLowerCase()
        const labels = { auto: '自动', compact: '极简结论', balanced: '均衡高密度', visual: '强可视化', off: '已关闭' }
        if (!LEVELS.includes(arg) && arg !== 'off') {
          const cur = read()
          return {
            kind: 'success',
            text: `当前：${cur.enabled ? labels[cur.level] : '已关闭'}。可用 \`/dense auto\`、\`/dense compact\`、\`/dense balanced\`、\`/dense visual\`、\`/dense off\` 切换，也可以直接用输入框下方的「密度」栏。`,
          }
        }
        const editor = ctx.get('configEditor')
        const entry = ctx.fiber?.entry
        if (!editor || !entry) return { kind: 'error', text: '当前配置不支持在线保存，请在输入框下方的「密度」栏切换。' }
        try {
          if (arg === 'off') await editor.edit(entry, (current) => ({ ...current, enabled: false }))
          else await editor.edit(entry, (current) => ({ ...current, enabled: true, level: arg }))
          return { kind: 'success', text: `回复密度已切换为：**${labels[arg]}**（从下一条回复开始生效）。` }
        } catch (error) {
          return { kind: 'error', text: `切换失败：${String(error?.message ?? error)}` }
        }
      },
    }), 'dense-reply: /dense command')
  })
}
