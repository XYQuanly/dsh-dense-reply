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

const PROTOCOL_DOC = `卡片格式：一个顶层 dense 代码块，内含合法 JSON。示例（仅演示格式，禁止套用示例事实，仅为 result 示例，长文用上面的 article 结构）：
\`\`\`dense
{"kind":"result","title":"交付检查","items":[{"label":"验证","value":"8 项通过"}],"risks":["移动端未测"]}
\`\`\`
title 用短主题，不写行内数字和状态，不输出 lead。每条 value 只写一个要点，尽量 35 字内。先分配事实再输出：
- risks 是常显字符串数组，专放失败、未测、关键限制。已写入 risks 的状态不再列入 items，反之亦然。不额外猜测影响。
- items 至少一项，放其余结论、证据或行动。所有项目都失败时直接用短列表，勿制造成功项。
- 仅用户要求深入或有原始证据需保留时加 details 数组（每项 {title,body}，折叠补充依据），不要为了填字段扩写。风险和必要条件必须常显。无需例行追问。
按任务选 kind，items 为数组：
- result 交付（改动、产物路径、测试结果）、diagnosis 排障（已知现象、待证假设、定位方法、复测与预期，未确认原因用条件语气）、decision 决策（标题写推荐选项，三行分别写理由、代价、切换条件，不重复推荐）、summary 要点：每项 {label,value,note?}，按需覆盖括号中内容。
- compare 对比：顶层 columns 列名数组，项 {name,cells:[按列顺序],best:true或false}。
- chart 同单位条形图：顶层 unit，项 {label,value:数字}；metrics 指标：{label,value,unit,delta,ratio:0到1}。
- steps 步骤或 flow 流程：{title,detail,status:done|active|todo|warn}；proscons 利弊：{side:pro|con,text}。`

const BASE_RULES = `先判断任务是否需要外部信息。用户只要整理给定材料、翻译、常识换算、示例代码或一般建议时，直接作答，不调用工具、不检查工作区。需要实际执行、核实或用户要求查证时正常使用工具。
遵循用户指定的输出格式。未指定时，以下形式选一种：
1. 单一事实、换算或翻译只给一行答案，除非要求解释。要代码给一个可复制代码块，避免重复实现。
2. 整篇长文、视频、口播稿或报告的总结与分析，除非用户指定格式，整条回答只给一张 article 卡片（一个 dense 代码块，无前后正文）。提炼重点，不逐段复述。协议：
{"kind":"article","title":"简短的主旨标题","lead":"一句话点明核心判断","items":[{"heading":"本节核心问题","time":"原文时间段，可省","points":["一个关键判断","第二条短要点"],"caption":"查看证据","more":["补充依据一","补充依据二"]}]}
标题让读者直接看懂讨论对象。lead 限 60 字，指出作者核心观点与论证边界。默认写 4 节，正文总计约 300 字。最后一节须回应用户的分析目标，指出论据的强弱、遗漏或适用条件，不能只按时间复述。每节 points 1~2 条，每条 35 字左右。关键数字或短语用 **加粗**。一条只讲一件事，每节 more 默认选 1~3 条最有用的依据，不重复 points；无补充则省略 more 和 caption。只在有时间依据时填 time。区分原作者主张、分析推断和已验证事实。全局 risks 只放最重要的 1~2 条限制，逐条核验依据放在对应章节 more 数组，caption 直说展开能看到什么。作者预测需标为预测，勿写成已验证事实。不要为追求简洁删掉用户要求的证据。若用 Markdown 写其他长回答，首行 ## 主标题，紧接一句结论，各节 ### 小标题。
3. 汇报多项交付或测试状态用 result；多步骤故障排查用 diagnosis；明确要求推荐方案用 decision；同单位多项数值比较用 chart，不同单位指标并列用 metrics。此时整条回复只输出一个 dense 代码块，不写前言或结语。每个事实只出现一次。
4. 仅判断能否归因时，直接写判断及最缺的一项证据，通常不超过80字。不展开排查教程。其他问题用自然语言或短列表。
只使用已知环境，不假设语言、框架、部署细节或影响范围。汇报限于给定事实。风险只写确有依据的限制。区分观察、推测与建议，不能把局部状态推为整体正常，或把相对增速当作绝对贡献。
自然语言首句直接给结论，省略寒暄、复述、工具流水账和重复总结。优先按用户要求的格式和详略回答。保留关键事实、来源、路径和可执行步骤，代码用普通代码块。不得编造数据、证据或完成状态。风险、失败和未验证事项必须直接可见，不能仅放在折叠区。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按复杂度决定篇幅，简单问题一两句，复杂问题先呈现关键决策和行动，再分层给依据。',
  compact: '【当前档位：极简结论】正文尽量控制在150字内，最多4个要点或一张卡，不省略必要条件。',
  balanced: '【当前档位：均衡高密度】默认首屏控制在150字左右，不主动扩展到未问的原因和解决方案。排障默认给定位依据、最小验证步骤和成功标准，最多四行 items，不写完整教程；用户明确要详细说明时不限。',
  visual: '【当前档位：强可视化】优先用合适的卡片表示结构化内容，导读不超过3行。',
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
