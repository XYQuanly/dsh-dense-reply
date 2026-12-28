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

const PROTOCOL_DOC = `复杂内容按需用一个顶层 dense 代码块，内含合法 JSON。示例（仅演示格式）：
\`\`\`dense
{"kind":"result","title":"构建完成","items":[{"label":"验证","value":"8 项通过"}],"risks":["未验证移动端"],"details":[{"title":"环境","body":"Node 22"}]}
\`\`\`
title 或 lead 直接给结论。risks 为风险、失败、限制和未验证项的字符串数组，常显；details 按主题独立折叠，只放补充依据。followups 可给 1~3 条追问字符串。
按任务选 kind，items 为数组：
- result 交付（改动、产物路径、测试结果）、diagnosis 排障（原因或假设、证据、修复、复测）、decision 决策（推荐理由、代价、适用边界）、summary 要点：每项 {label,value,note?}，按需覆盖括号中内容。
- compare 对比：顶层 columns 列名数组，项 {name,cells:[按列顺序],best:true或false}。
- chart 同单位条形图：顶层 unit，项 {label,value:数字}；metrics 指标：{label,value,unit,delta,ratio:0到1}。
- steps 步骤或 flow 流程：{title,detail,status:done|active|todo|warn}；proscons 利弊：{side:pro|con,text}。`

const BASE_RULES = `首句或卡片标题直接给结论，省略寒暄、复述、工具流水账和重复总结。优先按用户要求的格式和详略回答。简单问题直接用短句或列表，不用卡片。正文不重复卡片。保留关键事实、来源、路径和可执行步骤，代码用普通代码块。不得编造数据、证据或完成状态。风险、失败和未验证事项必须直接可见，不能仅放在折叠区。`

const LEVEL_RULES = {
  auto: '【当前档位：自动】按复杂度决定篇幅，简单问题一两句，复杂问题先呈现关键决策和行动，再分层给依据。',
  compact: '【当前档位：极简结论】正文尽量控制在150字内，最多4个要点或一张卡，不省略必要条件。',
  balanced: '【当前档位：均衡高密度】正文尽量控制在250字内，优先简短结论和必要依据。',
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
