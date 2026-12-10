import { Fragment } from 'react'

// Turns a tree of pure React elements (no hooks, no context) into SVG markup. Next.js does not
// allow react-dom/server in route handlers, and the share image only needs the pet's static
// pose, so this small renderer covers what the pet art uses.

// SVG attributes that keep their camelCase name, as React leaves them.
const CAMEL_ATTRIBUTES = new Set([
  'viewBox',
  'preserveAspectRatio',
  'gradientTransform',
  'gradientUnits',
  'patternUnits',
  'patternTransform',
  'clipPathUnits',
  'markerWidth',
  'markerHeight',
  'refX',
  'refY',
  'stdDeviation',
  'textLength',
  'lengthAdjust',
  'spreadMethod',
  'startOffset',
  'pathLength',
  'filterUnits',
  'maskUnits',
  'maskContentUnits'
])

const RENAMED_ATTRIBUTES = {
  className: 'class',
  htmlFor: 'for',
  xlinkHref: 'xlink:href'
}

const UNITLESS_STYLES = new Set([
  'opacity',
  'fillOpacity',
  'strokeOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
  'fontWeight',
  'lineHeight',
  'zIndex',
  'order',
  'zoom'
])

const SKIPPED_PROPS = new Set(['children', 'key', 'ref', 'dangerouslySetInnerHTML'])

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${ letter.toLowerCase() }`)

export const escapeText = (text) => String(text)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')

const escapeAttribute = (text) => escapeText(text).replaceAll('"', '&quot;')

const attributeName = (name) => {
  if (RENAMED_ATTRIBUTES[name]) return RENAMED_ATTRIBUTES[name]
  if (CAMEL_ATTRIBUTES.has(name)) return name

  return kebab(name)
}

const styleValue = (name, value) => {
  const needsUnit = typeof value === 'number' &&
    value !== 0 &&
    !name.startsWith('--') &&
    !UNITLESS_STYLES.has(name)

  return needsUnit ? `${ value }px` : String(value)
}

const hasStyleValue = (value) => value !== null && value !== undefined && value !== ''

const styleText = (style) => Object.entries(style)
  .filter(([, value]) => hasStyleValue(value))
  .map(([name, value]) => {
    const property = name.startsWith('--') ? name : kebab(name)

    return `${ property }:${ styleValue(name, value) }`
  })
  .join(';')

const isRenderedValue = (value) => value !== null &&
  value !== undefined &&
  value !== false &&
  typeof value !== 'function'

const attributeOf = ([name, value]) => {
  if (name === 'style') return `style="${ escapeAttribute(styleText(value)) }"`

  const shown = value === true ? '' : value

  return `${ attributeName(name) }="${ escapeAttribute(shown) }"`
}

const attributesOf = (props) => Object.entries(props)
  .filter(([name]) => !SKIPPED_PROPS.has(name))
  .filter(([, value]) => isRenderedValue(value))
  .map(attributeOf)
  .map((text) => ` ${ text }`)
  .join('')

const isEmptyNode = (node) => node === null ||
  node === undefined ||
  typeof node === 'boolean'

const isTextNode = (node) => typeof node === 'string' || typeof node === 'number'

const renderElement = (type, props) => {
  const inner = renderNode(props.children)

  return inner === ''
    ? `<${ type }${ attributesOf(props) }/>`
    : `<${ type }${ attributesOf(props) }>${ inner }</${ type }>`
}

export const renderNode = (node) => {
  if (isEmptyNode(node)) return ''
  if (Array.isArray(node)) return node.map(renderNode).join('')
  if (isTextNode(node)) return escapeText(node)

  const { type, props } = node

  if (type === Fragment) return renderNode(props.children)
  if (typeof type === 'function') return renderNode(type(props))

  return renderElement(type, props)
}
