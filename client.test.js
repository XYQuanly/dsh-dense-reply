import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { apply, buildPrompt } from './index.js'

// Exercise the registered fence through a minimal synchronous DSH/React adapter.
function render(data, inputActions, streaming = false, active = 'zh-CN') {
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
      locale: { getSnapshot: () => ({active}) }, effect() {}, configForms: { get() {} },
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
  const sections = []
  const config = { level: 'balanced', customInstruction: 'XYZ' }
  apply({ inject([name], fn) {
    if (name === 'systemPrompt') fn({ effect: f => f(), systemPrompt: { section(s) { sections.push(s) } } })
  } }, config)
  assert.match(sections.map(s=>s.text()).join(''), /XYZ/)
  config.enabled = false
  assert.equal(sections.map(s=>s.text()).join(''), '')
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
  let command
  const sections = []
  const config = { enabled: false, customInstruction: 'keep' }
  apply({
    fiber: { entry: {} },
    get: () => ({ edit: (_, fn) => Object.assign(config, fn(config)) }),
    inject([name], fn) {
      if (name !== 'settings') fn({ effect: f => f(),
        commands: { register(c) { command = c } }, systemPrompt: { section(s) { sections.push(s) } } })
    },
  }, config)
  assert.equal((await command.handler({ rawInput: 'auto' })).kind, 'success')
  assert.deepEqual(config, { enabled: true, level: 'auto', customInstruction: 'keep' })
  assert.match(sections.map(s=>s.text()).join(''), /当前档位：自动/)
  assert.match(sections.map(s=>s.text()).join(''), /chart/)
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

test('missing host schema must not register a partial schema', async () => {
  const { Config, readSettings } = await import('./index.js')
  if (Config !== undefined) {
    assert.equal(Config.type, 'object')
    for (const key of ['enabled', 'level', 'customInstruction']) assert.ok(Config.dict[key].meta.volatile)
  }
  assert.equal(readSettings({}, { customInstruction: '🚀'.repeat(801) }).customInstruction, '🚀'.repeat(800))
})
test('delegated prompts are empty and all dense examples are real cards', () => {
  const sections = []
  apply({ inject([name], fn) {
    if (name === 'systemPrompt') fn({ effect: f => f(), systemPrompt: { section(s) { sections.push(s) } } })
  } }, {})
  const context = origin => ({ session: { header: { origin } } })
  assert.equal(sections.map(s=>s.text(context('subagent'))).join(''), '')
  for (const level of ['compact', 'balanced', 'auto', 'visual']) {
    const prompt = buildPrompt({ enabled: true, level })
    const examples = [...prompt.matchAll(/```dense\s*([^\x60]+)```/g)]
    assert.deepEqual(examples.map(m => JSON.parse(m[1]).kind), ['article', 'result'])
    for (const [, code] of examples) assert.equal(render(code).nodes[0].type, 'section')
  }
  assert.match(sections.map(s=>s.text(context('user'))).join(''), /主目标/)
})
test('supported aliases preserve content in the card and clipboard', async () => {
  for (const [kind, row, parts] of [
    ['steps', {desc:'restart'}, ['restart']], ['steps', {title:'run',note:'verify'}, ['run','verify']],
    ['flow', {name:'review',desc:'check'}, ['review','check']],
    ['kv', {key:'RAM',value:'16GB'}, ['RAM','16GB']],
    ['metrics', {name:'QPS',value:0}, ['QPS','0']],
    ['proscons', {type:'con', text:'cost'}, ['代价','cost']],
    ['result', {text:'plain'}, ['01','plain']],
  ]) {
    const card = render({kind,items:[row]})
    assert.equal(card.nodes[0].type, 'section',kind)
    await card.click('dr-iconbtn')
    for (const part of parts) assert.ok(card.text.includes(part) && card.copied.includes(part), kind + part)
  }
})
test('ambiguous, nested and oversized rows offer the exact original for copying', async () => {
  for (const [kind,row] of [
    ['proscons',{text:'missing'}], ['proscons',{side:'neutral',text:'unknown'}],
    ['compare',{name:'A',cells:[{score:95}]}], ['steps',{unknown:'x'}],
    ['summary',{label:'x',value:{a:1}}], ['metrics',{label:'x'}], ['flow',{title:'ok',detail:{x:1}}],
  ]) {
    const code = JSON.stringify({kind,items:[row]})
    const card = render(code)
    assert.ok(card.text.includes(code), kind)
    await card.click('dr-iconbtn')
    assert.equal(card.copied, code)
  }
  assert.equal(render({items:Array(10001).fill('x')}).nodes[0].type,'div')
})
test('empty optional evidence is allowed, empty mandatory points are not', () => {
  const data = {kind:'article',title:'T',items:[{heading:'H',points:['A'],more:[]}]}
  assert.equal(render(data).nodes[0].type, 'section')
  data.items[0].points = []
  assert.equal(render(data).nodes[0].type, 'div')
})
test('nonempty draft gets a separator without replacing the draft', async () => {
  const span={start:8,end:8,draftRev:1}
  let inserted
  await render({items:['x'],followups:['why']},{
    captureInsertion:()=>span, insertText(text,pos){assert.equal(pos,span); inserted=text},
  }).click('dr-chip')
  assert.equal(inserted,'\nwhy')
})

test('English copy follows the card locale including inferred headers', async () => {
  const table = render({kind:'compare',items:[[1]]}, null, false, 'en-US')
  await table.click('dr-iconbtn')
  assert.match(table.copied, /^Item \| Dimension 1/)
  const card = render({kind:'proscons', items:[{type:'con',text:'risk'}]}, null, false, 'en-US')
  await card.click('dr-iconbtn')
  assert.equal(card.copied,'Cons: risk')
})

test('mixed compare retains named cells in either order, rejecting ambiguous collisions', async () => {
  const a = {name:'A',cells:[5],status:'draft'}
  const b = {name:'B',Price:7,status:'ready'}
  for (const items of [[a,b],[b,a]]) {
    const card = render({kind:'compare',columns:['Price'],items})
    assert.match(card.text,/draft/)
    await card.click('dr-iconbtn')
    assert.match(card.copied,/A \| 5 \| draft/)
    assert.match(card.copied,/B \| 7 \| ready/)
  }
  for (const columns of [['Price'],['Price','Price']]) {
    const conflict = {kind:'compare',columns,items:[{...a,Price:9}]}
    const card = render(conflict)
    await card.click('dr-iconbtn')
    assert.equal(card.copied, JSON.stringify(conflict))
  }
  const extra = render({kind:'compare',items:[{name:'A',cells:[0,false],stage:'draft'}]})
  await extra.click('dr-iconbtn')
  assert.match(extra.copied,/A \| 0 \| false \| draft/)
})
test('article full copy includes evidence headings but not suggested actions', async () => {
  const card = render({kind:'article',title:'a',items:['One','Two'].map(c=>({
    heading:'H',points:['p'],caption:c,more:['evidence']
  })),followups:['send this']})
  await card.nodes.find(n=>n.props?.['data-copy']==='full').props.onClick()
  assert.match(card.copied,/One.*evidence.*Two.*evidence/s)
  assert.doesNotMatch(card.copied,/send this/)
})
test('step and flow statuses have visible and copied text in both locales', async () => {
  for (const kind of ['steps','flow']) for (const [locale,label] of [['zh','警告'],['en','Warning']]) {
    const card=render({kind,items:[{title:'X',status:'warn'}]},null,false,locale)
    assert.ok(card.text.includes(label))
    await card.click('dr-iconbtn')
    assert.ok(card.copied.includes(label))
  }
})
test('metric delta zero and numeric ratios survive copy and display', async () => {
  const card=render({kind:'metrics',items:[{value:8,delta:0,ratio:.25}]})
  assert.match(card.text,/0.*25%/)
  await card.click('dr-iconbtn')
  assert.match(card.copied,/\(0\).*25%/)
})
test('oversized source or expanded details retain exact source without building rows', async () => {
  for (const body of ['x'.repeat(132000),'Line\n'.repeat(2000)]) {
    const raw=JSON.stringify({items:['x'],details:[body]})
    const card=render(raw)
    assert.ok(card.nodes.some(n=>n.props?.['data-copy']==='source'))
    await card.click('dr-iconbtn')
    assert.equal(card.copied,raw)
  }
})

test('switching modes changes only the small variable section and off clears every section', () => {
  const sections = []
  const config = { level:'balanced', customInstruction:'x'.repeat(800) }
  apply({inject([name], fn) {
    if (name==='systemPrompt') fn({effect:f=>f(),systemPrompt:{section:s=>sections.push(s)}})
  }},config)
  const read = () => sections.map(s=>s.text())
  const initial = read()
  assert.equal(new Set(sections.map(s=>s.name)).size,3)
  for (const level of ['compact','auto','visual','balanced']) {
    config.level = level
    const current = read()
    assert.equal(current[0],initial[0])
    assert.equal(current[2],initial[2])
    assert.ok(Buffer.byteLength(current[1]) < 470)
    assert.equal(current.filter(Boolean).join('\n'),buildPrompt({...config,enabled:true}))
  }
  config.enabled = false
  assert.ok(read().every(s=>!s))
})
