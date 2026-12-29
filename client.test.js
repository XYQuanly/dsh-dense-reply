import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { apply, buildPrompt } from './index.js'

// Exercise the registered fence through a minimal synchronous DSH/React adapter.
function render(data, inputActions, streaming = false) {
  let fence, copied
  const react = {
    createElement(type, props, ...children) {
      return typeof type === 'function' ? type(props) : { type, props, children }
    },
    useState: x => [x, () => {}], useRef: current => ({ current }),
    useEffect() {}, useMemo: fn => fn(), useSyncExternalStore: (_, get) => get(),
  }
  const loader = { load({ factory }) {
    factory(() => react).apply({
      effect() {}, configForms: { get() {} },
      slots: { inject: (_, fn) => fn(), register(options, component) {
        if (options.key === 'dense') fence = component
      } },
    })
  } }
  vm.runInNewContext(readFileSync(new URL('./client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: loader }, setTimeout() {}, clearTimeout() {},
    navigator: { clipboard: { async writeText(value) { copied = value } } },
  })
  const code = typeof data === 'string' ? data : JSON.stringify(data)
  const root = fence({ code, inputActions, streaming })
  const nodes = []
  function walk(node) {
    if (Array.isArray(node)) return node.map(walk).join('')
    if (!node?.children) return String(node ?? '')
    nodes.push(node)
    return walk(node.children)
  }
  return { nodes, text: walk(root), get copied() { return copied },
    click: cls => nodes.find(n => n.props?.className === cls).props.onClick() }
}

test('compare keeps later keys and aligns copied rows', async () => {
  const card = render({ kind: 'compare', items: [{ name: 'A', cost: 0 }, { name: 'B', fast: false }] })
  assert.match(card.text, /fast/)
  await card.click('dr-iconbtn')
  assert.match(card.copied, /cost \| fast\nA \| 0 \| —\nB \| — \| false/)
})
test('short headers do not truncate positional cells', async () => {
  const card = render({ columns: ['x'], rows: [[1, 2], { name: 'B', cells: [3] }] })
  assert.match(card.text, /2/)
  await card.click('dr-iconbtn')
  assert.match(card.copied, /1 \| 2\nB \| 3 \| —/)
})
test('trailing comma recovery preserves punctuation inside strings', () => {
  assert.ok(render('{"items":["a,}b,]c",],}').text.includes('a,}b,]c'))
})
test('unusable input stays readable, incomplete streaming shows placeholder', () => {
  assert.match(render('{"unknown":"keep me"}').text, /keep me/)
  assert.match(render('{', null, true).text, /正在生成/)
})
test('followup works with draft-only actions and never submits', async () => {
  let draft
  await render({ items: ['x'], followups: ['why'] }, {
    setDraft(q) { draft = q }, submit() { assert.fail() },
  }).click('dr-chip')
  assert.equal(draft, 'why')
})
test('live prompt honors config changes and off', () => {
  let section
  const config = { level: 'balanced', customInstruction: 'XYZ' }
  apply({ inject([name], fn) {
    if (name === 'systemPrompt') fn({ effect: f => f(), systemPrompt: { section(s) { section = s } } })
  } }, config)
  assert.match(section.text(), /XYZ/)
  config.enabled = false
  assert.equal(section.text(), '')
})
test('stale insertion preserves the draft and copies the suggestion', async () => {
  let draft = 'existing'
  const card = render({ items: ['x'], followups: ['why'] }, {
    captureInsertion: () => ({}), insertText: async () => false,
    setDraft(q) { draft = q },
  })
  await card.click('dr-chip')
  assert.equal(draft, 'existing')
  assert.equal(card.copied, 'why')
})
test('sparse table falls back to source before allocating a large grid', () => {
  const items = Array.from({ length: 101 }, (_, i) => ({ ['col' + i]: i }))
  assert.match(render({ kind: 'compare', items }).text, /"col100":100/)
})
for (const [kind, item] of Object.entries({
  summary: { label: 'key', value: 'sample' }, kv: { value: 'sample' },
  metrics: { value: 'sample', ratio: 0.5 }, steps: { title: 'sample' },
  flow: { title: 'sample' }, proscons: { side: 'con', text: 'sample' },
})) {
  test(kind + ' renders and copies', async () => {
    const card = render({ kind, items: [null, item] })
    assert.match(card.text, /sample/)
    await card.click('dr-iconbtn')
    assert.match(card.copied, /sample/)
  })
}

test('chart aligns mixed signs to zero and copies units', async () => {
  const card = render({ kind: 'chart', unit: '%', items: [
    { label: 'up', value: 30 }, { label: 'down', value: -10 }, { label: 'flat', value: 0 },
  ] })
  const bars = card.nodes.filter(n => n.props?.className === 'dr-fill')
  assert.deepEqual(bars.map(({ props: { style } }) => [parseFloat(style.left).toFixed(), parseFloat(style.width).toFixed()]),
    [['25','75'], ['0','25'], ['25','0']])
  await card.click('dr-iconbtn')
  assert.equal(card.copied, 'up: 30%\ndown: -10%\nflat: 0%')
})
test('all-zero chart and invalid chart data', () => {
  const chart = value => render({ kind: 'chart', items: [{ label: 'x', value }] })
  assert.equal(chart(0).nodes.find(n => n.props?.className === 'dr-fill').props.style.width, '0%')
  assert.match(chart('unknown').text, /"unknown"/)
})
test('/dense auto saves the selection and updates the live prompt', async () => {
  let command, section
  const config = { enabled: false, customInstruction: 'keep' }
  apply({
    fiber: { entry: {} },
    get: () => ({ edit: (_, fn) => Object.assign(config, fn(config)) }),
    inject([name], fn) {
      if (name !== 'settings') fn({ effect: f => f(),
        commands: { register(c) { command = c } }, systemPrompt: { section(s) { section = s } } })
    },
  }, config)
  assert.equal((await command.handler({ rawInput: 'auto' })).kind, 'success')
  assert.deepEqual(config, { enabled: true, level: 'auto', customInstruction: 'keep' })
  assert.match(section.text(), /当前档位：自动/)
  assert.match(section.text(), /chart/)
})

for (const kind of ['result', 'diagnosis', 'decision']) {
  test(kind + ' keeps risks visible, separates details and preserves multiline copies', async () => {
    const card = render({ kind, title: 'Status', items: [{ label: 'Errors', value: 0 }],
      risks: ['not verified'], details: [{title:'Logs',body:'first\nsecond'}, {title:'Ref',body:'file.txt'}] })
    assert.equal(card.nodes.filter(n => n.type === 'details').length, 2)
    assert.match(JSON.stringify(card.nodes.find(n => n.type === 'aside')), /not verified/)
    for (const mode of ['brief', 'full']) {
      await card.nodes.find(n => n.props?.['data-copy'] === mode).props.onClick()
      assert.match(card.copied, /Errors: 0/)
      assert.match(card.copied, /not verified/)
      assert.equal(card.copied.includes('first\nsecond'), mode === 'full')
      assert.equal(card.copied.includes('file.txt'), mode === 'full')
    }
  })
}
test('malformed task rows, risks or detail fields fall back to the original text', () => {
  for (const extra of [{risks:[{warning:'important'}]}, {items:[{unexpected:'important'}]},
    {details:{title:'important'}}, {details:[{body:{text:'important'}}]}]) {
    const code = JSON.stringify({kind:'result',items:['ok'],...extra})
    assert.ok(render(code).text.includes(code))
  }
})

test('legacy warning details are promoted without hiding normal evidence', async () => {
  const card = render({ items:['ok'], details:[{title:'未验证事项',body:'Android'}, {title:'证据',body:'log'}] })
  assert.equal(card.nodes.filter(n => n.type === 'details').length, 1)
  await card.click('dr-iconbtn')
  assert.match(card.copied, /Android/)
  assert.doesNotMatch(card.copied, /log/)
})

test('prompt keeps explicit user formats and verification ahead of shortcuts', () => {
  for (const level of ['auto', 'compact', 'balanced', 'visual']) {
    const prompt = buildPrompt({ enabled: true, level, customInstruction: 'CUSTOM' })
    assert.match(prompt, /遵循.*指定格式/)
    assert.match(prompt, /执行.*外部查证.*使用工具/)
    assert.match(prompt, /风险、失败和未验证项常显/)
    assert.match(prompt, /每轮.*上下文.*主目标/)
    assert.match(prompt, /不输出分类/)
    assert.match(prompt, /只问能否断定原因.*判断.*缺证/)
    assert.match(prompt, /查值只.*字段/)
    assert.doesNotMatch(prompt, /默认写 4 节|只给一张 article/)
    assert.ok(prompt.endsWith('CUSTOM'))
    assert.doesNotMatch(prompt, /undefined/)
    const example = prompt.split('```dense')[1].split('```')[0]
    const card = render(example)
    assert.equal(card.nodes[0].props['data-dense-kind'], 'article')
    assert.match(card.text, /限制/)
    assert.ok(card.nodes.some(n => n.type === 'details'))
  }
  assert.equal(buildPrompt({ enabled: false, customInstruction: 'CUSTOM' }), '')
})

test('article keeps section hierarchy, evidence and risk copy boundaries', async () => {
  const data = {kind:'article', title:'Analysis', risks:['Caution'], items:[
    {heading:'Key finding',points:['Visible'],more:['Extra evidence']}]}
  const card = render(data)
  for (const type of ['h2','h3','details']) assert.ok(card.nodes.some(n => n.type === type))
  await card.click('dr-iconbtn')
  assert.match(card.copied, /Caution/)
  assert.doesNotMatch(card.copied, /Extra evidence/)
  await card.nodes.find(n => n.props?.['data-copy']==='full').props.onClick()
  assert.match(card.copied, /Extra evidence/)
  data.items[0].points = 'malformed'
  assert.ok(render(data).text.includes('malformed'))
})

test('invalid article structure keeps the original source available', () => {
  for (const row of [{heading:'A',points:[]}, {heading:'A',points:['x'],more:'lost'}, {points:['x']}]) {
    const raw = JSON.stringify({kind:'article',title:'Title',items:[row]})
    assert.ok(render(raw).text.includes(raw))
  }
})
test('article preserves timestamps and all section evidence in full copy', async () => {
  const card = render({kind:'article',title:'Title',lead:'Intro',items:[
    {heading:'Reason',time:'01:00',points:['A'],more:['B','C']},
    {heading:'Effect',time:'02:00',points:['D'],more:['E']},
  ]})
  assert.equal(card.nodes.filter(n => n.type === 'details').length, 2)
  await card.nodes.find(n => n.props?.['data-copy'] === 'full').props.onClick()
  assert.match(card.copied, /Intro[\s\S]*01:00[\s\S]*B[\s\S]*C[\s\S]*02:00[\s\S]*E/)
})

test('ordinary Chinese prose breaks only between sentences and is reversible', () => {
  const source = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
  const start = source.indexOf('function splitParagraph(')
  const end = source.indexOf('// The native path', start)
  const split = vm.runInNewContext(source.slice(start, end) + '\nsplitParagraph')
  const plain = ('示例文本'.repeat(17) + '。').repeat(3)
  const display = split(plain)
  assert.equal(display.split('\n').length, 3)
  assert.equal(display.replaceAll('\n', ''), plain)
  for (const text of ['短句。', '“' + plain + '”', plain + 'https://example.org',
    plain + '\n原文换行', JSON.stringify({text:plain}), '（' + plain + '）']) {
    assert.equal(split(text), text)
  }
})

test('each density retains scope, attribution and explicit deliverable constraints', () => {
  for (const level of ['auto','balanced','compact','visual']) {
    const prompt = buildPrompt({ enabled:true, level })
    for (const phrase of ['衍生值','来源','按实报结果','diagnosis','decision','result',
      '短答、指定格式、成品和卡片不加外层标题','## 具体主题','### 小标题']) {
      assert.ok(prompt.includes(phrase), phrase)
    }
  }
})

test('built-in instruction budget and catalogue selection are stable', () => {
  for (const level of ['compact','balanced','auto','visual']) {
    const settings = {enabled:true, level}
    const prompt = buildPrompt(settings)
    const extra = ['auto','visual'].includes(level)
    // Bytes are a deterministic regression guard, never reported as provider tokens.
    assert.ok(Buffer.byteLength(prompt) <= (extra ? 2300 : 1900))
    for (const kind of ['chart','compare','metrics','steps','flow','proscons']) {
      assert.equal(prompt.includes(kind), extra)
    }
    assert.equal(buildPrompt(settings), prompt)
    const customInstruction = 'A'.repeat(800)
    assert.ok(buildPrompt({...settings,customInstruction}).endsWith(customInstruction))
    assert.equal(buildPrompt({...settings,enabled:false,customInstruction}), '')
  }
  assert.equal(buildPrompt({enabled:true,level:'unknown'}),buildPrompt({enabled:true,level:'balanced'}))
})
