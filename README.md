# mermaid-blood

Mermaid diagrams to SVG for Node.js, without a browser. It wraps [`mermaid`](https://github.com/anomalyco/blood/tree/dev/pkg/mermaid), the diagram parser and layout engine of the [Blood](https://github.com/anomalyco/blood) language, as a native addon built with [napi-blood](https://github.com/platformatic/napi-blood).

- Flowcharts, sequence diagrams, state diagrams, pie charts and class diagrams.
- Static SVG 1.1 output: no scripts, no `<foreignObject>`, no links, no inline CSS.
- Synchronous, a fraction of a millisecond for a small diagram, and no headless browser to install.
- Errors with a line and a column.

This is not the [Mermaid](https://mermaid.js.org) JavaScript library. It is a separate implementation that reads the same syntax for five diagram types, and its drawings look different.

> **Status:** experimental. Blood is pre-alpha.

## Install

```sh
npm install mermaid-blood
```

Prebuilt binaries are provided for Linux x64 (glibc) and macOS arm64. On other platforms, [build from source](#build-from-source).

## Usage

```js
const { render } = require('mermaid-blood')

const svg = render(`
flowchart TD
  A[Start] --> B{Choice}
  B -->|yes| C(Done)
  B -->|no| A
`)
// '<svg xmlns="http://www.w3.org/2000/svg" width="145.18" height="276.97" ...'
```

ES modules work too: `import { render } from 'mermaid-blood'`.

## API

### `render(source, [options])`

Renders a string of Mermaid source and returns the SVG document as a string.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `theme` | `'light'`, `'dark'` | `'light'` | The built-in palette to start from. |
| `colors` | object | none | Overrides for single colors, see below. |
| `bare` | `boolean` | `false` | Omit the background rectangle and the `role="img"` attribute, for inlining in a page. |
| `maxWidth` | number | `680` | Width the layout tries to fit, in SVG user units. |
| `fontSize` | number | `12` | Font size of node labels. Edge labels and titles scale with it. |
| `padding` | number | `20` | Space around the diagram. |
| `nodeSpacing` | number | `36` | Space between nodes of the same rank. |
| `rankSpacing` | number | `44` | Space between ranks. |
| `wrapWidth` | number | `200` | Width at which labels wrap. |
| `autoTurn` | `boolean` | `true` | Let the layout rotate a diagram that would be wider than `maxWidth`. |
| `limits` | object | see below | Resource bounds. |

`colors` takes hex strings (`'#rgb'`, `'#rgba'`, `'#rrggbb'` or `'#rrggbbaa'`) for `text`, `background`, `nodeFill`, `nodeBorder` and `line`. Styles written in the diagram itself, such as `classDef` and `style`, still win for the nodes they name.

`limits` bounds what a single diagram may use, which matters when the source is not yours:

| Limit | Default | Most you can set |
| --- | --- | --- |
| `maxInputBytes` | 262,144 | 1,048,576 |
| `maxNodes` (nodes, participants, slices or classes) | 400 | 1,500 |
| `maxEdges` (edges, messages or relations) | 1,500 | 4,000 |

### `renderDetailed(source, [options])`

Like `render`, but returns `{ svg, kind, width, height }`. `kind` is one of `'flowchart'`, `'sequence'`, `'state'`, `'pie'` and `'class'`; `width` and `height` are those of the SVG.

### `detect(source, [options])`

Parses the source without drawing it and returns its `kind`. It throws on the same parse errors as `render`. The only option is `limits`.

### `mayDraw(source)`

A cheap check for live previews of source that is still being typed or streamed. It returns `false` while the first line is not yet the header of a supported diagram type, and `true` once it is, or when there is no content yet. It does not parse the body, so `render` can still throw.

### `renderAsync`, `renderDetailedAsync`, `detectAsync`

These take the same arguments as `render`, `renderDetailed` and `detect`, and return a `Promise` for the same result. The diagram is drawn on a thread of the libuv pool, so the event loop keeps running.

```js
const { renderAsync } = require('mermaid-blood')

const svg = await renderAsync('flowchart TD\n  A --> B')
```

Errors reject the promise, bad arguments included. The pool has four threads by default; set `UV_THREADPOOL_SIZE` before Node.js starts to change it.

### `KINDS`

The array of diagram kinds: `['flowchart', 'sequence', 'state', 'pie', 'class']`.

### Errors

A diagram that cannot be drawn throws a `MermaidError`, an `Error` with a `code`, and a 1-based `line` and `column`:

| `code` | When |
| --- | --- |
| `ERR_MERMAID_EMPTY` | The source has no content. |
| `ERR_MERMAID_UNSUPPORTED` | The diagram type is not one of the five above. |
| `ERR_MERMAID_SYNTAX` | The source does not parse. |
| `ERR_MERMAID_LIMIT` | The diagram exceeds one of the `limits`, or a fixed bound of the layout. |

```js
try {
  render('flowchart TD\nA-->B\nB--')
} catch (err) {
  err.code    // 'ERR_MERMAID_SYNTAX'
  err.message // 'unexpected trailing tokens (line 3, column 2)'
  err.line    // 3
}
```

Wrong argument types throw a `TypeError`. The asynchronous functions reject with the same errors.

## Supported diagrams

| Diagram | Headers | Notes |
| --- | --- | --- |
| Flowchart | `flowchart`, `graph` | All directions, the 14 classic bracket shapes, edge styles and labels, nested subgraphs, `classDef`, `class`, `:::` and `style`. `click` and `linkStyle` are ignored. |
| Sequence | `sequenceDiagram` | Participants and actors, all standard arrows, activations, notes, and `loop`, `alt`, `opt`, `par`, `critical`, `break` and `rect` blocks. |
| State | `stateDiagram`, `stateDiagram-v2` | Transitions, composite states, concurrency, choice, fork and join, notes. |
| Pie | `pie` | `title` and `showData`. |
| Class | `classDiagram` | Members with visibility, annotations, generics, namespaces, relations with multiplicities. |

Everything else is refused with `ERR_MERMAID_UNSUPPORTED`: `erDiagram`, `gantt`, `journey`, `gitGraph`, `mindmap`, `timeline`, `quadrantChart`, `requirementDiagram`, C4, Sankey, XY charts, block diagrams and the rest. The [`mermaid` package README](https://github.com/anomalyco/blood/tree/dev/pkg/mermaid) lists the supported syntax of each type in detail.

## Limits

- Five diagram types, see above.
- Text is measured with a fixed width per character, not with a real font, and the SVG asks for the generic `sans-serif` family. Boxes are sized generously for Latin text; wide scripts such as CJK can overflow their box.
- `%%{init: ...}%%` directives are skipped, so themes and configuration set inside the diagram have no effect.
- There is no PNG output. Convert the SVG with another tool.
- The whole input and output of a call cross the JavaScript boundary as copies.
- `render`, `renderDetailed` and `detect` block the event loop while they run. Use the asynchronous forms for large diagrams on a server.
- There are no prebuilt binaries for Windows, Linux arm64, musl or Intel Macs.

## Build from source

You need Node.js 22.13 or later, a C compiler, and the Blood toolchain:

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"

npm install
blood pkg fetch
npm run build
npm test
```

`blood pkg fetch` downloads the `mermaid` package and its dependencies pinned in `package.lock`. `npm run build` compiles `src/lib.blood` to `mermaid-blood.<platform>.node` and generates `binding.js`, the loader that `index.js` wraps.

## How it works

- `src/lib.blood` exports three functions with napi-blood's derives, two of them also in an asynchronous form. Options and results cross as plain objects. `mermaid` is pure Blood with no capabilities and no C code.
- `src/napi_generated.blood` is the Node-API registration, generated by `napi-blood build`. It is committed; do not edit it.
- `napi/` is the napi-blood runtime, vendored.
- Native functions declare their failures as a `MermaidError` enum. napi-blood throws each variant with its own `code`, and `index.js` rethrows it as the JavaScript `MermaidError` class, reading the line and column from the end of the message.
- `index.js` validates options and fills in defaults.

## Releasing

See [RELEASING.md](RELEASING.md).

## License

MIT
