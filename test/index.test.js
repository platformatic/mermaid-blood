'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')

const {
  render, renderDetailed, detect, renderAsync, renderDetailedAsync, detectAsync, mayDraw, MermaidError, KINDS
} = require('..')

// The text of every label in an SVG, entities decoded.
function labels (svg) {
  return [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) =>
    m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'))
}

// A cheap well-formedness check: one root, and every tag closed in order.
function assertWellFormed (svg) {
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" /)
  assert.match(svg, /<\/svg>\n?$/)
  const open = []
  for (const [, close, name, selfClose] of svg.matchAll(/<(\/?)([a-zA-Z]+)(?:\s[^<>]*?)?(\/?)>/g)) {
    if (selfClose) continue
    if (close) assert.equal(open.pop(), name)
    else open.push(name)
  }
  assert.deepEqual(open, [])
  assert.doesNotMatch(svg, /<script|<foreignObject|href=|\son[a-z]+=/)
}

const SOURCES = {
  flowchart: {
    source: 'flowchart TD\n  A[Start] --> B{Choice}\n  B -->|yes| C(Done)\n  B -->|no| A',
    expect: ['Start', 'Choice', 'Done', 'yes', 'no']
  },
  sequence: {
    source: 'sequenceDiagram\n  participant Alice\n  actor Bob\n  Alice->>Bob: Hello Bob\n  Note over Alice,Bob: Greeting\n  Bob-->>Alice: Hi Alice',
    expect: ['Alice', 'Bob', 'Hello Bob', 'Greeting', 'Hi Alice']
  },
  state: {
    source: 'stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> [*]',
    expect: ['Idle', 'Running', 'start']
  },
  pie: {
    source: 'pie title Pets\n  "Dogs" : 386\n  "Cats" : 85',
    expect: ['Pets', 'Dogs', 'Cats', '82%', '18%']
  },
  class: {
    source: 'classDiagram\n  class Animal {\n    +String name\n    +eat() void\n  }\n  Animal <|-- Dog',
    expect: ['Animal', '+String name', '+eat() void', 'Dog']
  }
}

test('KINDS lists exactly the diagram types under test', () => {
  assert.deepEqual([...KINDS].sort(), Object.keys(SOURCES).sort())
})

for (const [kind, { source, expect }] of Object.entries(SOURCES)) {
  test(`renders a ${kind} diagram with its labels`, () => {
    const result = renderDetailed(source)
    assert.equal(result.kind, kind)
    assertWellFormed(result.svg)
    const found = labels(result.svg)
    for (const label of expect) assert.ok(found.includes(label), `missing label ${label}`)
    assert.ok(result.width > 0 && result.height > 0)
    assert.ok(result.svg.includes(`viewBox="0 0 ${+result.width.toFixed(2)} ${+result.height.toFixed(2)}"`))
    assert.equal(render(source), result.svg)
    assert.equal(detect(source), kind)
  })
}

test('graph is a flowchart, with subgraphs and shapes', () => {
  const svg = render('graph LR\n subgraph Team\n  A --> B\n end\n B -.-> C((End))')
  assertWellFormed(svg)
  assert.deepEqual(labels(svg).sort(), ['A', 'B', 'End', 'Team'])
})

