'use strict'

const binding = require('./binding.js')

const THEMES = ['light', 'dark']
const KINDS = ['flowchart', 'sequence', 'state', 'pie', 'class']
const COLORS = ['text', 'background', 'nodeFill', 'nodeBorder', 'line']

class MermaidError extends Error {
  constructor (outcome) {
    const where = outcome.line > 0 ? ` (line ${outcome.line}, column ${outcome.column})` : ''
    super(outcome.message + where)
    this.name = 'MermaidError'
    this.code = outcome.code
    // 1-based; 0 when the error has no position.
    this.line = outcome.line
    this.column = outcome.column
  }
}

function objectOf (name, value) {
  if (value === undefined) return {}
  if (value === null || typeof value !== 'object') {
    throw new TypeError(`${name} must be an object`)
  }
  return value
}

function oneOf (name, value, allowed, fallback) {
  if (value === undefined) return fallback
  if (!allowed.includes(value)) {
    throw new TypeError(`${name} must be one of ${allowed.map((v) => `'${v}'`).join(', ')}`)
  }
  return value
}

function booleanOf (name, value, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw new TypeError(`${name} must be a boolean`)
  return value
}

function numberOf (name, value, fallback, min, max) {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !(value >= min && value <= max)) {
    throw new TypeError(`${name} must be a number between ${min} and ${max}`)
  }
  return value
}

function integerOf (name, value, fallback, max) {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new TypeError(`${name} must be an integer between 1 and ${max}`)
  }
  return value
}

function textOf (name, value) {
  if (typeof value !== 'string') throw new TypeError(`${name} must be a string`)
  return value
}

// '#rgb', '#rgba', '#rrggbb' or '#rrggbbaa' to a 0xRRGGBBAA word.
function colorOf (name, value) {
  if (value === undefined) return null
  if (typeof value !== 'string' || !/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
    throw new TypeError(`${name} must be a hex color such as '#1f2328'`)
  }
  let hex = value.slice(1)
  if (hex.length <= 4) hex = hex.replace(/./g, (c) => c + c)
  if (hex.length === 6) hex += 'ff'
  return parseInt(hex, 16)
}

function nativeOptions (options) {
  options = objectOf('options', options)
  const colors = objectOf('colors', options.colors)
  for (const key of Object.keys(colors)) {
    if (!COLORS.includes(key)) throw new TypeError(`colors.${key} is not a known color`)
  }
  const limits = objectOf('limits', options.limits)
  return {
    dark: oneOf('theme', options.theme, THEMES, 'light') === 'dark',
    bare: booleanOf('bare', options.bare, false),
    max_width: numberOf('maxWidth', options.maxWidth, 680, 1, 1000000),
    font_size: numberOf('fontSize', options.fontSize, 12, 1, 200),
    padding: numberOf('padding', options.padding, 20, 0, 10000),
    node_spacing: numberOf('nodeSpacing', options.nodeSpacing, 36, 0, 10000),
    rank_spacing: numberOf('rankSpacing', options.rankSpacing, 44, 0, 10000),
    wrap_width: numberOf('wrapWidth', options.wrapWidth, 200, 1, 100000),
    auto_turn: booleanOf('autoTurn', options.autoTurn, true),
    max_input_bytes: integerOf('limits.maxInputBytes', limits.maxInputBytes, 262144, 1048576),
    max_nodes: integerOf('limits.maxNodes', limits.maxNodes, 400, 1500),
    max_edges: integerOf('limits.maxEdges', limits.maxEdges, 1500, 4000),
    text: colorOf('colors.text', colors.text),
    background: colorOf('colors.background', colors.background),
    node_fill: colorOf('colors.nodeFill', colors.nodeFill),
    node_border: colorOf('colors.nodeBorder', colors.nodeBorder),
    line: colorOf('colors.line', colors.line)
  }
}

function checked (outcome) {
  if (!outcome.ok) throw new MermaidError(outcome)
  return outcome
}

function renderDetailed (source, options) {
  textOf('source', source)
  const { svg, kind, width, height } = checked(binding.render(source, nativeOptions(options)))
  return { svg, kind, width, height }
}

function render (source, options) {
  return renderDetailed(source, options).svg
}

function detect (source, options) {
  textOf('source', source)
  options = objectOf('options', options)
  return checked(binding.parse(source, nativeOptions({ limits: options.limits }))).kind
}

function mayDraw (source) {
  return binding.may_draw(textOf('source', source))
}

module.exports = { render, renderDetailed, detect, mayDraw, MermaidError, KINDS }
module.exports.default = module.exports
