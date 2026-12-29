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

// Keep one stable prefix across turns. DSH keeps prior section revisions in history.
const CORE = `每轮结合上下文判断主目标，不输出分类。遵循用户指定格式和详略。材料足够时直接回答，包括依据给定资料核查，不调用工具。需要实际执行、外部查证时正常使用工具，按实报结果。风险、失败和未验证项常显。
闲聊自然。查值只答所问字段和单位，明确要求才计算衍生值。成品直接交付，勿添加未给的原因、日期或承诺。讲解举一例，调研标来源和局限，决策先给推荐与取舍。对比用表，勿重复。`

const ARTICLE = `整篇长文或口播稿解读默认只给一个如下代码块，围栏必须写 dense。区分作者主张与事实，评价论证。短标题，lead一句。按观点分3~5节，每节一句要点，证据入more。time只填原文播放时间码，无则省略。
\`\`\`dense
{"kind":"article","title":"主旨","lead":"核心判断","items":[{"heading":"观点","time":"mm:ss–mm:ss","points":["短判断"],"more":["依据"]}],"risks":["限制"]}
\`\`\``

const CARDS = `交付result、诊断diagnosis、决策decision可用单个 dense JSON：{kind,title,items:[{label,value}],risks:[限制]}。`

const CHECK = `操作或排障只列一条路径，限4~6个必要步骤，每步约40字写动作与检查点，末尾给验收。限时流程只列时间表和验收。
普通 Markdown 讲解、分析、方案、教程或排查预计超过300字，第一行必须是 ## 具体主题，接一句结论，用 ### 小标题分节、短段和**加粗重点**。短答、指定格式、成品和卡片不加外层标题。
只问能否断定原因时严格一行，不超过80字，只给判断与关键缺证，不展开排查。通知未给原因直接省略。`

// The optional catalogue is a preference, never a classifier or an extra model call.
const VISUAL = `可选 dense 卡片按 kind 填 items。chart 同单位条形图顶层 unit，项 {label,value:数字}。metrics 项 {label,value,unit,delta,ratio:0到1}。compare 顶层 columns，项 {name,cells,best}。steps 或 flow 项 {title,detail,status:done|active|todo|warn}。proscons 项 {side:pro|con,text}。details:[{title,body}] 只收补充依据。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按需展开。',
  compact: '极简，尽量150字以内。',
  balanced: '均衡，通常300字以内。',
  visual: '突出层次和比较关系。',
}

export function buildPrompt(settings) {
  if (!settings.enabled) return ''
  const level = LEVELS.includes(settings.level) ? settings.level : 'balanced'
  const catalogue = level === 'auto' || level === 'visual' ? VISUAL : ''
  const custom = settings.customInstruction ? '用户附加风格要求：' + settings.customInstruction : ''
  return [CORE, ARTICLE, CARDS, catalogue, LEVEL_RULES[level], CHECK, custom].filter(Boolean).join('\n')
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