test('label text is escaped and Unicode survives', () => {
  const svg = render('flowchart TD\n A["<script>alert(1)</script>"] --> B["héllo ✓ 日本"]')
  assertWellFormed(svg)
  assert.ok(svg.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(labels(svg).includes('héllo ✓ 日本'))
})

test('theme, colors and bare change the output', () => {
  const source = 'graph TD\nA-->B'
  const light = render(source)
  assert.ok(light.includes('fill="#ffffff"'))
  assert.ok(light.includes('role="img"'))

  const dark = render(source, { theme: 'dark' })
  assert.notEqual(dark, light)
  assert.ok(!dark.includes('fill="#ffffff"'))

  const colored = render(source, { colors: { nodeFill: '#f00', line: '#00ff0080', text: '#123456', background: '#abcdef' } })
  assert.ok(colored.includes('fill="#ff0000"'))
  assert.ok(colored.includes('fill="#00ff00" fill-opacity="0.5"'))
  assert.ok(colored.includes('fill="#123456"'))
  assert.ok(colored.includes('fill="#abcdef"'))

  const bare = render(source, { bare: true })
  assertWellFormed(bare)
  assert.ok(!bare.includes('role="img"'))
  assert.ok(!bare.includes('fill="#ffffff" stroke='))
})

test('layout options change the size', () => {
  const source = 'flowchart LR\n A[One] --> B[Two] --> C[Three] --> D[Four] --> E[Five] --> F[Six]'
  const base = renderDetailed(source, { autoTurn: false })
  assert.ok(renderDetailed(source, { autoTurn: false, fontSize: 24 }).width > base.width)
  assert.ok(renderDetailed(source, { autoTurn: false, padding: 100 }).height > base.height)
  assert.ok(renderDetailed(source, { autoTurn: false, rankSpacing: 200 }).width > base.width)
  // A wide diagram is turned to fit a narrow canvas unless told not to.
  const turned = renderDetailed(source, { maxWidth: 200 })
  const kept = renderDetailed(source, { maxWidth: 200, autoTurn: false })
  assert.ok(turned.height > kept.height)
})

test('errors carry a code and a position', () => {
  const cases = [
    ['', 'ERR_MERMAID_EMPTY'],
    ['   \n', 'ERR_MERMAID_EMPTY'],
    ['hello', 'ERR_MERMAID_UNSUPPORTED'],
    ['flowchart TD\n A[[[ -->', 'ERR_MERMAID_SYNTAX'],
    ['flowchart TD\nA-->B\nB--', 'ERR_MERMAID_SYNTAX']
  ]
  for (const [source, code] of cases) {
    for (const call of [render, renderDetailed, detect]) {
      assert.throws(() => call(source), (err) => {
        assert.ok(err instanceof MermaidError)
        assert.ok(err instanceof Error)
        assert.equal(err.code, code)
        assert.ok(err.message.length > 0)
        return true
      })
    }
  }
  assert.throws(() => render('flowchart TD\nA-->B\nB--'), { line: 3, column: 2, message: /\(line 3, column 2\)$/ })
})

test('diagram types the package does not draw are refused', () => {
  const headers = ['erDiagram', 'gantt', 'journey', 'gitGraph', 'mindmap', 'timeline', 'quadrantChart',
    'requirementDiagram', 'C4Context', 'sankey-beta', 'xychart-beta', 'block-beta']
  for (const header of headers) {
    assert.throws(() => render(`${header}\n  a`), { code: 'ERR_MERMAID_UNSUPPORTED', message: new RegExp(header) })
    assert.equal(mayDraw(`${header}\n  a`), false)
  }
})

test('limits are enforced and can be raised', () => {
  const source = 'flowchart TD\n' + Array.from({ length: 450 }, (_, i) => `n${i}-->n${i + 1}`).join('\n')
  assert.throws(() => render(source), { code: 'ERR_MERMAID_LIMIT', message: /400 nodes/ })
  assert.throws(() => detect(source), { code: 'ERR_MERMAID_LIMIT' })
  assertWellFormed(render(source, { limits: { maxNodes: 1500 } }))
  assert.equal(detect(source, { limits: { maxNodes: 1500 } }), 'flowchart')
  assert.throws(() => render('graph TD\nA-->B', { limits: { maxInputBytes: 5 } }), { code: 'ERR_MERMAID_LIMIT' })
})

test('mayDraw tells whether a partial source has a usable header', () => {
  assert.equal(mayDraw('flow'), false)
  assert.equal(mayDraw('flowchart TD\nA-->'), true)
  assert.equal(mayDraw('sequenceDiagram'), true)
  assert.equal(mayDraw(''), true)
})

test('arguments are validated', () => {
  assert.throws(() => render(), { name: 'TypeError', message: 'source must be a string' })
  assert.throws(() => render(Buffer.from('graph TD')), TypeError)
  assert.throws(() => detect(1), TypeError)
  assert.throws(() => mayDraw(null), TypeError)
  assert.throws(() => render('graph TD\nA', null), { name: 'TypeError', message: 'options must be an object' })
  assert.throws(() => render('graph TD\nA', { theme: 'blue' }), { message: "theme must be one of 'light', 'dark'" })
  assert.throws(() => render('graph TD\nA', { bare: 1 }), TypeError)
  assert.throws(() => render('graph TD\nA', { maxWidth: 0 }), TypeError)
  assert.throws(() => render('graph TD\nA', { fontSize: NaN }), TypeError)
  assert.throws(() => render('graph TD\nA', { fontSize: '12' }), TypeError)
  assert.throws(() => render('graph TD\nA', { colors: { text: 'red' } }), { message: /colors\.text must be a hex color/ })
  assert.throws(() => render('graph TD\nA', { colors: { nope: '#fff' } }), { message: 'colors.nope is not a known color' })
  assert.throws(() => render('graph TD\nA', { limits: { maxNodes: 1501 } }), TypeError)
  assert.throws(() => render('graph TD\nA', { limits: { maxEdges: 1.5 } }), TypeError)
})

test('the same input gives the same output, and many calls do not leak into each other', () => {
  const first = render(SOURCES.sequence.source)
  for (let i = 0; i < 200; i++) {
    assert.throws(() => render('nope'), MermaidError)
    assert.equal(render(SOURCES.sequence.source), first)
  }
})

test('the asynchronous functions give the same results as the synchronous ones', async () => {
  const source = 'flowchart TD\n  A[Start] --> B{Ok?}\n  B -->|yes| C[Done]\n  B -->|no| A'
  const options = { theme: 'dark', bare: true, colors: { nodeFill: '#f00' }, limits: { maxNodes: 50 } }
  assert.equal(await renderAsync(source), render(source))
  assert.equal(await renderAsync(source, options), render(source, options))
  assert.deepEqual(await renderDetailedAsync(source, options), renderDetailed(source, options))
  assert.equal(await detectAsync('sequenceDiagram\n  A->>B: hi'), 'sequence')
})

test('asynchronous calls return before the work is done and can overlap', async () => {
  const sources = Array.from({ length: 32 }, (_, i) => `flowchart TD\n  A${i}[Node ${i}] --> B${i}`)
  let ticks = 0
  const pending = Promise.all(sources.map((source) => renderAsync(source)))
  setImmediate(() => ticks++)
  const results = await pending
  assert.equal(ticks, 1)
  results.forEach((svg, i) => assert.equal(svg, render(sources[i])))
})

test('the asynchronous functions reject where the synchronous ones throw', async () => {
  await assert.rejects(renderAsync('flowchart TD\nA-->B\nB--'), (err) => {
    assert.ok(err instanceof MermaidError)
    assert.equal(err.code, 'ERR_MERMAID_SYNTAX')
    assert.equal(err.line, 3)
    assert.equal(err.column, 2)
    assert.match(err.message, /\(line 3, column 2\)$/)
    return true
  })
  await assert.rejects(renderDetailedAsync(''), { name: 'MermaidError', code: 'ERR_MERMAID_EMPTY', line: 1, column: 1 })
  await assert.rejects(detectAsync('gantt\n a'), { code: 'ERR_MERMAID_UNSUPPORTED', message: /gantt/ })
  await assert.rejects(renderAsync('graph TD\nA-->B', { limits: { maxInputBytes: 5 } }), { code: 'ERR_MERMAID_LIMIT' })
  // Bad arguments reject too, instead of throwing from the call.
  await assert.rejects(renderAsync(), { name: 'TypeError', message: 'source must be a string' })
  await assert.rejects(renderAsync('graph TD\nA', { theme: 'blue' }), TypeError)
  await assert.rejects(detectAsync(1), TypeError)
})
