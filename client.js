window.__ModuleLoader__.load({
  id: 'dsh-dense-reply',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useMemo, useEffect, useRef, useSyncExternalStore } = React

    const DICTS = {
      zh: {
        'toggle': '展开或收起', 'expandAll': '展开全部', 'collapseAll': '收起全部', 'tag.article': '长文解读', 'tag.result': '工作成果', 'tag.diagnosis': '故障诊断', 'tag.decision': '方案决策', 'risks': '风险与限制', 'brief': '复制摘要', 'full': '复制全文',
        'tag.chart': '数据对比', 'level.auto': '自动', 'theme': '卡片主题', 'system': '跟随', 'paper': '纸白', 'ink': '墨夜',
        'tag.summary': '要点速览', 'tag.kv': '要点', 'tag.compare': '方案对比', 'tag.metrics': '核心指标',
        'tag.steps': '执行步骤', 'tag.flow': '流程', 'tag.proscons': '利弊分析',
        'details': '详细依据与推导', 'best': '推荐', 'pro': '优势 / 收益', 'con': '代价 / 风险',
        'streaming': '正在生成信息卡片…', 'parseFail': '卡片数据格式异常 · 点击查看原文',
        'source': '复制原文', 'item': '项目', 'dimension': '维度', 'copy': '复制', 'copied': '已复制', 'copyFail': '复制失败',
        'dock.title': '回复密度', 'level.compact': '极简', 'level.balanced': '均衡', 'level.visual': '图表', 'level.off': '关闭',
        'tip.auto': '按问题调整详略',
        'tip.compact': '只看核心要点',
        'tip.balanced': '兼顾结论与细节',
        'tip.visual': '优先用图表对比',
        'tip.off': '关闭增强排版',
        'tip.density': '切换回复密度',
        'more': '档位、主题与开关', 'resume': '恢复增强排版', 'disabled': '已关闭',
        'use.auto': '切换到自动', 'use.balanced': '切换到均衡',
        'tip.system': '跟随系统外观',
        'tip.paper': '使用纸白主题',
        'tip.ink': '使用墨夜主题',
        'status.done': '已完成', 'status.active': '进行中', 'status.warn': '警告', 'status.blocked': '受阻', 'status.todo': '待办',
        'dock.unavailable': '配置同步中…', 'dock.readonly': '只读模式，无法切换', 'dock.saveFail': '保存失败，请核对设置',
        'followup.label': '追问：', 'draftFilled': '已填入输入框', 'draftFilledHint': '填入输入框，确认后发送',
      },
      en: {
        'toggle': 'Toggle', 'expandAll': 'Expand all', 'collapseAll': 'Collapse all', 'tag.article': 'Analysis', 'tag.result': 'Result', 'tag.diagnosis': 'Diagnosis', 'tag.decision': 'Decision', 'risks': 'Risks & limits', 'brief': 'Copy summary', 'full': 'Copy all',
        'tag.chart': 'Bar chart', 'level.auto': 'Auto', 'theme': 'Card theme', 'system': 'System', 'paper': 'Paper', 'ink': 'Ink',
        'tag.summary': 'Key takeaways', 'tag.kv': 'Key points', 'tag.compare': 'Comparison', 'tag.metrics': 'Metrics',
        'tag.steps': 'Steps', 'tag.flow': 'Flow', 'tag.proscons': 'Pros & cons',
        'details': 'Evidence & details', 'best': 'Best', 'pro': 'Pros', 'con': 'Cons',
        'streaming': 'Building card…', 'parseFail': 'Card JSON error · click to view source',
        'source': 'Copy source', 'item': 'Item', 'dimension': 'Dimension', 'copy': 'Copy', 'copied': 'Copied', 'copyFail': 'Copy failed',
        'dock.title': 'Density', 'level.compact': 'Compact', 'level.balanced': 'Balanced', 'level.visual': 'Visual', 'level.off': 'Off',
        'tip.auto': 'Adapt detail to the question',
        'tip.compact': 'Focus on key points',
        'tip.balanced': 'Balance conclusions and details',
        'tip.visual': 'Prefer charts for comparisons',
        'tip.off': 'Turn off enhanced formatting',
        'tip.density': 'Change reply density',
        'more': 'Modes, theme and power', 'resume': 'Resume formatting', 'disabled': 'Off',
        'use.auto': 'Switch to Auto', 'use.balanced': 'Switch to Balanced',
        'tip.system': 'Follow system appearance',
        'tip.paper': 'Use Paper theme',
        'tip.ink': 'Use Ink theme',
        'status.done': 'Done', 'status.active': 'In progress', 'status.warn': 'Warning', 'status.blocked': 'Blocked', 'status.todo': 'To do',
        'dock.unavailable': 'Syncing settings…', 'dock.readonly': 'Read-only session', 'dock.saveFail': 'Save failed. Check settings.',
        'followup.label': 'Follow up: ', 'draftFilled': 'Added to draft', 'draftFilledHint': 'Added to composer draft — review and send',
      },
    }

    function makeT(localeId) {
      const lang = String(localeId || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
      const dict = DICTS[lang]
      return (key) => dict[key] ?? DICTS.zh[key] ?? key
    }

    // Status accents are used ONLY on decorative bars, dots and left borders (3:1 non-text contrast),
    // never on body text. Text always uses theme label tokens for >= 7:1 readability.
    const TONE_COLORS = {
      good: 'var(--dsw-alias-state-success-primary, #8fbf9f)',
      warn: 'var(--dsw-alias-state-warn-primary, #d9a86c)',
      bad: 'var(--dsw-alias-state-error-primary, #e08a8a)',
      info: 'var(--dsw-alias-label-secondary, #a69e91)',
    }
    function toneColor(tone) { return Object.hasOwn(TONE_COLORS, tone) ? TONE_COLORS[tone] : null }

    const themeKey = 'dsh-dense-reply.theme'
    const themes = ['system', 'paper', 'ink']
    const listeners = new Set()
    let theme = 'system'
    try {
      const saved = window.localStorage.getItem(themeKey)
      if (themes.includes(saved)) theme = saved
    } catch { /* Storage may be unavailable in an embedded view. */ }
    function chooseTheme(value) {
      theme = value
      try { window.localStorage.setItem(themeKey, value) } catch { /* session only */ }
      listeners.forEach(fn => fn())
    }
    function subscribeTheme(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    }
    const useTheme = () => useSyncExternalStore(subscribeTheme, () => theme)

    // Top-level Chinese enumerations only. Preserve punctuation, parenthetical
    // semicolons, and every source character when inserting visual line breaks.
    function splitEnumeration(text) {
      if (text.length < 120 || text.includes('\n') || !text.includes('；')) return text
      const parts = []
      let depth = 0, start = 0
      for (let i = 0; i < text.length; i++) {
        if ('（(「“【'.includes(text[i])) depth++
        if ('）)」”】'.includes(text[i])) depth--
        if (depth < 0) return text
        if (depth === 0 && text[i] === '；') {
          parts.push(text.slice(start, i + 1))
          start = i + 1
        }
      }
      parts.push(text.slice(start))
      if (depth || parts.length < 3 || parts.some(v => v.trim().length < 5)) return text
      return parts.join('\n')
    }

    // Only break ordinary, unquoted Chinese prose at complete sentences.
    function splitParagraph(text) {
      if (text.length < 150 || /[\r\n“”「」『』【】（）(){}\[\]"<>\x60]|:\/\//.test(text)) return text
      const lines = []
      let start = 0
      for (let i = 0; i < text.length; i++) {
        if (text[i] === '。' && i - start >= 52 && text.length - i > 32) {
          lines.push(text.slice(start, i + 1))
          start = i + 1
        }
      }
      return [...lines, text.slice(start)].join('\n')
    }

    // The native path keeps DSH in charge of selection, Markdown, files, and copy.
    // Only completed assistant body blocks carry this source marker in 0.4.0-rc.1.
    // Preserve the original nodes and Markdown. Only add a disclosure to a
    // standalone heading immediately followed by a list in a settled reply.
    // The host owns the rows, selection and tool disclosures. Never move or rewrite
    // a message. A later tool in the same turn is required before folding any text.
    const progressActions = {
      read: ['正在阅读相关资料', 'Reading the relevant material'],
      readImage: ['正在查看图片', 'Reviewing an image'],
      search: ['正在查找需要的信息', 'Looking for information'],
      webSearch: ['正在网上查找资料', 'Searching the web'],
      webFetch: ['正在阅读网页', 'Reading a webpage'],
      edit: ['正在修改内容', 'Updating content'],
      write: ['正在保存内容', 'Saving content'],
      plan: ['正在安排接下来的步骤', 'Planning the next steps'],
      subagents: ['正在分工处理', 'Working on parallel tasks'],
      questions: ['有问题需要确认', 'A question needs your attention'],
      thinking: ['正在整理思路', 'Considering the next step'],
      tools: ['正在处理', 'Working on your request'],
    }
    function progressLabel(text, action, lang) {
      // Use the latest intent, not a file path or a quotation of past success.
      const intent = text.split(/[。；！\n]|[.!;] /).filter(Boolean).at(-1) || ''
      if (Object.hasOwn(progressActions, action) && action !== 'tools') return progressActions[action][lang]
      if (/备份|back ?up/i.test(intent)) return ['正在准备备份', 'Preparing a backup'][lang]
      if (/测试|验证|复测|校验|\b(?:test|verify|validate)\b/i.test(intent)) return ['正在检查结果', 'Checking the result'][lang]
      if (/查找|寻找|定位|\b(?:find|locate)\b/i.test(intent)) return progressActions.search[lang]
      if (/检查|核对|确认|查看|\b(?:inspect|check)\b/i.test(intent)) return ['正在核对信息', 'Checking the details'][lang]
      return (progressActions[action] || progressActions.tools)[lang]
    }

    function mountProgress(locale) {
      const flow = '[data-chat-flow]:not([data-step-process-content])'
      const rows = '[data-chat-flow-kind],[data-step-process],[data-chat-running]'
      const own = '[data-dr-progress]'
      // DSH renders decisions in the composer. Also protect inline decisions,
      // including those mounted after an ordinary tool group has been folded.
      const protectedUI = [
        '[data-approval-key]', '[data-question-key]', '[data-plan-review-key]',
        '[data-process-activity="questions"]', '[data-tool="ask_user_question"]',
        '[role="alert"]', '[role="dialog"]', '[role="alertdialog"]',
        'input:not([type="hidden"])', 'textarea', 'select', '[contenteditable="true"]',
        '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
        ':is(button,[role="button"]):not([data-process-activity],[aria-expanded],[data-tool] *,[data-variant="think"] *)'
      ].join(',')
      const interactive = protectedUI + ',a[href],button,[role="button"],[role="link"],[contenteditable=""],[tabindex]:not([tabindex="-1"])'
      function hasInteraction(el) {
        return el.matches(protectedUI) || [...el.querySelectorAll(interactive)].some(node => !node.closest(own))
      }
      function passiveRow(el) {
        const kind = el.dataset.chatFlowKind
        const process = el.hasAttribute('data-step-process') || kind === 'tool-call' ||
          (kind === 'assistant-step' && el.dataset.chatGroupPart === 'reasoning')
        return process && !el.hidden && !el.hasAttribute('data-turn-process-hidden') &&
          !el.matches(protectedUI) && !el.querySelector(protectedUI)
      }
      const pending = new Map()
      const states = new Map()
      const indexes = new WeakMap()
      let queued = false
      const clear = (state, keepPanel = false) => {
        state.draftWatch?.disconnect()
        if (!keepPanel) state.panel?.remove()
        for (const el of state.marked) el.removeAttribute('data-dr-stage')
        state.marked.clear()
      }
      const mark = (state, el, stage) => {
        el.setAttribute('data-dr-stage', stage)
        state.marked.add(el)
      }
      function render(root, header, nodes, running) {
        let state = states.get(header)
        const toggle = header?.querySelector('button[data-turn-process]')
        const active = !!running && !!header?.hasAttribute('data-chat-empty') && !toggle
        const lang = String(locale?.getSnapshot?.()?.active || 'zh').startsWith('zh') ? 0 : 1
        const closed = !!toggle && !header.hasAttribute('data-chat-empty')
        if (!closed && !active) return
        const records = []
        let draft = null, tool = null, laterReply = false, lastActivity = '', lastText = ''
        for (let i = nodes.length - 1; i >= 0; i--) {
          const el = nodes[i], kind = el.dataset.chatFlowKind
          if (el.hasAttribute('data-step-process') || kind === 'tool-call') {
            const activity = el.querySelector('[data-process-activity]')?.dataset.processActivity
            if (!lastActivity && !laterReply && activity) lastActivity = activity
            if (kind === 'tool-call' || el.querySelector('[data-chat-flow-kind="tool-call"]')) {
              tool = activity || 'tools'
              if (!lastActivity && !laterReply) lastActivity = tool
            }
            continue
          }
          if (kind !== 'assistant-step' || el.dataset.chatGroupPart === 'reasoning') {
            if (kind && kind !== 'turn-tail') tool = null
            continue
          }
          if (!tool && laterReply) continue
          const sources = el.querySelectorAll('div[data-text-interaction-source]:not([data-markdown-variant])')
          const source = sources[0]
          const text = source?.textContent.trim()
          // A settled reply without a following activity may be the final answer.
          // Leave it in its native row even if DSH hasn't cleared the running flag.
          const streaming = el.querySelector('[data-streaming]')
          if (hasInteraction(el)) {
            laterReply = true
            tool = null
            continue
          }
          if (active && !laterReply && lastActivity !== 'questions' && (!tool || streaming) && !el.hidden && !el.hasAttribute('data-turn-process-hidden') &&
              !el.querySelector('button:not([data-dr-progress] button),video,audio,[role="alert"],.dr-card,[data-markdown-variant]') &&
              (streaming || (lastActivity && lastActivity !== 'thinking' && sources.length === 1 && text && text.length <= 320))) {
            const body = streaming || source
            if (body.querySelectorAll('p').length === 1 &&
                body.textContent.trim() && body.textContent.length <= 320 &&
                !body.querySelector('a,button,svg,math,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre,table,img,textarea,hr')) draft = el
          }
          const simple = sources.length === 1 && source.childElementCount === 1 &&
            !el.querySelector('button:not([data-dr-progress] button),video,audio,[role="alert"]') &&
            source.firstElementChild.matches('p') && !source.querySelector('img,button,table,pre,textarea,.dr-card') &&
            !el.querySelector('[data-streaming],.dr-card,[data-markdown-variant="compact"]')
          if (tool && simple && text && text.length <= 320 && (active || laterReply) &&
              !el.hasAttribute('data-turn-process-hidden') && !el.hidden) {
            records.unshift(el)
            if (!laterReply) lastText = text
          }
          if ((active && streaming) || text || el.querySelector('.dr-card')) laterReply = true
          tool = null
        }
        const native = active ? nodes.filter(passiveRow) : []
        if (!records.length && !draft && !native.length) return
        const waiting = active && lastActivity === 'questions'
        const live = active && !waiting
        const detailCount = records.length + native.length
        // Include the elapsed-time strip in the disclosure, but don't count it as a step.
        if (active && detailCount && !running.querySelector(protectedUI)) native.push(running)
        // A live panel must be a sibling of the flow rows. A sticky child of an
        // assistant row is constrained by that row and scrolls away with it.
        const anchor = records[0]
        const nativeOpen = toggle?.getAttribute('aria-expanded') === 'true'
        if (!state) {
          state = { marked: new Set(), header, root }
          states.set(header, state)
        }
        state.seen = true
        if (state.nativeOpen !== nativeOpen || state.active !== active) state.open = nativeOpen
        state.nativeOpen = nativeOpen
        state.active = active
        if (draft) lastText = ''
        const title = active ? progressLabel(lastText, lastActivity, lang) : ''
        const explanation = live && lastText && lastText.length <= 68 && !/[a-zA-Z_\\/`{}<>]|接口|进程|端口|目录|依赖|配置项|参数|脚本|令牌|凭证|协议|编译|网关|服务端|客户端|终端|缓存/.test(lastText) ? lastText : ''
        const signature = [title, explanation, !!draft, records.length, detailCount, state.open, lang].join('|')
        const positioned = active ? header.nextElementSibling === state.panel : state.panel?.parentElement === anchor
        if (state.signature === signature && positioned && state.draft === draft &&
            state.marked.size === records.length + Number(!!draft) + native.length &&
            native.every(el => state.marked.has(el)) && records.every(el => state.marked.has(el))) return
        const focused = state.panel?.contains(document.activeElement)
        const reuse = live && positioned && state.panel?.dataset.drProgress === 'live'
        clear(state, reuse)
        state.signature = signature
        state.draft = draft
        const panel = reuse ? state.panel : document.createElement('div')
        panel.dataset.drProgress = waiting ? 'waiting' : live ? 'live' : 'history'
        if (reuse) {
          // Keep the waveform running across tool updates and disclosure toggles.
          panel.firstElementChild.lastChild.data = title
          panel.querySelectorAll('p,button').forEach(child => child.remove())
        } else if (title) {
          const label = document.createElement('div')
          label.className = 'dr-progress-label'
          label.setAttribute('role', 'status')
          const wave = document.createElement('span')
          wave.setAttribute('aria-hidden', 'true')
          for (let i = 0; i < 3; i++) wave.append(document.createElement('i'))
          if (live) label.append(wave)
          label.append(document.createTextNode(title))
          panel.append(label)
        }
        if (explanation && explanation !== title) {
          const why = document.createElement('p')
          why.textContent = explanation
          panel.append(why)
        }
        const button = document.createElement('button')
        button.type = 'button'
        button.setAttribute('aria-expanded', String(state.open))
        const caption = active
          ? (lang ? ['Show details', 'Hide details'] : ['查看执行详情', '收起执行详情'])
          : (lang ? ['Show updates', 'Hide updates'] : ['查看进度原文', '收起进度原文'])
        button.textContent = caption[Number(state.open)] + ' · ' + detailCount + (lang ? '' : ' 条')
        button.onclick = () => {
          state.open = !state.open
          schedule(root, header.dataset.chatTurn)
        }
        if (draft) {
          // Keep React's row in place. Only mirror short, non-interactive text.
          const preview = document.createElement('p')
          preview.dataset.drPreview = ''
          const refresh = () => {
            const value = draft.querySelector('[data-streaming],div[data-text-interaction-source]')?.textContent || ''
            if (!value.trim() || value.length > 320) schedule(root, header.dataset.chatTurn)
            else if (preview.textContent !== value) preview.textContent = value
          }
          refresh()
          panel.append(preview)
          state.draftWatch = new MutationObserver(refresh)
          state.draftWatch.observe(draft, { subtree:true, childList:true, characterData:true, attributes:true,
            attributeFilter:['data-streaming','data-text-interaction-source'] })
          mark(state, draft, 'draft')
        }
        if (detailCount) panel.append(button)
        state.panel = panel
        if (!active) anchor.prepend(panel)
        else if (!reuse) header.after(panel)
        for (const el of native) mark(state, el, state.open ? 'detail' : 'native')
        for (const el of records) {
          mark(state, el, state.open ? 'timeline' : !active && el === anchor ? 'summary' : 'folded')
        }
        if (focused && detailCount) button.focus({ preventScroll: true })
      }

      // Rebuild on direct row changes only. Changes inside a turn (including
      // streaming, disclosure and holding) can use its existing row references.
      function indexFlow(root) {
        const list = root.querySelector(':scope > [data-slot="conversation.chat.flow"]') || root
        const turns = new Map()
        let current, running, status
        for (const el of list.children) {
          if (el.hasAttribute('data-chat-running')) {
            running = current
            status = el
            continue
          }
          const turn = el.dataset.chatTurn
          if (!turn || !el.matches(rows)) continue
          if (!turns.has(turn)) turns.set(turn, [])
          current = turn
          turns.get(turn).push(el)
        }
        const index = { turns, running, status }
        indexes.set(root, index)
        return index
      }
      function scan(only, root) {
        const cached = indexes.get(root)
        if (!cached || !root.isConnected) only = null
        if (!only) for (const state of states.values()) {
          if (state.root === root) state.seen = false
        }
        if (root.isConnected) {
          const { turns, running, status } = cached || indexFlow(root)
          for (const turn of only || turns.keys()) {
            const nodes = turns.get(turn)
            const header = nodes?.find(n => n.dataset.chatFlowKind === 'turn-process')
            if (!header) continue
            const state = states.get(header)
            if (state) state.seen = false
            const active = turn === running && status && !status.hidden && !status.hasAttribute('data-holding')
            render(root, header, nodes, active ? status : null)
            if (state && !state.seen) {
              clear(state)
              states.delete(header)
            }
          }
        } else indexes.delete(root)
        if (!only) for (const [key, state] of states) if (state.root === root && !state.seen) {
          clear(state)
          states.delete(key)
        }
      }
      function schedule(root, turn) {
        if (!root) return
        if (!turn) pending.set(root, null)
        else {
          if (!pending.has(root)) pending.set(root, new Set())
          pending.get(root)?.add(turn)
        }
        if (queued) return
        queued = true
        queueMicrotask(() => {
          queued = false
          pending.forEach(scan)
          pending.clear()
        })
      }
      const watch = new MutationObserver(records => {
        for (const m of records) {
          if (m.target.nodeType !== 1 || m.target.closest(own)) continue
          const root = m.target.closest(flow)
          const turn = m.target.closest('[data-chat-turn]')?.dataset.chatTurn
          if (m.type === 'attributes') {
            if (!root) continue
            if (['data-chat-turn','data-chat-flow-kind','data-chat-running','data-step-process'].includes(m.attributeName)) {
              indexes.delete(root)
              schedule(root)
            } else schedule(root, m.target.hasAttribute('data-chat-running') ? indexes.get(root)?.running : turn)
            continue
          }
          for (const n of [...m.addedNodes, ...m.removedNodes]) {
            if (n.nodeType !== 1 || n.matches(own)) continue
            if (root && (m.target === root || m.target.matches('[data-slot="conversation.chat.flow"]'))) {
              indexes.delete(root)
              schedule(root)
            }
            if (n.matches(flow)) schedule(n)
            n.querySelectorAll(flow).forEach(nested => schedule(nested))
            if (root && m.target.closest('[data-step-process],[data-chat-flow-kind="tool-call"],[data-chat-running]') &&
                (n.matches(protectedUI) || n.querySelector(protectedUI))) schedule(root, turn)
            if (n.matches(rows + ',[data-text-interaction-source],[data-turn-process],[data-process-activity]') ||
                n.querySelector('[data-chat-flow-kind="tool-call"],[data-process-activity]') ||
                m.target.closest('[data-chat-flow-kind="assistant-step"]')) schedule(root, turn || n.dataset.chatTurn)
          }
        }
      })
      watch.observe(document.body, {subtree:true, childList:true, attributes:true,
        attributeFilter:['hidden','href','tabindex','type','data-chat-turn','data-chat-flow-kind','data-chat-running','data-step-process','data-chat-empty','data-turn-process-hidden','data-text-interaction-source',
          'data-process-activity','data-streaming','data-holding','aria-expanded','data-chat-group-part',
          'data-approval-key','data-question-key','data-plan-review-key','data-tool','role','contenteditable']})
      const unsubscribe = locale?.subscribe?.(() => document.querySelectorAll(flow).forEach(root => schedule(root)))
      document.querySelectorAll(flow).forEach(root => scan(null, root))
      return () => {
        unsubscribe?.()
        watch.disconnect()
        pending.clear()
        states.forEach(state => clear(state))
        states.clear()
      }
    }


    function mountReading(form, style, locale) {
      const source = '[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"]) div[data-text-interaction-source]:not([data-markdown-variant])'
      const buttons = new Map()
      let nextId = 0
      function release(button) {
        const link = buttons.get(button)
        if (link.generated && link.list.id === link.id) link.list.removeAttribute('id')
        buttons.delete(button)
        button.remove()
      }
      function labelButton(button, label) {
        const t = makeT(locale?.getSnapshot?.()?.active || 'zh-CN')
        button.setAttribute('aria-label', t('toggle') + ' ' + label)
      }
      const formatted = new Map()
      const headings = new Set()
      function restore(node, previous) {
        if (node.data === previous.display) node.data = previous.raw
        node.parentElement?.removeAttribute('data-dr-lines')
        formatted.delete(node)
      }
      function isStandaloneLabel(el) {
        const title = el.firstElementChild
        const text = el.textContent.trim()
        return text.length > 0 && text.length <= 80 && title?.matches('strong') &&
          title.textContent.trim() === text && !title.querySelector('a,code,button') &&
          [...el.children].every(child => child === title || buttons.has(child))
      }
      const inspect = root => {
        if (root.querySelector('[data-markdown-variant="compact"]')) return
        const paragraphs = root.querySelector(':scope > :is(h2,h3,ul,ol), :scope > p > strong')
          ? ':scope > p, ' : ''
        for (const block of root.querySelectorAll(paragraphs + ':scope > :is(ul,ol) > li')) {
          if (block.tagName === 'P' && block.childNodes.length !== 1) continue
          if (block.querySelector(':not(strong)')) continue
          const node = block.lastChild
          if (node?.nodeType !== 3 || formatted.has(node)) continue
          const raw = node.data
          const display = block.tagName === 'P' ? splitParagraph(raw) : splitEnumeration(raw)
          if (display === raw) continue
          formatted.set(node, { raw, display })
          block.setAttribute('data-dr-lines', '')
          node.data = display
        }
        for (const heading of root.querySelectorAll(':scope > :is(h2,h3,h4,p)')) {
          const list = heading.nextElementSibling
          // A bold run followed by ordinary text is an inline label, not a heading.
          if (heading.tagName === 'P' && list?.matches('ul,ol') &&
              isStandaloneLabel(heading)) {
            heading.setAttribute('data-dr-heading', '')
            headings.add(heading)
          }
          if (!list?.matches('ul,ol') || heading.querySelector('button,a,input,code')) continue
          const label = heading.textContent.trim()
          if (!label || label.length > 80 || list.textContent.length < 90) continue
          if (heading.tagName === 'P' && !(heading.children.length === 1 &&
              heading.firstElementChild.matches('strong') && heading.firstElementChild.textContent.trim() === label)) continue
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'dr-native-toggle'
          button.setAttribute('aria-expanded', 'true')
          const generated = !list.id
          if (generated) {
            let id
            do { id = 'dr-list-' + (++nextId) } while (document.getElementById(id))
            list.id = id
          }
          button.setAttribute('aria-controls', list.id)
          labelButton(button, label)
          button.onclick = () => button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'))
          heading.append(button)
          buttons.set(button, { list, heading, generated, id:list.id, label })
        }
      }
      const observer = new MutationObserver(records => {
        const changed = new Set()
        let cleanup = false
        for (const record of records) {
          if (record.type === 'characterData' || record.type === 'childList') {
            const target = record.target.nodeType === 3 ? record.target.parentElement : record.target
            const part = target?.closest('ul,ol,h2,h3,h4,[data-dr-heading],strong')
            const root = part?.closest(source)
            if (root) changed.add(root)
          }
          if (record.type === 'attributes') {
            if (record.attributeName === 'id' && !record.target.matches('ul,ol')) continue
            cleanup = true
            if (record.target.matches(source)) changed.add(record.target)
          }
          for (const node of record.removedNodes) {
            if (formatted.has(node) || (node.nodeType === 1 && (
              node.matches('[data-dr-lines],[data-dr-heading],.dr-native-toggle,ul,ol') ||
              node.querySelector('[data-dr-lines],[data-dr-heading],.dr-native-toggle')
            ))) cleanup = true
          }
          if (record.type === 'childList' && record.target.nodeType === 1 && record.target.matches(source)) changed.add(record.target)
          for (const el of record.addedNodes) {
            if (el.nodeType !== 1 || el.classList.contains('dr-native-toggle')) continue
            if (el.matches(source)) changed.add(el)
            el.querySelectorAll('[data-text-interaction-source]').forEach(n => {
              if (n.matches(source)) changed.add(n)
            })
          }
        }
        if (!cleanup && !changed.size) return
        for (const el of headings) {
          if (!el.isConnected || !el.closest(source) ||
              !el.nextElementSibling?.matches('ul,ol') || !isStandaloneLabel(el)) {
            el.removeAttribute('data-dr-heading')
            headings.delete(el)
          }
        }
        for (const [button, { list, heading, id, label }] of buttons) {
          const root = heading.closest(source)
          if (!button.isConnected || button.parentElement !== heading || !root || heading.nextElementSibling !== list ||
              list.id !== id || list.textContent.length < 90 || heading.textContent.trim() !== label ||
              (heading.tagName === 'P' && !isStandaloneLabel(heading))) {
            release(button)
            if (root?.isConnected) changed.add(root)
          }
        }
        for (const [node, previous] of formatted) {
          if (!node.isConnected || !node.parentElement?.closest(source)) restore(node, previous)
        }
        changed.forEach(inspect)
      })
      let enabled, disposeProgress
      const refresh = () => {
        const value = form?.getSnapshot?.()?.value?.enabled !== false
        if (value === enabled) return
        enabled = value
        style.textContent = CSS_TEXT + (enabled ? READING_CSS : '')
        if (enabled) {
          disposeProgress = mountProgress(locale)
          document.querySelectorAll(source).forEach(inspect)
          observer.observe(document.body, { childList:true, characterData:true, subtree:true, attributes:true, attributeFilter:['data-text-interaction-source','id'] })
        } else clear()
      }
      function clear() {
        disposeProgress?.()
        disposeProgress = undefined
        observer.disconnect()
        for (const button of buttons.keys()) release(button)
        buttons.clear()
        headings.forEach(el => el.removeAttribute('data-dr-heading'))
        headings.clear()
        formatted.forEach((previous, node) => restore(node, previous))
      }
      refresh()
      const unsubscribe = form?.subscribe?.(refresh)
      const unlocale = locale?.subscribe?.(() => {
        for (const [button, link] of buttons) labelButton(button, link.label)
      })
      return () => { unlocale?.(); unsubscribe?.(); clear() }
    }

    const READING_CSS = `
/* Preserve DSH's scroll viewport, disclosure events and nested-call indentation.
   Only indent visible children of a real disclosure, never the next sibling group. */
[data-chat-flow] [data-step-process]:has(> div > [data-process-activity][aria-expanded="true"])
  > [data-step-process-body] > [data-step-process-content],
[data-chat-flow] [data-open] > [data-disclosure-header]:has(> [data-disclosure-row] [aria-expanded="true"], > [data-disclosure-row][aria-expanded="true"]) + div {
  box-sizing:border-box;
  min-inline-size:0;
  margin-inline-start:clamp(4px,1.6%,8px);
  padding-inline-start:clamp(6px,3%,15px);
  border-inline-start:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary,currentColor) 28%,transparent);
}
[data-chat-flow] [data-step-process] [data-process-activity][aria-expanded="true"],
[data-chat-flow] [data-open] > [data-disclosure-header] > [data-disclosure-row][aria-expanded="true"] {
  color:var(--dsw-alias-label-primary,inherit);
  font-weight:600;
}
[data-dr-stage="native"], [data-dr-stage="draft"], [data-dr-stage="folded"], [data-dr-stage="summary"] > :not([data-dr-progress]) { display:none !important; }
[data-dr-stage="timeline"] div[data-text-interaction-source] {
  border-inline-start: 2px solid color-mix(in srgb,currentColor 22%,transparent);
  padding-inline-start: 14px;
}
[data-dr-stage="timeline"] div[data-text-interaction-source] > p {
  font-size: max(14px,.91rem) !important;
  line-height:1.65 !important;
  color: var(--dsw-alias-label-secondary,currentColor);
}
[data-dr-progress] {
  --progress-accent:color-mix(in srgb,#009c86 50%,var(--dsw-alias-label-primary,currentColor));
  color:var(--dsw-alias-label-primary,inherit);
  box-sizing:border-box; max-width:48rem; font-size:14px;
}
[data-dr-progress="waiting"], [data-dr-progress="live"] {
  position:sticky; top:0; z-index:2; flex:none; width:100%; margin-block:10px;
  border:1px solid color-mix(in srgb,var(--progress-accent) 32%,transparent);
  background:color-mix(in srgb,var(--progress-accent) 6%,var(--dsw-alias-bg-layer-1,#202124));
  padding:12px 16px; border-radius:14px;
}
[data-dr-progress="live"] [data-dr-preview] {
  max-height:min(10em,25vh); overflow:auto; white-space:pre-wrap;
}
.dr-progress-label { display:flex; gap:12px; align-items:center; font-size:16px; font-weight:650; line-height:1.55; }
.dr-progress-label span { display:flex; gap:3px; align-items:center; height:22px; }
.dr-progress-label i { width:3px; height:16px; background:var(--progress-accent); border-radius:4px; }
[data-dr-progress="live"] i { animation:dr-wave .78s ease-in-out infinite alternate; }
.dr-progress-label i:nth-child(2) { animation-delay:-.5s; height:20px; }
.dr-progress-label i:last-child { animation-delay:-.24s; }
@keyframes dr-wave { from {transform:scaleY(.32)} to {transform:scaleY(1)} }
[data-dr-progress] button {
  display:inline-flex; align-items:center; gap:9px; cursor:pointer; color:var(--dsw-alias-label-secondary,inherit);
  min-height:30px; max-width:100%; border:none; background:none; padding:3px 5px;
  border-radius:6px; font:inherit; font-size:13px; overflow-wrap:anywhere;
}
[data-dr-progress] button::before {
  content:""; width:6px; height:6px; border:solid currentColor; border-width:0 1.5px 1.5px 0;
  transform:rotate(-45deg); transition:transform .18s ease-out;
}
[data-dr-progress] button[aria-expanded="true"]::before { transform:rotate(45deg); }
[data-dr-progress] button:hover { background:color-mix(in srgb,currentColor 8%,transparent); }
[data-dr-progress] button:focus-visible { outline:2px solid var(--progress-accent); }
[data-dr-progress] p { font-size:14px; line-height:1.6; margin:6px 0 0; overflow-wrap:anywhere; }
[data-dr-stage="timeline"] [data-dr-progress] { margin-bottom:10px; }
@media (prefers-reduced-motion: reduce) {
  [data-dr-progress] i { animation:none; }
  [data-dr-progress] button::before { transition:none; }
}

[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])
  div[data-text-interaction-source]:not([data-markdown-variant]):not(:has([data-markdown-variant="compact"])) {
  container: dr-reading / inline-size;
  --dr-ink: var(--dsw-alias-label-primary, currentColor);
  --dr-em: color-mix(in srgb, var(--dr-ink) 46%, #009e95);
  & > :is(h1,h2,h3,h4,p,ul,ol,blockquote) {
    max-inline-size: 48rem;
    overflow-wrap: anywhere;
  }
  & > :is(p,ul,ol), & > :is(ul,ol) > li, & > :is(ul,ol) > li > p, & > blockquote > p {
    font-size: max(1rem, 16px);
    line-height: 1.82;
  }
  & > :is(h1,h2,h3,h4) {
    line-height: 1.4;
    font-weight: 700;
    margin-block: 1.25em .46em;
    text-wrap: balance; overflow-wrap: anywhere;
    color: var(--dr-ink);
  }
  & > :is(h1,h2) { font-size: clamp(24px, 1.8rem, 32px); }
  & > :is(h1,h2):first-child { margin-top: 0; }
  & > h2:not(:first-child), & > h3:not(:first-child) {
    margin-block: 1.05em .38em;
  }
  & > :is(h3,h4) { font-size: max(1.28rem, 20px); }
  & > :is(h3,h4)::before {
    content: ""; display:inline-block; width:4px; height:.9em; margin-right:.55em;
    border-radius:2px; vertical-align:-.05em; background:var(--dr-em);
  }
  & > :is(ul,ol) > li { margin-block: .5em; }
  & > :is(ul,ol) > li::marker { color: var(--dr-em); font-weight: 700; }
  & > p > strong, & > :is(ul,ol) > li > strong, & > :is(ul,ol) > li > p > strong {
    color: var(--dr-em); font-weight: 700;
  }
  & > :is(h1,h2):first-child + p {
    color: var(--dr-ink); background: color-mix(in srgb,var(--dr-em) 10%,transparent);
    border-inline-start: 4px solid var(--dr-em);
    border-radius: 0 8px 8px 0; padding: .7em 1em; font-size: max(1.07rem,17px);
  }
  & > p[data-dr-lines], & li[data-dr-lines] { white-space: pre-line; }
  & li[data-dr-lines] > strong:first-child { font-size:1.06em; }
  & > p:first-child:not([data-dr-heading]):has(> strong:first-child):has(+ p > strong:first-child),
  & > p:first-child:not([data-dr-heading]):has(> strong:first-child):has(+ :is(h3,ol,ul)),
  & > p:first-child:has(+ div > table):not(:has(a,code)),
  & > p:first-child:has(+ p > strong:only-child):has(~ p:nth-of-type(4)):not(:has(a,code)) {
    border-inline-start:4px solid var(--dr-em); background:color-mix(in srgb,var(--dr-em) 9%,transparent);
    padding:12px 16px; border-radius:0 9px 9px 0; font-size:17px;
  }
  & > :is(h2,h3,h4,p):has(> .dr-native-toggle[aria-expanded="false"]) + :is(ul,ol) { display:none; }
  & .dr-native-toggle {
    background:none; border:1px solid color-mix(in srgb,var(--dr-em) 35%,transparent); border-radius:8px;
    margin-inline-start:10px; cursor:pointer; color:var(--dr-em); font:600 16px/1 system-ui;
    min-width:28px; min-height:28px; padding:4px 7px; vertical-align:2px;
  }
  & .dr-native-toggle:focus-visible { outline: 2px solid var(--dr-em); outline-offset: 2px; }
  & .dr-native-toggle:hover { background: color-mix(in srgb, var(--dr-em) 12%, transparent); }
  & .dr-native-toggle::before { content:'−'; }
  & .dr-native-toggle[aria-expanded="false"]::before { content:'+'; }
  & > p[data-dr-heading] { margin: 1.1em 0 .35em; line-height:1.45; }
  & > p[data-dr-heading]:first-child { margin-top:0; }
  & > p[data-dr-heading] > strong {
    color: var(--dr-ink); font-size: 1.28em; border-inline-start:4px solid var(--dr-em); padding-inline-start:10px;
  }
  & > ol:has(> li:nth-child(3)) > li {
    padding-inline-start:.36em;
    line-height:1.7;
  }
  & > ol:has(> li:nth-child(3)) > li + li {
    padding-top:.45em;
    border-top:1px solid color-mix(in srgb,var(--dr-ink) 11%,transparent);
  }
  & > :is(ul,ol) > li > strong:first-child { font-weight: 720; }
  & > div:has(> table), & > table {
    max-inline-size:100%;
    overflow-x:auto;
    font-variant-numeric:tabular-nums;
  }
  & > table { display:block; }
  & > :is(div:has(> table),table) :is(td,th) {
    font-size: max(.96rem,15px);
    line-height:1.55;
    vertical-align:top;
  }
  & > :is(div:has(> table),table) th {
    background:color-mix(in srgb,var(--dr-em) 10%,transparent);
    font-weight:700;
  }
  @container dr-reading (max-width: 560px) {
    & > :is(h1,h2) { font-size:24px; }
    & > :is(h3,h4) { font-size:19px; }
    & > :is(h1,h2):first-child + p { padding:.55em .72em; }
  }
}
`
    const CSS_TEXT = `
.dr-card, .dr-dock, .dr-skeleton {
  --dr-brand: color-mix(in srgb, #009b89 65%, var(--dr-text));
  --dr-surface: var(--dsw-alias-bg-layer-1, #202124);
  --dr-surface-sub: var(--dsw-alias-bg-layer-2, #2a2c30);
  --dr-text: var(--dsw-alias-label-primary, #f0f2f3);
  --dr-muted: var(--dsw-alias-label-secondary, #bdc3cb);
  --dr-border: var(--dsw-alias-border-l1, rgba(232,223,208,.11));
}
.dr-card {
  container-type: inline-size; box-sizing: border-box; min-width: 0;
  margin: 12px 0; padding: clamp(10px, 3%, 18px); border-radius: 12px;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 2px 6px #00000008;
  border: 1px solid var(--dr-border);
  background: var(--dr-surface); color: var(--dr-text);
  font-size: 14px; line-height: 1.6; max-width: 100%;
  overflow: hidden; overflow-wrap: anywhere;
}
.dr-card h3, .dr-card p { margin: 0; }
.dr-head { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; margin-bottom: 6px; }
.dr-tag {
  font-size: 12px; font-weight: 600; letter-spacing: .02em; white-space: nowrap;
  padding: 1px 7px; border-radius: 999px;
  background: var(--dr-surface-sub); color: var(--dr-muted);
  border: 1px solid var(--dr-border);
}
.dr-title { font-weight: 650; font-size: 13.5px; color: var(--dr-text); }
.dr-card .dr-task { margin: 0; display: grid; gap: 0; }
.dr-task-row { display: grid; grid-template-columns: minmax(4em, 20%) minmax(0, 1fr); gap: 12px; padding: 8px 2px; }
.dr-task-row + .dr-task-row { border-top: 1px solid var(--dr-border); }
.dr-task-row dt, .dr-task-note { color: var(--dr-muted); font-size: 12px; }
.dr-task-row dd { margin: 0; font-weight: 550; }
.dr-task-note { margin-top: 3px; font-weight: 400; }
.dr-card[data-dense-kind="diagnosis"] .dr-tag { --dr-brand: #c48433; }
.dr-card[data-dense-kind="decision"] .dr-tag { --dr-brand: #8877da; }
.dr-risks {
  white-space: pre-wrap; overflow-wrap: anywhere;
  margin: 0 0 10px; padding: 8px 10px; border-radius: 6px;
  background: color-mix(in srgb, #da932a 12%, var(--dr-surface));
  border-left: 3px solid #ce8931; color: var(--dr-text);
}
.dr-head-right { min-width: 0; max-width: 100%; flex-wrap: wrap; margin-left: auto; display: flex; gap: 6px; align-items: center; }
.dr-iconbtn {
  font-size: 11px; padding: 2px 8px; border-radius: 6px; cursor: pointer;
  border: 1px solid var(--dr-border);
  background: transparent; color: var(--dr-muted); min-height: 24px;
}
.dr-iconbtn:hover { color: var(--dr-text); background: var(--dr-surface-sub); }
.dr-card .dr-lead {
  font-size: 15px; font-weight: 600; line-height: 1.55; margin: 0 0 8px;
  color: var(--dr-text);
}
.dr-strong { font-weight: 650; color: var(--dr-text); }
.dr-code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: .88em; padding: 1px 4px; border-radius: 4px;
  background: var(--dr-surface-sub); color: var(--dr-text);
  overflow-wrap: anywhere;
}
.dr-list { display: flex; flex-direction: column; gap: 4px; }
.dr-li {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline;
  padding: 4px 8px; border-radius: 6px;
  background: var(--dr-surface-sub);
  border-left: 3px solid var(--dr-accent, var(--dr-border));
}
.dr-li-label { font-size: 12px; color: var(--dr-muted); flex-shrink: 0; }
.dr-li-value { font-size: 13px; font-weight: 600; color: var(--dr-text); }
.dr-li-note { font-size: 12px; color: var(--dr-muted); flex-basis: 100%; padding-left: 2px; }

.dr-table-wrap { overflow-x: auto; border-radius: 8px; border: 1px solid var(--dr-border); }
.dr-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.dr-table th {
  text-align: left; padding: 6px 10px; font-weight: 600; font-size: 11.5px;
  color: var(--dr-muted); background: var(--dr-surface-sub);
  border-bottom: 1px solid var(--dr-border); white-space: nowrap;
}
.dr-table td { padding: 6px 10px; border-bottom: 1px solid var(--dr-border); vertical-align: top; color: var(--dr-text); }
.dr-table tr:last-child td { border-bottom: none; }
.dr-table tr.dr-best td { background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #8fbf9f) 9%, transparent); }
.dr-rowname { font-weight: 600; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.dr-best-badge {
  font-size: 10px; font-weight: 600; padding: 0 6px; border-radius: 999px;
  border: 1px solid var(--dsw-alias-state-success-primary, #8fbf9f); color: var(--dr-text);
}

.dr-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 144px), 1fr)); gap: 6px; }
.dr-metric {
  padding: 7px 10px; border-radius: 8px;
  background: var(--dr-surface-sub); border: 1px solid var(--dr-border);
  border-top: 2px solid var(--dr-accent, var(--dr-border));
}
.dr-metric-top { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.dr-metric-val { font-size: 19px; font-weight: 700; letter-spacing: -.01em; line-height: 1.2; color: var(--dr-text); }
.dr-metric-unit { font-size: 11.5px; font-weight: 500; color: var(--dr-muted); margin-left: 3px; }
.dr-delta {
  font-size: 11px; font-weight: 600; padding: 0 5px; border-radius: 999px;
  border: 1px solid var(--dr-accent, var(--dr-border)); color: var(--dr-text);
}
.dr-metric-label { font-size: 11.5px; color: var(--dr-muted); margin-top: 3px; }
.dr-bar { height: 4px; border-radius: 99px; background: var(--dr-border); margin-top: 6px; overflow: hidden; }
.dr-bar-fill { height: 100%; border-radius: 99px; }

.dr-steps { display: flex; flex-direction: column; }
.dr-step { display: flex; gap: 9px; position: relative; padding-bottom: 9px; }
.dr-step:last-child { padding-bottom: 0; }
.dr-step-rail { display: flex; flex-direction: column; align-items: center; width: 18px; flex-shrink: 0; }
.dr-step-dot {
  width: 18px; height: 18px; border-radius: 50%; font-size: 10px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  background: var(--dr-surface-sub); border: 1.5px solid var(--dr-accent, var(--dr-muted));
  color: var(--dr-text);
}
.dr-step-line { flex: 1; width: 1.5px; background: var(--dr-border); margin-top: 3px; }
.dr-step-body { padding-top: 0; min-width: 0; flex: 1; }
.dr-step-title { font-weight: 600; font-size: 12.5px; color: var(--dr-text); display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.dr-step-meta { font-size: 11px; font-weight: 400; color: var(--dr-muted); }
.dr-step-detail { font-size: 12px; color: var(--dr-muted); margin-top: 1px; }

.dr-flow { display: flex; flex-wrap: wrap; align-items: stretch; gap: 5px; }
.dr-flow-node {
  padding: 6px 10px; border-radius: 8px; max-width: 220px;
  background: var(--dr-surface-sub); border: 1px solid var(--dr-border);
  border-top: 2px solid var(--dr-accent, var(--dr-muted));
}
.dr-flow-arrow { align-self: center; color: var(--dr-muted); font-weight: 700; font-size: 12px; }

.dr-pc { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 8px; }
.dr-pc-col { border-radius: 8px; padding: 8px 10px; background: var(--dr-surface-sub); border: 1px solid var(--dr-border); }
.dr-pc-head { font-size: 12px; font-weight: 650; color: var(--dr-text); margin-bottom: 4px; display: flex; align-items: center; gap: 6px; }
.dr-pc-dot { width: 7px; height: 7px; border-radius: 50%; }
.dr-pc-item { display: flex; gap: 6px; font-size: 12.5px; color: var(--dr-text); padding: 2px 0; }
.dr-pc-mark { font-weight: 700; flex-shrink: 0; color: var(--dr-muted); }

.dr-details { margin-top: 8px; border-top: 1px dashed var(--dr-border); padding-top: 6px; }
.dr-details > summary {
  cursor: pointer; list-style: none; display: flex; align-items: center; gap: 6px;
  font-size: 11.5px; font-weight: 600; color: var(--dr-muted); user-select: none; min-height: 24px;
}
.dr-details > summary::-webkit-details-marker { display: none; }
.dr-details > summary:hover { color: var(--dr-text); }
.dr-chevron { transition: transform .15s ease; display: inline-block; font-size: 10px; }
.dr-details[open] .dr-chevron { transform: rotate(90deg); }
.dr-detail-block { margin-top: 6px; padding: 7px 10px; border-radius: 7px; background: var(--dr-surface-sub); border: 1px solid var(--dr-border); }
.dr-detail-title { font-size: 12px; font-weight: 650; color: var(--dr-text); margin-bottom: 3px; }
.dr-detail-body { font-size: 12px; color: var(--dr-text); white-space: pre-wrap; line-height: 1.55; overflow-wrap: anywhere; }

.dr-followups { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
.dr-followup-label { font-size: 11px; color: var(--dr-muted); }
.dr-chip {
  font-size: 12px; padding: 3px 10px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--dr-border);
  background: transparent; color: var(--dr-text); min-height: 26px;
}
.dr-chip:hover:not(:disabled) { background: var(--dr-surface-sub); border-color: var(--dr-muted); }
.dr-chip:disabled { opacity: .6; cursor: default; }

.dr-skeleton {
  margin: 6px 0; padding: 8px 12px; border-radius: 8px; font-size: 12px;
  color: var(--dr-muted); background: var(--dr-surface); border: 1px dashed var(--dr-border);
  display: flex; align-items: center; gap: 8px;
}
.dr-dot-pulse { width: 6px; height: 6px; border-radius: 50%; background: var(--dr-muted); animation: drpulse 1s infinite; }
@keyframes drpulse { 0%,100% { opacity: .35; } 50% { opacity: 1; } }

/* The host shares this flex row with stats and the context meter. */
.dr-dock-wrap {
  container: dr-dock / inline-size;
  flex: 0 1 auto; inline-size: 176px; max-inline-size: 100%; min-inline-size: 0;
  margin-inline: auto; align-self: center;
}
.dr-dock-wrap[data-lang="en"] { inline-size: 248px; }
.dr-dock {
  position: relative; display: flex; flex-wrap: nowrap; align-items: center; gap: 2px;
  box-sizing: border-box; width: 100%; padding: 2px;
  background: var(--dr-surface); border: 1px solid var(--dr-border);
  border-radius: 10px; color: var(--dr-muted);
  font-size: 12px; line-height: 1.25; white-space: nowrap;
}
.dr-dock-wrap[data-off] { inline-size: 106px; }
.dr-dock :is(button,select) {
  margin: 0; min-width: 0; height: 27px; box-sizing: border-box;
  font: inherit; white-space: nowrap; border-radius: 7px; cursor: pointer;
  transition: background-color .14s, color .14s, border-color .14s;
}
.dr-dock-btn {
  flex: 1 1 auto; padding: 0 4px; color: inherit; background: transparent;
  border: 1px solid transparent;
}
.dr-dock-btn:hover:not(:disabled) { color: var(--dr-text); background: var(--dr-surface-sub); }
.dr-dock :disabled { cursor: default; opacity: .65; }
.dr-dock .dr-active { font-weight: 700; }
.dr-dock .dr-level { display:none; flex:1 1 0; color:var(--dr-text); background:var(--dr-surface-sub); padding:0 3px; border:1px solid var(--dr-border); }
.dr-menu { display:flex; flex:none; border-inline-start:1px solid var(--dr-border); padding-inline-start:2px; }
.dr-dock .dr-more {
  display:grid; place-items:center; width:29px; padding:0; border:none; color:inherit; background:transparent;
}
.dr-dock .dr-more:is(:hover,[aria-expanded=true]) { background:var(--dr-surface-sub); color:var(--dr-text); }
.dr-dock button:focus-visible { outline:2px solid var(--dr-brand); outline-offset:-2px; }
.dr-pop {
  position:fixed; inset:auto; margin:0; width:224px; max-width:calc(100vw - 16px);
  overflow:auto; box-sizing:border-box; padding:6px; border:1px solid var(--dr-border); border-radius:15px;
  background:var(--dr-surface); color:var(--dr-text); font:inherit; font-size:13px;
  box-shadow:0 12px 36px #0003,0 2px 8px #0002;
}
.dr-pop[data-kind=level] { width:158px; }
.dr-pop:popover-open { animation:dr-rise .14s ease-out; }
@keyframes dr-rise { from { opacity:0; transform:translateY(3px); } }
@media(prefers-reduced-motion:reduce) { .dr-pop:popover-open { animation:none; } }
.dr-pop button {
  display:flex; width:100%; align-items:center; gap:10px; height:37px; padding:0 10px;
  border:1px solid transparent; border-radius:9px; color:inherit; background:none; text-align:start;
}
.dr-pop button:hover:not(:disabled) { background:var(--dr-surface-sub); }
.dr-pop button svg { flex:none; color:var(--dr-muted); }
.dr-pop button[aria-pressed=true] { background:color-mix(in srgb,var(--dr-brand) 13%,transparent); border-color:color-mix(in srgb,var(--dr-brand) 62%,transparent); }
.dr-pop button[aria-pressed=true] svg { margin-inline-start:auto; color:var(--dr-brand); }
.dr-looks { margin:4px 4px; padding:11px 0; border-block:1px solid var(--dr-border); }
.dr-looks > span { display:block; margin:0 6px 8px; color:var(--dr-muted); font-size:12px; font-weight:500; }
.dr-tiles { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; }
.dr-tiles button { flex-direction:column; justify-content:center; gap:5px; height:66px; padding:0; font-size:12px; }
.dr-swatch {
  display:block; width:42px; max-width:84%; height:29px; border-radius:5px; position:relative;
  background:linear-gradient(110deg,#f7f5ee 49%,#202d40 50%); box-shadow:inset 0 0 0 1px #87939c55;
}
[data-action=paper] .dr-swatch { background:#fffdf5; }
[data-action=ink] .dr-swatch { background:#192333; }
.dr-swatch::before,.dr-swatch::after { content:''; position:absolute; inset:6px auto auto 6px; width:40%; height:3px; border-radius:2px; background:#168c83; }
.dr-swatch::after { top:13px; width:68%; height:2px; background:#87939c; box-shadow:0 5px #87939c; }
.dr-tiles button .dr-swatch svg { position:absolute; right:-4px; bottom:-3px; color:white; background:#087e77; border-radius:50%; padding:2px; box-sizing:content-box; }
.dr-dock-note { font-size:11px; color:var(--dsw-alias-state-error-primary,currentColor); margin-top:2px; overflow-wrap:anywhere; }
@container dr-dock (width < 230px) {
  .dr-dock:lang(en) .dr-dock-btn { display:none; }
  .dr-dock:lang(en) .dr-level { display:block; }
}
@container dr-dock (width < 154px) {
  .dr-dock-btn { display:none; }
  .dr-dock .dr-level { display:block; }
}
@container dr-dock (width < 132px) {
  .dr-dock .dr-level { appearance:none; text-align:center; padding:0; }
}
@container dr-dock (width < 112px) {
  .dr-dock:lang(en) .dr-level { font-size:0; }
  .dr-dock:lang(en)::before {
    content:attr(data-short); position:absolute; inset-inline:3px 37px;
    text-align:center; pointer-events:none; color:var(--dr-text);
  }
}
@media (forced-colors: active) {
  .dr-dock .dr-active { border-color: Highlight; text-decoration: underline; }
}
[data-dr-theme="paper"] {
  --dr-surface: #fffefa; --dr-surface-sub: #f3f4ef; --dr-text: #192d30;
  --dr-muted: #526563; --dr-border: #dce4de; --dr-brand: #087e77; color-scheme: light;
}
[data-dr-theme="ink"] {
  --dr-surface: #151c28; --dr-surface-sub: #202b3b; --dr-text: #edf4fd;
  --dr-muted: #b0c0d6; --dr-border: #334054; --dr-brand: #64cbbf; color-scheme: dark;
}
.dr-card .dr-tag, .dr-dock .dr-active {
  background: color-mix(in srgb, var(--dr-brand) 14%, var(--dr-surface));
  color: var(--dr-text); border-color: color-mix(in srgb, var(--dr-brand) 32%, var(--dr-border));
}
.dr-head { margin-bottom: 12px; }
.dr-title { flex: 1 1 8em; min-width: 0; font-size: 16px; line-height: 1.45; }
.dr-card :focus-visible, .dr-dock :focus-visible {
  outline: 2px solid var(--dr-brand); outline-offset: -2px;
}
.dr-card .dr-chip, .dr-card .dr-iconbtn {
  min-height: 30px; max-width: 100%; white-space: normal;
  transition: background-color .14s, border-color .14s;
}
.dr-card .dr-iconbtn { font-size: 12px; font-weight: 500; }
.dr-card .dr-chip { font-size: 13px; line-height: 1.45; text-align: start; }
.dr-card .dr-iconbtn:hover, .dr-card .dr-chip:hover:not(:disabled) {
  border-color: var(--dr-brand); background: color-mix(in srgb,var(--dr-brand) 9%,var(--dr-surface));
}
.dr-chart { display: grid; grid-template-columns: fit-content(32%) minmax(0,1fr) fit-content(32%); gap: 10px 12px; align-items: center; padding: 4px 0; }
.dr-chart-label { color: var(--dr-muted); }
.dr-chart-value { text-align: right; font-weight: 650; }
.dr-track { position: relative; height: 12px; background: var(--dr-surface-sub); border-radius: 4px; }
.dr-fill { position: absolute; inset-block: 0; border-radius: 3px; background: var(--dr-accent, var(--dr-brand)); }
.dr-axis { position: absolute; top: -3px; bottom: -3px; width: 1px; background: var(--dr-muted); }
@container (max-width: 410px) {
  .dr-chart { gap: 10px 6px; font-size: 12px; }
  .dr-head .dr-title { order: 3; flex-basis: 100%; }
  .dr-head { row-gap: 8px; }
  .dr-head-right { gap: 4px; }
  .dr-card .dr-iconbtn { padding-inline: 6px; }
  .dr-metrics { grid-template-columns: repeat(auto-fit,minmax(min(100%,124px),1fr)); }
  .dr-li-label { flex-shrink: 1; }
  .dr-task-row { grid-template-columns: 1fr; gap: 2px; }
  .dr-table td:first-child { min-width: 6em; }
}
.dr-card[data-dense-kind="article"] {
  --focus: color-mix(in srgb, var(--dr-brand) 68%, var(--dr-text));
  padding: clamp(14px, 3%, 30px); line-height: 1.75; font-size: 16px;
}
[data-dense-kind="article"] .dr-head { gap: 10px; margin-bottom: 16px; }
[data-dense-kind="article"] .dr-title {
  margin: 4px 0 0; order: 3; flex: 1 0 100%; font-size: clamp(22px, 3.5cqi, 30px);
  font-weight: 720; line-height: 1.38; text-wrap: balance;
}
[data-dense-kind="article"] .dr-lead {
  font-size: 17px; font-weight: 450; line-height: 1.75; padding: 12px 16px;
  background: color-mix(in srgb, var(--dr-brand) 10%, var(--dr-surface));
  border-inline-start: 4px solid var(--focus); border-radius: 0 8px 8px 0;
}
[data-dense-kind="article"] .dr-strong { color: var(--focus); font-weight: 700; }
.dr-card[data-dense-kind="article"] .dr-chapter { padding: 15px 0; }
.dr-card[data-dense-kind="article"] .dr-chapter h3 { margin:0 0 8px; font-size:clamp(19px,3cqi,22px); line-height:1.45; font-weight:700; }
.dr-card[data-dense-kind="article"] .dr-chapter ul { margin:0; }
.dr-card[data-dense-kind="article"] .dr-chapter li { line-height:1.7; margin:4px 0; }
.dr-card[data-dense-kind="article"] .dr-title { font-size:clamp(23px,4cqi,30px); margin:4px 0; }
.dr-card[data-dense-kind="article"] .dr-risks { font-size:14px; line-height:1.6; }
.dr-card[data-dense-kind="article"] .dr-chapter summary { color:var(--focus); font-weight:600; }
.dr-card[data-dense-kind="article"] .dr-chapter details[open] ul { margin-top:8px; }
.dr-card[data-dense-kind="article"] { --focus:color-mix(in srgb,var(--dr-text) 48%,#009e95); }
.dr-chapter:last-child { padding-bottom: 0; }
.dr-chapter + .dr-chapter { border-top: 1px solid var(--dr-border); }
.dr-chapter h3 { display:flex; gap:12px; flex-wrap:wrap; align-items:baseline; line-height:1.45; font-size:21px; font-weight:700; margin:0 0 9px; }
.dr-chapter h3 span:first-child { color:var(--focus); font:600 16px ui-monospace,monospace; }
.dr-chapter small { margin-left:auto; font: 13px ui-monospace,monospace; color:var(--dr-muted); }
.dr-chapter ul { margin:0; padding:0 0 0 1.25em; }
.dr-chapter li { padding-left:3px; margin:5px 0; }
.dr-chapter li::marker { color:var(--focus); }
.dr-chapter summary { cursor:pointer; font-size:14px; color:var(--dr-muted); margin-top:10px; }
.dr-chapter details ul { font-size:15px; color:var(--dr-text); background:var(--dr-surface-sub); padding:9px 14px 9px 32px; border-radius:8px; }
@container (max-width: 460px) {
  .dr-chapter h3 { font-size:19px; gap:6px; }
  .dr-chapter small { flex-basis:100%; }
  [data-dense-kind="article"] .dr-lead { padding:10px; font-size:16px; }
}
/* Card actions stay together and wide data scrolls only inside the table. */
.dr-card .dr-head-right .dr-iconbtn { font-family: inherit; }
.dr-card .dr-head-right .dr-iconbtn[aria-expanded="true"] { background: var(--dr-surface-sub); }
.dr-card .dr-head-right .dr-iconbtn:active { color: var(--dr-text); }
.dr-card .dr-details summary, .dr-card .dr-chapter summary { min-height: 26px; line-height: 1.75; }
.dr-card summary:hover { text-decoration: underline; text-underline-offset: 3px; }
.dr-card :is(.dr-metric, .dr-flow-node, .dr-pc-col, .dr-chart > *, .dr-li > *) { min-width: 0; }
.dr-card :is(.dr-step-title,.dr-li-value,.dr-pc-head) { font-size: 14px; }
.dr-card :is(.dr-step-detail,.dr-task-note,.dr-detail-body,.dr-metric-label,.dr-li-note) { font-size: 13px; }
.dr-metric-val { font-size: 22px; }
.dr-metric { padding: 12px; }
.dr-metrics, .dr-followups { gap: 8px; }
.dr-table :is(th,td) { padding: 8px 10px; font-size: 13px; min-width: 5em; }
.dr-table th { white-space: normal; }
.dr-table-wrap { overscroll-behavior-inline: contain; }
.dr-table tbody tr:hover { background: var(--dr-surface-sub); }
.dr-card .dr-flow-node { flex: 1 1 0; max-width: none; }
.dr-card .dr-flow:has(.dr-flow-node:nth-child(9)) { flex-direction: column; }
.dr-flow:has(.dr-flow-node:nth-child(9)) .dr-flow-arrow { transform: rotate(90deg); }
@container (width < 530px) {
  .dr-flow { flex-direction: column; }
  .dr-flow-arrow { transform: rotate(90deg); }
}
@container (width < 330px) {
  .dr-head-right:has(button + button) { margin: 0; order: 4; flex-basis: 100%; }
  .dr-head-right .dr-iconbtn { flex: 1 1 0; line-height: 1.35; padding: 4px 2px; overflow-wrap: anywhere; }
  .dr-card .dr-chapter h3 { display: block; text-wrap: pretty; }
  .dr-chapter h3 span:first-child { margin-inline-end: 8px; }
  .dr-chapter small { display: block; margin-top: 4px; }
  .dr-chart { grid-template-columns: minmax(0,1fr) auto; gap: 4px 8px; }
  .dr-chart .dr-track { grid-column: 1 / -1; height: 8px; margin-bottom: 10px; }
  .dr-chart .dr-chart-value { grid-column: 2; max-width: min(10em, 45cqi); }
  .dr-chart { grid-auto-flow: row dense; }
}
@media (pointer: coarse) {
  .dr-card :is(.dr-chip,.dr-iconbtn,summary), .dr-dock :is(button,select) { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  .dr-dot-pulse { animation: none; }
  .dr-dock :is(button,select), .dr-card :is(button,.dr-chevron) { transition: none; }

}
`

    function rich(text, keyPrefix) {
      const str = text === undefined || text === null ? '' : String(text)
      const parts = str.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
      return parts.map((part, i) => {
        if (!part) return null
        if (part.startsWith('**') && part.endsWith('**')) return h('strong', { key: `${keyPrefix || 'r'}-${i}`, className: 'dr-strong' }, part.slice(2, -2))
        if (part.startsWith('`') && part.endsWith('`')) return h('code', { key: `${keyPrefix || 'r'}-${i}`, className: 'dr-code' }, part.slice(1, -1))
        return part
      })
    }

    function arr(v) { return Array.isArray(v) ? v : [] }

    function parseCard(code, t) {
      const source = String(code || '')
      if (source.length > 131072) return { ok: false }
      let raw = source.trim()
      if (!raw) return { ok: false }
      raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
      let obj
      try {
        obj = JSON.parse(raw)
      } catch {
        // Skip complete quoted strings, including escaped quotes.
        if (!/,\s*[}\]]/.test(raw)) return { ok: false }
        const repaired = raw.replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, token => token === ',' ? '' : token)
        if (repaired === raw) return { ok: false }
        try { obj = JSON.parse(repaired) } catch { return { ok: false } }
      }
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        try {
          // JSON escapes line breaks. Count decoded lines before mounting rich content.
          let lines = 0
          const pending = [obj]
          while (pending.length) {
            const value = pending.pop()
            if (typeof value === 'string') lines += (value.match(/\n/g) || []).length
            else if (value && typeof value === 'object') {
              for (const child of Object.values(value)) pending.push(child)
            }
            if (lines > 1500) return { ok: false }
          }
          const data = normalizeCard(obj)
          if (lines + data.items.length + data.details.length + data.risks.length > 1500) return { ok: false }
          if (data.kind === 'chart' && (!data.items.length || data.items.some(item =>
            typeof item.label !== 'string' || !item.label.trim() || !Number.isFinite(item.value)
          ))) return { ok: false }
          if (data.kind === 'compare') data.table = comparison(data, t)
          if (data.risks.length || data.items.length || data.lead || data.details.length) return { ok: true, data }
        } catch { /* Keep the original block visible for unsupported values. */ }
      }
      return { ok: false }
    }

    const scalar = value => (typeof value === 'string' && value.trim() !== '') ||
      Number.isFinite(value) || typeof value === 'boolean'

    // Resolve common field variants once, so display and copy cannot disagree.
    function normalizeRow(kind, row, index) {
      const task = ['result', 'diagnosis', 'decision'].includes(kind)
      if (row == null) throw new TypeError('Missing row')
      if (kind === 'article') return row
      if (kind === 'compare') {
        if (typeof row !== 'object' || !Object.keys(row).length) throw new TypeError('Invalid comparison row')
        const cells = Array.isArray(row) ? row : row.cells
        if (cells != null && (!Array.isArray(cells) || cells.some(v => v != null && !scalar(v)))) {
          throw new TypeError('Invalid comparison cells')
        }
        if (!Array.isArray(row) && Object.entries(row).some(([k,v]) =>
          k !== 'cells' && v != null && typeof v === 'object')) throw new TypeError('Invalid comparison value')
        return row
      }
      if (typeof row !== 'object') {
        if (!scalar(row) || kind === 'proscons' || kind === 'chart') throw new TypeError('Invalid row')
        if (!task) return row
        row = { value: row }
      }
      if (Array.isArray(row) || Object.values(row).some(v => v != null && typeof v === 'object')) {
        throw new TypeError('Unexpected nested row')
      }
      if (kind === 'steps' || kind === 'flow') {
        const title = row.title || row.label || row.name
        const detail = row.detail || row.note || row.desc || row.text || row.value
        if (typeof (title || detail) !== 'string' || !(title || detail).trim() ||
            (detail != null && typeof detail !== 'string')) throw new TypeError('Missing step')
        return { ...row, title: title || detail, detail: title ? detail : undefined }
      }
      if (kind === 'proscons') {
        const side = row.side ?? row.type
        const text = row.text ?? row.value
        if (!['pro', 'con'].includes(side) || (row.type && row.type !== side) || !scalar(text)) {
          throw new TypeError('Ambiguous tradeoff')
        }
        return { side, text }
      }
      if (kind === 'metrics' && row.ratio != null &&
          (!Number.isFinite(row.ratio) || row.ratio < 0 || row.ratio > 1)) throw new RangeError('Invalid ratio')
      const label = row.label || row.key || row.name || row.title || (task ? String(index + 1).padStart(2, '0') : '')
      const value = row.value ?? row.text
      if (!scalar(value) || typeof label !== 'string' || (row.note != null && typeof row.note !== 'string')) throw new TypeError('Invalid label or value')
      return { ...row, label, value }
    }

    function normalizeCard(obj) {
      // Bound both top-level cards and high-fanout articles before rendering.
      if (['items', 'rows', 'points', 'pros', 'cons', 'columns', 'headers'].some(k =>
        obj[k] != null && !Array.isArray(obj[k]))) throw new TypeError('Invalid collection')
      const arrays = ['items','rows','points','pros','cons','details','notes','risks','followups','columns','headers']
      if (arrays.reduce((n, k) => n + arr(obj[k]).length, 0) > 1000) throw new RangeError('Card too large')
      if ([obj.title, obj.lead, obj.conclusion, obj.unit, ...arr(obj.columns || obj.headers)]
          .some(v => v != null && typeof v === 'object')) throw new TypeError('Invalid card header')
      const kindAliases = {
        __proto__: null,
        summary: 'summary', kv: 'kv', points: 'summary', verdict: 'summary',
        compare: 'compare', comparison: 'compare', table: 'compare',
        article: 'article', result: 'result', diagnosis: 'diagnosis', decision: 'decision',
        chart: 'chart', bar: 'chart',
        metrics: 'metrics', metric: 'metrics', kpi: 'metrics',
        steps: 'steps', step: 'steps', todo: 'steps',
        flow: 'flow', pipeline: 'flow',
        proscons: 'proscons', pros_cons: 'proscons', tradeoffs: 'proscons',
      }
      let rawKind = String(obj.kind || obj.type || '').toLowerCase()
      let items = arr(obj.items)
      if (!items.length && Array.isArray(obj.rows)) items = obj.rows
      if (!items.length && Array.isArray(obj.points)) items = obj.points
      items = items.filter(it => it != null)
      if (!rawKind) {
        if (obj.columns || obj.headers || items.some((it) => Array.isArray(it?.cells))) rawKind = 'compare'
        else if (items.some((it) => it && typeof it === 'object' && it.ratio !== undefined)) rawKind = 'metrics'
        else if (Array.isArray(obj.pros) || Array.isArray(obj.cons)) rawKind = 'proscons'
        else rawKind = 'summary'
      }
      const kind = kindAliases[rawKind] || (items.some((it) => Array.isArray(it?.cells)) ? 'compare' : 'summary')
      if (kind === 'proscons' && !items.length && (obj.pros || obj.cons)) {
        items = [
          ...arr(obj.pros).map((x) => ({ side: 'pro', text: x?.text ?? x?.value ?? x })),
          ...arr(obj.cons).map((x) => ({ side: 'con', text: x?.text ?? x?.value ?? x })),
        ]
      }
      items = items.map((row, index) => normalizeRow(kind, row, index))
      const evidence = obj.details ?? obj.notes ?? []
      if (!Array.isArray(evidence) || evidence.some(d => typeof d !== 'string' &&
          (typeof (d?.body ?? d?.content) !== 'string' || (d.title != null && typeof d.title !== 'string')))) {
        throw new TypeError('Invalid detail format')
      }
      const risks = typeof obj.risks === 'string' ? [obj.risks] : obj.risks ?? []
      if (!Array.isArray(risks) || risks.some(r => typeof r !== 'string' || !r.trim())) {
        throw new TypeError('Invalid risk format')
      }
      if (['result', 'diagnosis', 'decision'].includes(kind) && !items.length) {
        throw new TypeError('Missing task rows')
      }
      if (kind === 'article') {
        if (items.reduce((n, row) => n + arr(row.points).length + arr(row.more).length, 0) > 1000) {
          throw new RangeError('Article too large')
        }
        const lines = list => Array.isArray(list) && list.every(v => typeof v === 'string' && v.trim())
        if (!obj.title || !items.length || items.some(row => typeof row.heading !== 'string' ||
            !lines(row.points) || !row.points.length || (row.more != null && !lines(row.more)) ||
            [row.time, row.caption].some(v => v != null && typeof v !== 'string'))) {
          throw new TypeError('Invalid article')
        }
      }
      const visibleRisks = new Set(risks)
      const details = []
      for (const d of evidence) {
        const title = String(d?.title ?? '')
        const body = typeof d === 'string' ? d : String(d?.body ?? d?.content ?? '')
        if (!body.trim()) continue
        // Older cards may explicitly label a whole detail section as a warning.
        if (/^(?:风险(?:与限制|提示)?|未验证(?:事项|项)?|失败项|已知限制|risks?|warnings?|limitations?|unverified)$/i.test(title.trim())) {
          visibleRisks.add(title + ' · ' + body)
        } else details.push({ title, body })
      }
      return {
        risks: [...visibleRisks],
        kind,
        unit: String(obj.unit ?? ''),
        title: obj.title ? String(obj.title) : '',
        lead: obj.lead ? String(obj.lead) : (obj.conclusion ? String(obj.conclusion) : ''),
        columns: arr(obj.columns || obj.headers).map(String),
        items,
        details,
        followups: arr(obj.followups).filter(q => typeof q === 'string' && q.trim()).slice(0, 3),
      }
    }

    function statusText(status, t) {
      if (!status) return ''
      const key = status === 'running' ? 'active' : status
      return ['done','active','warn','blocked','todo'].includes(key) ? t('status.' + key) : String(status)
    }
    function ratioLabel(item) {
      return typeof item.ratio === 'number' ? Number((item.ratio * 100).toFixed(6)) + '%' : ''
    }
    function statusMeta(status) {
      switch (status) {
        case 'done': return { sym: '✓', color: toneColor('good') }
        case 'active': case 'running': return { sym: '●', color: toneColor('info') }
        case 'warn': case 'blocked': return { sym: '!', color: toneColor('warn') }
        default: return { sym: '○', color: 'var(--dsw-alias-label-secondary)' }
      }
    }

    function Article({ items, t, onToggle }) {
      const list = lines => h('ul', null, lines.map((line, i) => h('li', { key: i }, rich(line, 'p' + i))))
      return items.map((row, i) => h('section', { key: i, className: 'dr-chapter' },
        h('h3', null, h('span', null, String(i + 1).padStart(2, '0')), row.heading,
          row.time ? h('small', null, row.time) : null),
        list(row.points),
        row.more?.length ? h('details', { onToggle },
          h('summary', null, (row.caption || t('details')).replace(/^展开[：:]\s*/, ''), ' · ', row.more.length),
          list(row.more)) : null))
    }

    function TaskRows({ items }) {
      return h('dl', { className: 'dr-task' }, items.map((item, i) => {
        const row = typeof item === 'string' ? { value: item } : item
        return h('div', { className: 'dr-task-row', key: i },
          h('dt', null, rich(row.label || String(i + 1).padStart(2, '0'), 'label' + i)),
          h('dd', null, rich(row.value ?? row.text, 'value' + i),
            row.note ? h('div', { className: 'dr-task-note' }, rich(row.note, 'note' + i)) : null))
      }))
    }

    function SummaryList({ items }) {
      return h('div', { className: 'dr-list' }, items.map((it, i) => {
        if (typeof it !== 'object' || it === null) return h('div', { key: i, className: 'dr-li' }, h('span', { className: 'dr-li-value' }, rich(String(it), `p${i}`)))
        const color = toneColor(it.tone)
        return h('div', { key: i, className: 'dr-li', style: color ? { '--dr-accent': color } : undefined },
          it.label ? h('span', { className: 'dr-li-label' }, rich(it.label, `l${i}`)) : null,
          h('span', { className: 'dr-li-value' }, rich(it.value ?? it.text ?? '', `v${i}`)),
          it.note ? h('span', { className: 'dr-li-note' }, rich(it.note, `n${i}`)) : null)
      }))
    }

    function comparison(card, t) {
      const columns = card.columns.slice()
      const reserved = new Set(['name', 'label', 'option', 'best', 'recommended', 'tone', 'cells'])
      const keys = new Set(columns)
      if (keys.size !== columns.length) throw new TypeError('Duplicate comparison header')
      // Bind positional cells first so later named fields cannot shift their meaning.
      const width = card.items.reduce((n, row) =>
        Math.max(n, (Array.isArray(row) ? row : row.cells)?.length || 0), 0)
      while (columns.length < width) {
        const key = t('dimension') + ' ' + (columns.length + 1)
        if (keys.has(key)) throw new TypeError('Ambiguous generated column')
        columns.push(key)
        keys.add(key)
      }
      for (const item of card.items) {
        if (!Array.isArray(item)) {
          for (const key of Object.keys(item)) {
            if (!reserved.has(key) && !keys.has(key)) {
              keys.add(key)
              columns.push(key)
            }
          }
        }
      }
      // Sparse object rows can expand into a quadratic number of DOM nodes.
      if (card.items.length * Math.max(width, columns.length, 1) > 10000) {
        throw new RangeError('comparison too large')
      }
      const rows = card.items.map((item, i) => {
        const cells = Array.isArray(item) ? item : item.cells
        const name = typeof item === 'object' ? item.name ?? item.label ?? item.option : item
        return {
          name: String(name ?? '') || `#${i + 1}`,
          best: item.best === true || item.recommended === true,
          cells: columns.map((key, j) => {
            const named = !Array.isArray(item) && Object.hasOwn(item, key) && key !== 'cells' ? item[key] : null
            const positional = cells?.[j]
            if (named != null && positional != null && named !== positional) {
              throw new TypeError('Conflicting comparison values')
            }
            const value = positional ?? named
            return String(value ?? '—')
          }),
        }
      })
      return { columns, rows }
    }

    function CompareTable({ card, t }) {
      const { columns, rows } = card.table
      return h('div', { className: 'dr-table-wrap', tabIndex: 0, role: 'region', 'aria-label': card.title || t('tag.compare') },
        h('table', { className: 'dr-table' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, t('item')),
            columns.map((c, i) => h('th', { key: i }, rich(c, `c${i}`))))),
          h('tbody', null, rows.map((r, i) => h('tr', { key: i, className: r.best ? 'dr-best' : '' },
            h('td', null, h('span', { className: 'dr-rowname' },
              rich(r.name || `#${i + 1}`, `rn${i}`),
              r.best ? h('span', { className: 'dr-best-badge' }, t('best')) : null)),
            columns.map((_, ci) => h('td', { key: ci }, rich(r.cells[ci] ?? '—', `td${i}-${ci}`))))))))
    }

    function BarChart({ card }) {
      // Normalize before subtracting so even opposite finite extremes fit.
      const scale = card.items.reduce((max, it) => Math.max(max, Math.abs(it.value)), 0) || 1
      const low = card.items.reduce((min, it) => Math.min(min, it.value / scale), 0)
      const high = card.items.reduce((max, it) => Math.max(max, it.value / scale), 0)
      const percent = value => 100 * value / (high - low || 1)
      const zero = percent(-low)
      return h('div', { className: 'dr-chart' }, card.items.flatMap(({ label, value, tone }, i) => {
        const size = percent(value / scale)
        const accent = toneColor(tone) || (value < 0 ? '#cf804f' : 'var(--dr-brand)')
        return [
          h('span', { className: 'dr-chart-label', key: 'l' + i }, label),
          h('div', { className: 'dr-track', key: 't' + i, 'aria-hidden': true },
            h('div', { className: 'dr-fill', style: {
              left: Math.min(zero, zero + size) + '%', width: Math.abs(size) + '%', '--dr-accent': accent,
            } }),
            h('span', { className: 'dr-axis', style: { left: zero + '%' } })),
          h('span', { className: 'dr-chart-value', key: 'v' + i }, String(value) + card.unit),
        ]
      }))
    }

    function MetricsGrid({ items }) {
      return h('div', { className: 'dr-metrics' }, items.map((it, i) => {
        if (typeof it !== 'object' || it === null) it = { label: '', value: String(it) }
        const accent = toneColor(it.tone)
        const ratio = typeof it.ratio === 'number' ? Math.max(0, Math.min(1, it.ratio)) : null
        return h('div', { key: i, className: 'dr-metric', style: accent ? { '--dr-accent': accent } : undefined },
          h('div', { className: 'dr-metric-top' },
            h('span', { className: 'dr-metric-val' },
              rich(it.value ?? '—', `mv${i}`),
              it.unit ? h('span', { className: 'dr-metric-unit' }, String(it.unit)) : null),
            it.delta != null ? h('span', { className: 'dr-delta' }, String(it.delta)) : null),
          h('div', { className: 'dr-metric-label' }, rich(it.label ?? '', `ml${i}`), ratio !== null ? ' · ' + ratioLabel(it) : null),
          ratio !== null ? h('div', { className: 'dr-bar' },
            h('div', { className: 'dr-bar-fill', style: { width: `${ratio * 100}%`, background: accent || 'var(--dr-brand)' } })) : null)
      }))
    }

    function StepsList({ items, t }) {
      return h('div', { className: 'dr-steps' }, items.map((it, i) => {
        if (typeof it !== 'object' || it === null) it = { title: String(it) }
        const st = statusMeta(it.status)
        return h('div', { key: i, className: 'dr-step' },
          h('div', { className: 'dr-step-rail' },
            h('div', { className: 'dr-step-dot', style: { '--dr-accent': st.color } }, st.sym),
            i < items.length - 1 ? h('div', { className: 'dr-step-line' }) : null),
          h('div', { className: 'dr-step-body' },
            h('div', { className: 'dr-step-title' },
              h('span', null, rich(it.title ?? it.label ?? `步骤 ${i + 1}`, `st${i}`)),
              it.status ? h('span', { className: 'dr-step-meta' }, statusText(it.status, t)) : null,
              it.meta ? h('span', { className: 'dr-step-meta' }, String(it.meta)) : null),
            (it.detail || it.note) ? h('div', { className: 'dr-step-detail' }, rich(it.detail ?? it.note, `sd${i}`)) : null))
      }))
    }

    function FlowChain({ items, t }) {
      return h('div', { className: 'dr-flow' }, items.flatMap((it, i) => {
        if (typeof it !== 'object' || it === null) it = { title: String(it) }
        const st = statusMeta(it.status)
        const nodes = []
        if (i > 0) nodes.push(h('span', { key: `a${i}`, className: 'dr-flow-arrow' }, '→'))
        nodes.push(h('div', { key: `n${i}`, className: 'dr-flow-node', style: { '--dr-accent': st.color } },
          h('div', { style: { fontWeight: 600, fontSize: '12.5px', color: 'var(--dr-text)' } }, rich(it.title ?? it.label ?? '', `ft${i}`)),
          it.status ? h('span', { className: 'dr-step-meta' }, statusText(it.status, t)) : null,
          it.meta ? h('span', { className: 'dr-step-meta' }, String(it.meta)) : null,
          it.detail ? h('div', { style: { fontSize: '11.5px', color: 'var(--dr-muted)', marginTop: '2px' } }, rich(it.detail, `fd${i}`)) : null))
        return nodes
      }))
    }

    function ProsCons({ items, t }) {
      const pros = items.filter(it => it.side === 'pro')
      const cons = items.filter(it => it.side === 'con')
      const renderCol = (list, label, mark, color) => h('div', { className: 'dr-pc-col' },
        h('div', { className: 'dr-pc-head' }, h('span', { className: 'dr-pc-dot', style: { background: color } }), label),
        list.map((it, i) => h('div', { key: i, className: 'dr-pc-item' },
          h('span', { className: 'dr-pc-mark' }, mark),
          h('span', null, rich(it.text, `pc${mark}${i}`)))))
      return h('div', { className: 'dr-pc' },
        renderCol(pros, t('pro'), '+', toneColor('good')),
        renderCol(cons, t('con'), '−', toneColor('bad')))
    }

    function LazyDetail({ title, text }) {
      const [ready, setReady] = useState(false)
      return h('details', { className:'dr-details', onToggle:e => { if (e.currentTarget.open) setReady(true) } },
        h('summary', null, h('span', { className:'dr-chevron' }, '▸'), h('span', null, rich(title, 'dt'))),
        ready ? h('div', { className:'dr-detail-block' }, h(PlainBody, { text })) : null)
    }

    function PlainBody({ text }) {
      const lines = String(text).split('\n')
      return h('div', { className: 'dr-detail-body' }, lines.map((line, i) => {
        const bullet = /^[-*•]\s+(.*)$/.exec(line)
        if (bullet) return h('div', { key: i, style: { paddingLeft: '10px', textIndent: '-10px', marginBottom: '2px' } }, '• ', rich(bullet[1], `bl${i}`))
        return h('div', { key: i }, rich(line, `ln${i}`))
      }))
    }

    function cardToPlainText(card, full, t) {
      const lines = []
      if (card.title) lines.push(`【${card.title}】`)
      if (card.lead) lines.push(card.lead)
      if (card.kind === 'compare') {
        const { columns, rows } = card.table
        lines.push([t('item'), ...columns].join(' | '))
        for (const row of rows) lines.push([row.name + (row.best ? ' ★' : ''), ...row.cells].join(' | '))
      } else {
        for (const it of card.items) {
          if (it && typeof it === 'object') {
            if (card.kind === 'article') {
              lines.push(it.heading + (it.time ? '  ' + it.time : ''))
              for (const point of it.points) lines.push('- ' + point)
              if (full && it.more?.length) {
                if (it.caption) lines.push(it.caption)
                for (const point of it.more) lines.push('- ' + point)
              }
            } else if (card.kind === 'chart') lines.push(`${it.label}: ${it.value}${card.unit}`)
            else if (card.kind === 'metrics') lines.push(`${it.label ? it.label + ': ' : ''}${it.value}${it.unit ? it.unit : ''}${it.delta != null ? ` (${it.delta})` : ''}${ratioLabel(it) ? ' · ' + ratioLabel(it) : ''}`)
            else if (card.kind === 'steps' || card.kind === 'flow') lines.push(`${it.title || it.label || ''}${it.status ? ' [' + statusText(it.status, t) + ']' : ''}${it.meta ? ` [${it.meta}]` : ''}${it.detail ? ` — ${it.detail}` : ''}`)
            else if (card.kind === 'proscons') lines.push(`${t(it.side)}: ${it.text}`)
            else lines.push(`${it.label ? it.label + ': ' : ''}${it.value}${it.note ? `（${it.note}）` : ''}`)
          } else lines.push(String(it))
        }
      }
      for (const risk of card.risks) lines.push(`⚠ ${t('risks')}: ${risk}`)
      if (full) for (const d of card.details) lines.push(d.title ? `- ${d.title}: ${d.body}` : d.body)
      return lines.join('\n')
    }

    function useLocaleId(localeService) {
      const subscribe = useMemo(() => (fn) => (localeService?.subscribe ? localeService.subscribe(fn) : () => {}), [localeService])
      const getSnapshot = useMemo(() => () => localeService?.getSnapshot?.()?.active, [localeService])
      return useSyncExternalStore(subscribe, getSnapshot) || 'zh-CN'
    }

    function DenseCard(props) {
      const theme = useTheme()
      const t = makeT(props.localeId)
      const articleRef = useRef(null)
      const [expanded, setExpanded] = useState(false)
      const updateExpanded = () => setExpanded(!articleRef.current?.querySelector('.dr-chapter details:not([open])'))
      const [copyState, setCopyState] = useState('idle')
      const [followup, setFollowup] = useState(null)
      const copyTimer = useRef(null)
      const followTimer = useRef(null)
      useEffect(() => () => {
        clearTimeout(copyTimer.current)
        clearTimeout(followTimer.current)
      }, [])
      // Avoid reparsing incomplete JSON on every stream chunk.
      const settledCode = props.streaming && !String(props.code || '').trimEnd().endsWith('}') ? null : props.code
      const parsed = useMemo(() => parseCard(settledCode, t), [settledCode, props.localeId])

      const copyLabel = mode => copyState === mode + ':ok' ? t('copied') :
        copyState === mode + ':fail' ? t('copyFail') : t(mode)
      async function copy(mode, value) {
        try {
          await navigator.clipboard.writeText(value)
          setCopyState(mode + ':ok')
        } catch { setCopyState(mode + ':fail') }
        clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(() => setCopyState('idle'), 1500)
      }

      if (!parsed.ok) {
        if (props.streaming) {
          return h('div', { className: 'dr-skeleton', 'data-dr-theme': theme }, h('span', { className: 'dr-dot-pulse' }), t('streaming'))
        }
        // Default OPEN on parse failure so the user never loses information.
        return h('div', { className: 'dr-card', 'data-dr-theme': theme },
          h('details', { open: true, className: 'dr-details', style: { borderTop: 'none', marginTop: 0, paddingTop: 0 } },
            h('summary', null, h('span', { className: 'dr-chevron' }, '▸'), t('parseFail')),
            h('button', { type: 'button', className: 'dr-iconbtn', 'aria-live': 'polite', 'data-copy': 'source',
              onClick: () => copy('source', String(props.code ?? '')) }, copyLabel('source')),
            h('div', { className: 'dr-detail-block' },
              h('div', { className: 'dr-detail-body', style: { fontFamily: 'monospace' } }, String(props.code || '')))))
      }

      const card = parsed.data
      // Compact summary with < 4 items and no rich structure renders as clean list rows, not padded tiles.
      const renderKind = card.kind
      let body = null
      switch (renderKind) {
        case 'article': body = h(Article, { items: card.items, t, onToggle: updateExpanded }); break
        case 'compare': body = h(CompareTable, { card, t }); break
        case 'result':
        case 'diagnosis':
        case 'decision': body = h(TaskRows, { items: card.items }); break
        case 'chart': body = h(BarChart, { card }); break
        case 'metrics': body = h(MetricsGrid, { items: card.items }); break
        case 'steps': body = h(StepsList, { items: card.items, t }); break
        case 'flow': body = h(FlowChain, { items: card.items, t }); break
        case 'proscons': body = h(ProsCons, { items: card.items, t }); break
        default: body = h(SummaryList, { items: card.items })
      }

      const handleFollowup = async (q, i) => {
        if (followup) return
        setFollowup({ i, label: '…' })
        const actions = props.inputActions
        let label
        try {
          const span = actions?.captureInsertion?.()
          if (actions?.captureInsertion && (span == null || !actions.insertText)) {
            throw new Error('insertion unavailable')
          }
          // A stale insertion range must never cause a full draft replacement.
          const ok = span != null && actions?.insertText
            ? await actions.insertText(span.start > 0 && span.start === span.end ? '\n' + q : q, span)
            : await actions.setDraft(q)
          if (ok === false) throw new Error('draft rejected')
          label = '✓ ' + t('draftFilled')
        } catch {
          try {
            await navigator.clipboard.writeText(q)
            label = t('copied')
          } catch { label = t('copyFail') }
        }
        setFollowup({ i, label })
        followTimer.current = setTimeout(() => setFollowup(null), 1500)
      }

      return h('section', { ref: articleRef, className: 'dr-card', 'data-dr-theme': theme, 'data-dense-kind': card.kind },
        (card.title || card.kind) ? h('div', { className: 'dr-head' },
          h('span', { className: 'dr-tag' }, t(`tag.${card.kind}`)),
          card.title ? h(card.kind === 'article' ? 'h2' : 'span', { className: 'dr-title' }, rich(card.title, 'title')) : null,
          h('div', { className: 'dr-head-right' },
            card.kind === 'article' && card.items.some(it => it.more?.length) ? h('button', {
              type: 'button', className: 'dr-iconbtn dr-expand', 'aria-expanded': expanded,
              onClick: () => {
                articleRef.current.querySelectorAll('.dr-chapter details').forEach(d => { d.open = !expanded })
                updateExpanded()
              },
            }, t(expanded ? 'collapseAll' : 'expandAll')) : null,
            (card.details.length || (card.kind === 'article' && card.items.some(it => it.more?.length)) ? ['brief', 'full'] : ['copy']).map(mode => h('button', {
              key: mode, type: 'button', className: 'dr-iconbtn', 'aria-live': 'polite', 'data-copy': mode,
              onClick: () => copy(mode, cardToPlainText(card, mode === 'full', t)),
            }, copyLabel(mode))))) : null,
        card.lead ? h('p', { className: 'dr-lead' }, rich(card.lead, 'lead')) : null,
        card.risks.length ? h('aside', { className: 'dr-risks' },
          h('strong', null, '⚠ ' + t('risks')),
          card.risks.map((risk, i) => h('div', { key: i }, rich(risk, 'risk' + i)))) : null,
        body,
        card.details.map((d, i) => h(LazyDetail, { key:i, title:d.title || t('details') + ' ' + (i+1), text:d.body })),
        card.followups.length ? h('div', { className: 'dr-followups' },
          h('span', { className: 'dr-followup-label' }, t('followup.label')),
          card.followups.map((q, i) => h('button', {
            key: i, type: 'button', className: 'dr-chip',
            disabled: !!followup,
            title: t('draftFilledHint'),
            onClick: () => handleFollowup(q, i),
          }, (followup?.i === i ? followup.label : q + ' ↙')))) : null)
    }

    function makeDensityDock(form, localeService) {
      function icon(name) {
        const size = name === 'check' ? 11 : 16
        const d = {
          check:'M5 12l4 4L19 6',
          power:'M12 3v9 M6 6a9 9 0 1 0 12 0',
          auto:'M10 3l2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4Z M20 2v5 M17.5 4.5h5',
          balanced:'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
        }[name]
        return h('svg',{ width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
          strokeWidth:size===11?3:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true },h('path',{d}))
      }

      function DockPopup({ kind, label, title, disabled, content, children }) {
        const trigger = useRef(null)
        const pop = useRef(null)
        const [open, setOpen] = useState(false)
        const close = (focus = false) => {
          setOpen(false)
          if (focus) trigger.current?.focus({ preventScroll:true })
        }
        React.useLayoutEffect(() => {
          if (!open) return
          const box = pop.current, btn = trigger.current
          let native = false
          if (typeof box.showPopover === 'function' && typeof box.hidePopover === 'function') {
            try {
              box.popover = 'manual'
              box.showPopover()
              native = true
            } catch { box.removeAttribute('popover') }
          }
          if (!native) box.style.zIndex = '1000'
          const place = () => {
            const r = btn.getBoundingClientRect()
            if (!r.width || r.bottom < 0 || r.top > innerHeight) return close()
            const scale = box.getBoundingClientRect().width / box.offsetWidth || 1
            const above = r.top - 16, below = innerHeight - r.bottom - 16
            const up = above >= box.scrollHeight * scale || above >= below
            box.style.maxHeight = Math.max(0, up ? above : below) / scale + 'px'
            const { width, height } = box.getBoundingClientRect()
            box.style.left = Math.max(8,Math.min(r.right-width,innerWidth-width-8)) / scale + 'px'
            box.style.top = (up ? r.top-height-8 : r.bottom+8) / scale + 'px'
          }
          const outside = e => {
            if (!box.contains(e.target) && !btn.contains(e.target)) close()
          }
          place()
          box.querySelector('button:not(:disabled)')?.focus({ preventScroll:true })
          const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
          observer?.observe(btn)
          window.addEventListener('resize',place)
          document.addEventListener('scroll',place,true)
          document.addEventListener('pointerdown',outside,true)
          document.addEventListener('focusin',outside,true)
          return () => {
            observer?.disconnect()
            window.removeEventListener('resize',place)
            document.removeEventListener('scroll',place,true)
            document.removeEventListener('pointerdown',outside,true)
            document.removeEventListener('focusin',outside,true)
            if (native && box.isConnected) box.hidePopover()
          }
        }, [open])
        return h(React.Fragment, null,
          h('button', { ref:trigger, className:'dr-' + kind, type:'button', disabled, title,
            'aria-label':label, 'aria-expanded':open, 'aria-haspopup':'dialog',
            onClick:()=>setOpen(!open), onKeyDown:e=>{
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true) }
            } }, content),
          open && h('div', { ref:pop, className:'dr-pop', 'data-kind':kind, role:'dialog', 'aria-label':label,
            onClick:e=>{ if (e.target.closest('button')) close(true) },
            onKeyDown:e=>{
              if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return }
              const items = [...pop.current.querySelectorAll('button:not(:disabled)')]
              const i = items.indexOf(document.activeElement), n = items.length
              const next = { ArrowDown:i+1, ArrowRight:i+1, ArrowUp:i-1, ArrowLeft:i-1, Home:0, End:n-1 }[e.key]
              if (next != null && n) { e.preventDefault(); e.stopPropagation(); items[(next+n)%n].focus() }
            } }, children))
      }

      function DensityDock() {
        const subscribe = useMemo(() => (fn) => form.subscribe(fn), [])
        const getSnapshot = useMemo(() => () => form.getSnapshot(), [])
        const snap = useSyncExternalStore(subscribe, getSnapshot)
        const localeId = useLocaleId(localeService)
        const t = makeT(localeId)
        const lang = String(localeId).toLowerCase().startsWith('zh') ? 'zh' : 'en'
        const [pendingLevel, setPendingLevel] = useState(null)
        const [errorMsg, setErrorMsg] = useState('')
        const busyRef = useRef(false)
        const seqRef = useRef(0)

        const loading = !snap || snap.status !== 'ready' || !snap.value
        const writable = !loading && snap.writable !== false && (typeof form.mutate === 'function' || typeof form.set === 'function')
        const val = snap?.value || {}
        // Optimistic preview of the latest click; always superseded by committed snap.value.
        const effective = pendingLevel || (val.enabled === false ? 'off' : (val.level || 'balanced'))

        const choose = (level) => {
          if (busyRef.current || loading || !writable) return
          busyRef.current = true
          const seq = ++seqRef.current
          setPendingLevel(level)
          setErrorMsg('')

          // Always send BOTH fields atomically via mutate so stale enabled flags can never win.
          // NEVER pass expectedRevision here: ConfigFormController tracks pendingRevision
          // internally, and passing a snapshot revision causes SettingsConflictError.
          const targetEnabled = level !== 'off'
          const targetLevel = level === 'off' ? (val.level || 'balanced') : level
          const ops = [
            { op: 'set', path: ['level'], value: targetLevel },
            { op: 'set', path: ['enabled'], value: targetEnabled },
          ]
          Promise.resolve().then(async () => {
            if (typeof form.mutate === 'function') return form.mutate(ops)
            const previous = val.level || 'balanced'
            const changed = previous !== targetLevel
            if (changed && await form.set('level', targetLevel) === false) return false
            if ((val.enabled !== false) === targetEnabled) return true
            try {
              if (await form.set('enabled', targetEnabled) !== false) return true
            } catch { /* Restore the first write when a legacy host rejects the second. */ }
            if (changed && form.getSnapshot()?.value?.level === targetLevel) await form.set('level', previous)
            return false
          })
            .then((ok) => {
              if (seq !== seqRef.current) return
              if (ok === false) setErrorMsg(t('dock.saveFail'))
            })
            .catch(() => { if (seq === seqRef.current) setErrorMsg(t('dock.saveFail')) })
            .finally(() => {
              if (seq !== seqRef.current) return
              busyRef.current = false
              setPendingLevel(null)
            })
        }

        const theme = useTheme()
        const middle = (effective === 'off' ? val.level : effective) === 'auto' ? 'auto' : 'balanced'
        const alternate = middle === 'auto' ? 'balanced' : 'auto'
        const options = ['compact', middle, 'visual'].map(key => [key, t('level.' + key)])
        const off = effective === 'off'
        const short = { auto: 'Auto', compact: 'Min', balanced: 'Bal', visual: 'Vis', off: 'Off' }
        const hint = key => loading ? t('dock.unavailable') : !writable ? t('dock.readonly') : t('tip.' + key)
        const note = !loading && !writable ? t('dock.readonly') : errorMsg
        return h('div', { className: 'dr-dock-wrap', 'data-lang': lang, 'data-off': off ? '' : undefined },
          h('div', {
            className: 'dr-dock', 'data-dr-theme': theme, lang, 'data-short': short[effective],
            role: 'group', 'aria-label': t('dock.title'), 'aria-busy': !!pendingLevel,
          },
          h(DockPopup, { kind:'level', title:hint('density'), label:t('dock.title'), disabled:!writable,
            content:off ? t('disabled') : t('level.' + effective) },
            options.map(([key,label])=>h('button',{ key, type:'button', title:hint(key), 'data-action':key,
              'aria-pressed':effective === key, onClick:()=>choose(key) },label,effective === key && icon('check')))),
          options.map(([key, label]) => h('button', {
            key, type: 'button', title: hint(key),
            className: `dr-dock-btn${effective === key && !loading ? ' dr-active' : ''}`,
            'aria-pressed': effective === key && !loading ? 'true' : 'false',
            disabled: loading || !writable,
            onClick: () => choose(key),
            onKeyDown: event => {
              const controls = event.currentTarget.parentElement.querySelectorAll('.dr-dock-btn')
              const i = options.findIndex(([id]) => id === key)
              const next = { ArrowLeft: (i + controls.length - 1) % controls.length,
                ArrowRight: (i + 1) % controls.length, Home: 0, End: controls.length - 1 }[event.key]
              if (next == null) return
              event.preventDefault()
              controls[next].focus()
            },
          }, label)),
          h('div', { className: 'dr-menu' },
            h(DockPopup, { kind:'more', label:t('more'), title:t('more'),
              content:h('svg', { width:18, height:16, viewBox:'0 0 18 16', fill:'currentColor', 'aria-hidden':true },
                [3,9,15].map(cx=>h('circle',{ key:cx,cx,cy:8,r:1.5 }))) },
              h('button', { type:'button', 'data-action':alternate, disabled:!writable, title:hint(alternate),
                onClick:()=>choose(alternate) }, icon(alternate), t('use.' + alternate)),
              h('div',{ className:'dr-looks', role:'group', 'aria-label':t('theme') },
                h('span',null,t('theme')),
                h('div',{ className:'dr-tiles' },themes.map(key=>h('button',{
                  type:'button', key, title:t('tip.'+key), 'data-action':key, 'aria-pressed':theme===key,
                  onClick:()=>chooseTheme(key) },
                  h('span',{ className:'dr-swatch','aria-hidden':true }, theme===key && icon('check')), t(key))))),
              h('button',{ type:'button', 'data-action':off?'resume':'off', disabled:!writable,
                onClick:()=>choose(off ? val.level || 'balanced' : 'off') }, icon('power'), t(off?'resume':'tip.off'))))),
          note ? h('div', { className: 'dr-dock-note', role: 'alert' }, note) : null)
      }
      return DensityDock
    }

    return {
      inject: ['slots', 'configForms', 'locale'],
      apply(ctx) {
        let form
        try {
          const candidate = ctx.configForms?.get?.('dense-reply')
          if (typeof candidate?.getSnapshot === 'function' && typeof candidate.subscribe === 'function') form = candidate
        } catch { /* A missing settings schema must not prevent fence registration. */ }
        ctx.effect(() => {
          const style = document.createElement('style')
          style.setAttribute('data-dsh-dense-reply', '1')
          document.head.appendChild(style)
          const dispose = mountReading(form, style, ctx.locale)
          return () => { dispose(); style.remove() }
        }, 'dense-reply: styles')

        const FenceLayer = function DenseFenceLayer(props) {
          const localeId = useLocaleId(ctx.locale)
          return h(DenseCard, { ...props, localeId })
        }

        for (const key of ['dense', 'dsh-card']) {
          ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
            name: 'conversation.chat.markdown.fence',
            key,
            id: `dsh-dense-reply/fence-${key}`,
            order: 0,
          }, FenceLayer))
        }

        const Dock = form ? makeDensityDock(form, ctx.locale) : () => null
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dense-reply-dock',
          order: 40,
        }, Dock))
      },
    }
  },
})
