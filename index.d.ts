/** The diagram types that can be rendered. */
export type DiagramKind = 'flowchart' | 'sequence' | 'state' | 'pie' | 'class'

/** `'#rgb'`, `'#rgba'`, `'#rrggbb'` or `'#rrggbbaa'`. */
export type HexColor = string

export interface Colors {
  /** Label text. */
  text?: HexColor
  /** The canvas behind the diagram. Not drawn when `bare` is set. */
  background?: HexColor
  /** Fill of nodes that have no style of their own. */
  nodeFill?: HexColor
  /** Border of nodes that have no style of their own. */
  nodeBorder?: HexColor
  /** Edges and arrowheads. */
  line?: HexColor
}

export interface Limits {
  /** Largest source accepted, in UTF-8 bytes. Default: `262144`. At most `1048576`. */
  maxInputBytes?: number
  /** Nodes, participants, slices or classes. Default: `400`. At most `1500`. */
  maxNodes?: number
  /** Edges, messages or relations. Default: `1500`. At most `4000`. */
  maxEdges?: number
}

export interface DetectOptions {
  limits?: Limits
}

export interface RenderOptions {
  /** The built-in palette to start from. Default: `'light'`. */
  theme?: 'light' | 'dark'
  /** Overrides for single colors of the palette. */
  colors?: Colors
  /** Omit the background rectangle and the `role` attribute, for inlining in HTML. Default: `false`. */
  bare?: boolean
  /** Width the layout tries to fit, in SVG user units. Default: `680`. */
  maxWidth?: number
  /** Font size of node labels, in points. Edge labels and titles scale with it. Default: `12`. */
  fontSize?: number
  /** Space around the diagram. Default: `20`. */
  padding?: number
  /** Space between nodes of the same rank. Default: `36`. */
  nodeSpacing?: number
  /** Space between ranks. Default: `44`. */
  rankSpacing?: number
  /** Width at which labels wrap. Default: `200`. */
  wrapWidth?: number
  /** Let the layout rotate a diagram that would be wider than `maxWidth`. Default: `true`. */
  autoTurn?: boolean
  limits?: Limits
}

export interface RenderResult {
  svg: string
  kind: DiagramKind
  /** Width of the SVG, in user units. */
  width: number
  /** Height of the SVG, in user units. */
  height: number
}

/** Thrown when a diagram cannot be parsed or laid out. */
export declare class MermaidError extends Error {
  name: 'MermaidError'
  code: 'ERR_MERMAID_EMPTY' | 'ERR_MERMAID_UNSUPPORTED' | 'ERR_MERMAID_SYNTAX' | 'ERR_MERMAID_LIMIT'
  /** 1-based line of the error, or `0` when it has no position. */
  line: number
  /** 1-based column of the error, or `0` when it has no position. */
  column: number
}

/** The diagram types that can be rendered. */
export declare const KINDS: DiagramKind[]

/** Renders Mermaid source to an SVG document. */
export declare function render(source: string, options?: RenderOptions): string

/** Renders Mermaid source and also reports the diagram type and the size of the SVG. */
export declare function renderDetailed(source: string, options?: RenderOptions): RenderResult

/** Parses Mermaid source without drawing it and returns its diagram type. */
export declare function detect(source: string, options?: DetectOptions): DiagramKind

/** Like `render`, on a thread of the libuv pool. Errors reject the promise. */
export declare function renderAsync(source: string, options?: RenderOptions): Promise<string>

/** Like `renderDetailed`, on a thread of the libuv pool. Errors reject the promise. */
export declare function renderDetailedAsync(source: string, options?: RenderOptions): Promise<RenderResult>

/** Like `detect`, on a thread of the libuv pool. Errors reject the promise. */
export declare function detectAsync(source: string, options?: DetectOptions): Promise<DiagramKind>

/**
 * A cheap check for live previews: whether source that is still being typed
 * or streamed has a complete header of a supported diagram type. Empty and
 * comment-only source gives `true`; an unfinished or unsupported header gives
 * `false`. It does not parse the body, so `render` can still throw.
 */
export declare function mayDraw(source: string): boolean
