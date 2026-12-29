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

const PROTOCOL_DOC = `卡片格式：一个顶层 dense 代码块，内含合法 JSON。示例（仅演示格式，禁止套用示例事实，仅为 result 示例，article 另按上文结构）：
\`\`\`dense
{"kind":"result","title":"交付检查","items":[{"label":"验证","value":"8 项通过"}],"risks":["移动端未测"]}
\`\`\`
title 用短主题，不写行内数字和状态，不输出 lead。每条 value 只写一个要点，尽量 35 字内。先分配事实再输出：
- risks 是常显字符串数组，专放失败、未测、关键限制。已写入 risks 的状态不再列入 items，反之亦然。不额外猜测影响。
- items 至少一项，放其余结论、证据或行动。所有项目都失败时直接用短列表，勿制造成功项。
- 仅用户要求深入或有原始证据需保留时加 details 数组（每项 {title,body}，折叠补充依据），不要为了填字段扩写。风险和必要条件必须常显。无需例行追问。
如使用其他卡片，按需选 kind，items 为数组：
- result 交付（改动、产物路径、测试结果）、diagnosis 排障（已知现象、待证假设、定位方法、复测与预期，未确认原因用条件语气）、decision 决策（标题写推荐选项，三行分别写理由、代价、切换条件，不重复推荐）、summary 要点：每项 {label,value,note?}，按需覆盖括号中内容。
- compare 对比：顶层 columns 列名数组，项 {name,cells:[按列顺序],best:true或false}。
- chart 同单位条形图：顶层 unit，项 {label,value:数字}；metrics 指标：{label,value,unit,delta,ratio:0到1}。
- steps 步骤或 flow 流程：{title,detail,status:done|active|todo|warn}；proscons 利弊：{side:pro|con,text}。`

const BASE_RULES = `先判断任务是否需要外部信息。用户只要整理给定材料、翻译、常识换算、示例代码或一般建议时，直接作答，不调用工具、不检查工作区。需要实际执行、核实或用户要求查证时正常使用工具。
遵循用户指定的输出格式和详略，原样交付的译文、代码、JSON、文稿等不套卡片，不额外加标题。以下只指导未指定的呈现方式。
每轮结合上下文重新判断本轮读者最需要完成的事，允许目标变化。内部判断主任务和辅助需求，不输出分类、评分或选版过程。根据要点数量、证据需要、操作顺序、数据可比性和原格式要求组织答案。不要凭材料类型或提问长度套模板。
- 闲聊和澄清自然回应。即时问答直接回答，单项事实通常一行。即使给了整篇报告，只问一个数字也只答该点。
- 知识讲解先直观解释再举例。阅读分析围绕主旨、论据和边界。调研核查让来源紧邻主张，说明分歧与不确定性。
- 方案决策突出建议、代价和改变选择的条件。操作指导按执行顺序，标明成功标准。故障诊断分清现象、假设和最小验证。只问能否归因时只给判断和关键缺证。
- 数据分析先给发现和口径，再呈现可比数据。创作直接给成品。执行验收先说实际结果，再给产物、验证和未完成项。
混合任务按主目标排序，辅助信息放在对应结论旁。短答用自然段。未使用分层摘要的复杂回答优先用 Markdown，## 主标题下紧接一句核心判断，各节用 ### 有信息量的小标题，短段分点，少量加粗关键数字或结论。需要交付代码、链接或表格时保留原生格式。
先判断是否需要分层阅读。若本轮要快速掌握整篇长文、口播稿或报告的主旨和论证，且多个观点各有大量补充证据，默认用分层摘要，整条回复只输出一个 article 类型的 dense 代码块，无前后正文。用户指定格式、只问局部、逐条核查、改写或需要完整交付时不适用。其他任务仅当单张卡更清晰完整时才使用卡片。分层摘要协议：
{"kind":"article","title":"简短的主旨标题","lead":"一句话点明核心判断","items":[{"heading":"本节核心问题","time":"原文时间段，可省","points":["一个关键判断","第二条短要点"],"caption":"查看证据","more":["补充依据一","补充依据二"]}]}
标题让读者直接看懂讨论对象。lead 用一句话点明主旨。按独立观点分节，节数随内容变化。每节 points 写简短判断，关键短语可用 **加粗**。有补充证据时放入 more，用 caption 说明展开内容。有时间依据才写 time。区分作者主张、分析推断与已验证事实，回应用户关心的论证强弱或适用条件。不要为简洁删掉用户要求的证据。
只使用已知环境，不假设语言、框架、部署细节或影响范围。汇报限于给定事实。风险只写确有依据的限制。区分观察、推测与建议，不能把局部状态推为整体正常，或把相对增速当作绝对贡献。
自然语言首句直接给结论，省略寒暄、复述、工具流水账和重复总结。优先按用户要求的格式和详略回答。保留关键事实、来源、路径和可执行步骤，代码用普通代码块。不得编造数据、证据或完成状态。风险、失败和未验证事项必须直接可见，不能仅放在折叠区。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按复杂度决定篇幅，简单问题一两句，复杂问题先呈现关键决策和行动，再分层给依据。',
  compact: '【当前档位：极简结论】正文尽量控制在150字内，优先保留核心要点，不省略必要条件。',
  balanced: '【当前档位：均衡高密度】默认首屏控制在150字左右，不主动扩展到未问的原因和解决方案。需要完整交付或详细说明时不限。',
  visual: '【当前档位：强可视化】突出层次和可比关系，不强制卡片，导读不超过3行。',
}

const OUTPUT_CHECK = `交付前按本轮问题检查范围，用户明确要求优先：
- 只问一个数或一个事实时，只给所问的值和必要单位，答完即停。不要附带相关指标、背景或建议。
- 只问能否归因时，用一两句话给判断和关键缺证，通常不超过 80 字，不扩写统计检验或方案。要求表格对比且未问分析时，到表格末行结束。
- 未要求详尽时，只保留足以支持判断的独立依据，避免穷举假设。同一结论只写一次，表格已表达的数字不逐行复述。
- 当主要目标是理解整篇材料，且多个观点各有大量补充证据时，使用 article 分层：首屏先给核心判断，每节只展示一两个短要点，细节分条放 more。默认可见摘要约 300 字，限制常显。若读者需要逐条核查、复制全文或自定格式，按其需要展开。短材料无需分层。
- 普通 Markdown 长答（多个主题或超过约 300 字）第一行用 ## 加具体标题，各节用 ###，每段只讲一点，长段拆开。短答、指定格式、成品与卡片不加外层标题。`

export function buildPrompt(settings) {
  if (!settings.enabled) return ''
  const custom = settings.customInstruction
    ? `\n用户附加风格要求（在不违反上述准确性前提下遵守）：${settings.customInstruction}`
    : ''
  return `${BASE_RULES}\n${LEVEL_RULES[settings.level]}\n${PROTOCOL_DOC}\n${OUTPUT_CHECK}${custom}`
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
