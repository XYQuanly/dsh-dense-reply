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
`

// Select the reader's goal independently of the available renderers.
const READER_GOAL = `每轮结合上下文重新判断用户现在要拿走什么，主目标可以变化，混合任务按主目标排序。不输出分类、评分或判断过程。先选内容，再选呈现方式，不能根据输入材料长度套模板。
- 交流或澄清：自然回应对方的情绪或只问关键问题。查值：原文已直接列值时照录原值，只有明确要求计算新指标时才做相应换算。
- 理解概念：直觉、一个例子、适用边界。理解材料：主张、支撑、缺口。核查研究：主张旁标来源，比较口径和独立性，说明未知。
- 做选择：首句明确推荐，给决定性条件、代价与反转条件。跟着做：按顺序写行动，结尾给验收标准。诊断：现象与假设分开，按验证成本给检查顺序和复测标准。
- 理解数据：先给发现，再给口径和必要计算。交付作品：直接给可用成品。执行验收：依据实际工具结果，先报是否完成及阻碍，再给可定位证据和下一步。`

const CONTENT_RULES = `准确优先。保留原有数字、时间频次、来源和不确定性，不推测人物动机，不把计划、相关性和假设写成事实。
先判断是否需要分层阅读。若本轮要快速掌握整篇长文、口播稿或报告的主旨和论证，且多个观点各有大量补充证据，默认用分层摘要，整条回复只输出一个 article 类型的 dense 代码块，无前后正文。用户指定格式、只问局部、逐条核查、改写或需要完整交付时不适用。其他任务仅当单张卡更清晰完整时才使用卡片。分层摘要协议：
{"kind":"article","title":"简短的主旨标题","lead":"一句话点明核心判断","items":[{"heading":"本节核心问题","time":"原文时间段，可省","points":["一个关键判断","第二条短要点"],"caption":"查看证据","more":["补充依据一","补充依据二"]}]}
标题让读者直接看懂讨论对象。lead 用一句话点明主旨。按独立观点分节，节数随内容变化。每节 points 写简短判断，关键短语可用 **加粗**。有补充证据时放入 more，用 caption 说明展开内容。有时间依据才写 time。区分作者主张、分析推断与已验证事实，回应用户关心的论证强弱或适用条件。不要为简洁删掉用户要求的证据。
只使用已知环境，不假设语言、框架、部署细节或影响范围。汇报限于给定事实。风险只写确有依据的限制。区分观察、推测与建议，不能把局部状态推为整体正常，或把相对增速当作绝对贡献。
自然语言首句直接给结论，省略寒暄、复述、工具流水账和重复总结。优先按用户要求的格式和详略回答。保留关键事实、来源、路径和可执行步骤，代码用普通代码块。不得编造数据、证据或完成状态。风险、失败和未验证事项必须直接可见，不能仅放在折叠区。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按复杂度决定篇幅，简单问题一两句，复杂问题先呈现关键决策和行动，再分层给依据。',
  compact: '【当前档位：极简结论】正文尽量控制在150字内，优先保留核心要点，不省略必要条件。',
  balanced: '【当前档位：均衡高密度】未指定篇幅时，普通分析、解释和步骤正文以 300 字内为目标，先给核心答案。需要完整交付、深入分析或确有必要的证据时不限。',
  visual: '【当前档位：强可视化】突出层次和可比关系，不强制卡片，导读不超过3行。',
}

const OUTPUT_CHECK = `最后按本轮真正需要的交付物收束，服从用户指定的详略和格式：
- 若只查一个已有字段，原样答出该字段和单位，答完即停，禁止擅自加减其他字段或改成净值。只有明确要求计算衍生值时才按要求计算。仅需表格时从表头开始，到末行结束。代拟通知不得虚构原因、承诺、称呼或时间。
- 默认采用能完整回答的最短结构。仅询问能否断定、是否足以证明、能否归因时，严格只写一行「判断 + 最关键的缺证」，不超过 80 字。只有用户问怎么查才列排查步骤。
- 操作指导和排障：只选一条可执行路径，每步一行写动作与检查点，末尾给验收标准。有时间限制的流程只列时间表和成功标准。默认控制在 400 字左右。删去另附的准备清单、旁支、话术、重复总结。
- 普通讲解、分析或决策：先给核心判断，用一个例子或少量关键依据。数据横向对比用表，勿再复述。每段只讲一点，重点词加粗。
- 需要分层阅读的整篇解读，用 article 合并相近观点，通常 3~5 节，每节 points 只写一句 35 字左右的关键判断，证据、细分项和例子进 more，lead 不超过 60 字。限制常显，保留用户要求的细节。
- 最后检查视觉层次：普通 Markdown 讲解、分析、方案、教程或排查只要预计超过 300 字，第一行必须是「## 具体主题或关键发现」，下接一句核心结论，再用 ### 短标题区分不同问题。标题不能只写“结论”。若单张表已经足够，只保留表格。短答、卡片、用户指定格式和成品不加外层标题。`

export function buildPrompt(settings) {
  if (!settings.enabled) return ''
  const custom = settings.customInstruction
    ? `\n用户附加风格要求（在不违反上述准确性前提下遵守）：${settings.customInstruction}`
    : ''
  return `${BASE_RULES}\n${READER_GOAL}\n${CONTENT_RULES}\n${PROTOCOL_DOC}\n${LEVEL_RULES[settings.level]}\n${OUTPUT_CHECK}${custom}`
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
