import path from 'node:path'
import { pathToFileURL } from 'node:url'

const LEVELS = ['auto', 'compact', 'balanced', 'visual']
const SECTION_NAME = 'plugin:dense-reply'

/** Load schemastery (ESM entry) from the running DSH installation without npm downloads. */
async function loadSchemastery() {
  try {
    const { default: z } = await import('@deepseek-ai/schemastery')
    if (typeof z?.object === 'function') return z
  } catch {
    // A local bundle may be outside the host's module resolution tree.
  }
  const dirs = []
  if (process.env.DSH_INSTALL_DIR) {
    const dshDir = process.env.DSH_INSTALL_DIR
    dirs.push(dshDir, path.join(dshDir, 'node_modules'), path.resolve(dshDir, '..', '..'))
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

async function buildConfigSchema() {
  const z = await loadSchemastery()
  // DSH skips undefined Config. A partial Standard Schema breaks volatileForm
  // for every plugin sharing the settings service.
  if (!z) return undefined
  return z.object({
    enabled: z.boolean().default(true).volatile(),
    level: z.union(LEVELS).default('balanced').volatile(),
    customInstruction: z.string().description('最多注入前 800 个字符 / First 800 characters only').default('').volatile(),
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
    customInstruction: Array.from(String(readField(effective.customInstruction, '') ?? '').trim()).slice(0, 800).join(''),
  }
}

// Keep one stable prefix across turns. DSH keeps prior section revisions in history.
const CORE = `每轮结合上下文判断主目标，不输出分类。遵循用户指定格式和详略。材料足够时直接回答，核查所给资料无需工具。需要实际执行、外部查证时正常使用工具，按实报结果。风险、失败和未验证项常显。
按用户语言作答。工具间播报用一句白话讲动作和目的，省略路径和术语。闲聊自然，其余结论先行，免寒暄与重复。查值只答所问字段和单位，明确要求才计算衍生值。成品直接交付，勿添加未给的原因、日期或承诺。讲解举一例，调研标来源和局限，决策先给推荐与取舍。未指定格式时对比可用表。`

const ARTICLE = `未指定格式时，整篇长文或口播稿解读默认用 dense。区分作者主张与事实，评价论证。短标题，lead一句。按观点分节，每节一句要点，证据入more。time只填原文播放时间码，无则省略。
\`\`\`dense
{"kind":"article","title":"主旨","lead":"核心判断","items":[{"heading":"观点","time":"mm:ss–mm:ss","points":["短判断"],"more":["依据"]}],"risks":["限制"]}
\`\`\``

const CARDS = `交付result、诊断diagnosis、决策decision可用以下 dense 围栏，替换kind。
\`\`\`dense
{"kind":"result","title":"结论","items":[{"label":"事项","value":"结果"}],"risks":["限制"]}
\`\`\``

const CHECK = `操作或排障选一条路径，写必要动作与检查点，末尾给验收。限时流程只列时间表和验收。
普通 Markdown 长答超过300字，首行用 ## 具体主题，接一句结论，用 ### 小标题分节、短段和**加粗重点**。短答、指定格式、成品和卡片不加外层标题。
只问能否断定原因时严格一行，不超过80字，只给判断与关键缺证，不展开排查。通知未给原因直接省略。`

// The optional catalogue is a preference, never a classifier or an extra model call.
const VISUAL = `可选 dense 卡片按 kind 填 items。summary/kv 项 {label,value,note}。chart 同单位条形图顶层 unit，项 {label,value:数字}。metrics 项 {label,value,unit,delta,ratio:0到1}。compare 顶层 columns，项 {name,cells,best}。steps 或 flow 项 {title,detail,status:done|active|todo|warn}。proscons 项 {side:pro|con,text}。details:[{title,body}] 只收补充依据。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按需展开。',
  compact: '极简，尽量150字以内。',
  balanced: '均衡，通常300字以内。',
  visual: '突出层次和比较关系。',
}

// DSH records a replacement reminder for each changed section. Keep the
// catalogue, examples and private custom text out of unrelated mode changes.
const BASE = [CORE, ARTICLE, CARDS, CHECK].join('\n')
const sections = [
  [SECTION_NAME, () => BASE],
  [SECTION_NAME + ':mode', ({ level }) => {
    const rule = Object.hasOwn(LEVEL_RULES, level) ? LEVEL_RULES[level] : LEVEL_RULES.balanced
    return level === 'auto' || level === 'visual' ? VISUAL + '\n' + rule : rule
  }],
  [SECTION_NAME + ':custom', ({ customInstruction }) =>
    customInstruction ? '用户附加风格要求：' + customInstruction : ''],
]

export function buildPrompt(settings) {
  if (!settings.enabled) return ''
  return sections.map(([, get]) => get(settings)).filter(Boolean).join('\n')
}

export function apply(ctx, config) {
  const read = () => readSettings(ctx, config)

  ctx.inject(['systemPrompt'], (child) => {
    sections.forEach(([name, get], index) => {
      child.effect(() => child.systemPrompt.section({
        name,
        order: 10150 + index,
        interpolate: false,
        text(context) {
          if (context?.session?.header?.origin === 'subagent') return ''
          const settings = read()
          return settings.enabled ? get(settings) : ''
        },
      }), name)
    })
  })

  // Opt into Settings page form projection (all fields are volatile, so no restart).
  if (Config) ctx.inject(['settings'], (child) => {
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
      description: '切换回复密度 / Set reply density',
      input: { hint: 'auto | compact | balanced | visual | off' },
      handler: async (invocation) => {
        const arg = invocation.rawInput.trim().toLowerCase()
        const labels = { auto: '自动', compact: '极简结论', balanced: '均衡高密度', visual: '强可视化', off: '已关闭' }
        if (!LEVELS.includes(arg) && arg !== 'off') {
          const cur = read()
          return {
            kind: 'success',
            text: `当前 / Current: ${cur.enabled ? labels[cur.level] + ' (' + cur.level + ')' : '已关闭 (off)'}。 \`/dense auto\`、\`/dense compact\`、\`/dense balanced\`、\`/dense visual\`、\`/dense off\``,
          }
        }
        const editor = ctx.get('configEditor')
        const entry = ctx.fiber?.entry
        if (!editor || !entry) return { kind: 'error', text: '无法在线保存 / Live settings unavailable.' }
        try {
          if (arg === 'off') await editor.edit(entry, (current) => ({ ...current, enabled: false }))
          else await editor.edit(entry, (current) => ({ ...current, enabled: true, level: arg }))
          return { kind: 'success', text: `回复密度 / Reply density: **${labels[arg]} (${arg})** · 下一条生效 / Applies next turn.` }
        } catch (error) {
          return { kind: 'error', text: `切换失败 / Update failed: ${String(error?.message ?? error)}` }
        }
      },
    }), 'dense-reply: /dense command')
  })
}
