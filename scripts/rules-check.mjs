// Checks the code against the formatting rules in docs/SPEC.md section 8 and prints one line per
// finding as `path:line rule`. It reads the code as text with a small scanner (strings,
// templates, comments and regex literals), so it needs no packages. It catches the mechanical
// rules only: readability (dense lines, unnamed predicates, if-chains) still needs a person.
//
//   node scripts/rules-check.mjs [file or folder ...]
//
// With no arguments it checks app/, scripts/ and the config files at the top of the project.
// Exits with 1 when it finds something.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join, relative } from 'node:path'

const ROOT = process.cwd()
const DEFAULT_TARGETS = [
  'app',
  'scripts',
  'next.config.mjs',
  'eslint.config.mjs',
  'vitest.config.mjs'
]

const SKIP_FOLDERS = new Set(['node_modules', '.next', 'out', 'build', 'fixtures'])
const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.jsx'])
const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.tsx'])
const MAX_LINE = 100

// A row of a one-line table may run a little over, so it keeps the shape of the rows around it.
const TABLE_ROW_SLACK = 15

// A line that is mostly one long string (an SVG path, a class list) cannot be wrapped.
const UNBREAKABLE_REST = 40

// Next.js needs a default export from these files.
const DEFAULT_EXPORT_FILES = new Set([
  'page',
  'layout',
  'loading',
  'error',
  'global-error',
  'not-found',
  'global-not-found',
  'forbidden',
  'unauthorized',
  'template',
  'default',
  'manifest',
  'robots',
  'sitemap',
  'icon',
  'apple-icon',
  'opengraph-image',
  'twitter-image',
  'proxy',
  'middleware'
])

// Names Next.js reads from a route or page file, which keep their lowercase spelling.
const NEXT_EXPORT_NAMES = new Set([
  'metadata',
  'viewport',
  'runtime',
  'dynamic',
  'dynamicParams',
  'revalidate',
  'fetchCache',
  'preferredRegion',
  'maxDuration',
  'config',
  'alt',
  'size',
  'contentType'
])

const HTTP_LIBRARIES = ['axios', 'node-fetch', 'got', 'ky', 'superagent', 'request', 'undici']

const REGEX_AFTER_CHARS = new Set('(,=:[!&|?{};+-*%~^'.split(''))
const REGEX_AFTER_WORDS = new Set([
  'return',
  'typeof',
  'case',
  'do',
  'else',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'throw',
  'yield',
  'await'
])

const BLOCK_AFTER_WORDS = new Set(['else', 'try', 'finally', 'do'])
const CONTROL_WORDS = /^(if|else|for|while|switch|try|do|return|case|default|throw)\b/
const CONTINUES_AT_END = /(=|\+|-|\*|\/|%|&&|\|\||\?\?|\?|:|,|\.|\(|\[|\{|=>)$/
const CONTINUES_AT_START = /^(\.|\?|:|&&|\|\||\?\?|\+ |else\b|catch\b|finally\b)/
const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/
const DATA_VALUE = /^(-?\d|'|`|\[(?!\])|\{(?!\})|Object\.freeze\()/

const isWordChar = (char) => /[\w$]/.test(char ?? '')
const isBlank = (line) => line.trim() === ''

// Scanning: one pass over the file that blanks out strings, templates, comments and regex
// literals, so the checks below can read the code without being fooled by text.

const lastWordBefore = (code, index) => {
  const match = code.slice(0, index).match(/([\w$]+)\s*$/)

  return match ? match[1] : ''
}

const lastCharBefore = (code, index) => {
  const match = code.slice(0, index).match(/(\S)\s*$/)

  return match ? match[1] : ''
}

const startsRegex = (code, index) => {
  const char = lastCharBefore(code, index)
  const word = lastWordBefore(code, index)

  if (char === '') return true
  if (char === '<') return false
  if (code.slice(0, index).trimEnd().endsWith('=>')) return true
  if (isWordChar(char)) return REGEX_AFTER_WORDS.has(word)

  return REGEX_AFTER_CHARS.has(char)
}

const createScan = (source) => ({
  source,
  masked: source.split(''),
  strings: [],
  comments: [],
  templateGaps: [],
  index: 0
})

const lineAt = (source, index) => {
  let line = 1

  for (let at = 0; at < index; at += 1) {
    if (source[at] === '\n') line += 1
  }

  return line
}

const blank = (scan, from, to) => {
  for (let at = from; at < to; at += 1) {
    if (scan.masked[at] !== '\n') scan.masked[at] = ' '
  }
}

const skipQuoted = (scan, quote) => {
  const { source } = scan
  const start = scan.index
  let at = start + 1

  while (at < source.length && source[at] !== quote && source[at] !== '\n') {
    at += source[at] === '\\' ? 2 : 1
  }

  scan.strings.push({ start, end: at + 1, quote })
  blank(scan, start + 1, at)
  scan.index = at + 1
}

const skipLineComment = (scan) => {
  const end = scan.source.indexOf('\n', scan.index)
  const stop = end === -1 ? scan.source.length : end

  scan.comments.push({ start: scan.index, end: stop })
  blank(scan, scan.index, stop)
  scan.index = stop
}

const skipBlockComment = (scan) => {
  const end = scan.source.indexOf('*/', scan.index + 2)
  const stop = end === -1 ? scan.source.length : end + 2

  scan.comments.push({ start: scan.index, end: stop })
  blank(scan, scan.index, stop)
  scan.index = stop
}

const skipRegex = (scan) => {
  const { source } = scan
  let at = scan.index + 1
  let inClass = false

  while (at < source.length && source[at] !== '\n') {
    const char = source[at]

    if (char === '\\') at += 1
    else if (char === '[') inClass = true
    else if (char === ']') inClass = false
    else if (char === '/' && !inClass) break

    at += 1
  }

  // The whole literal reads as one value, so a line ending in a regex does not look unfinished.
  blank(scan, scan.index, at + 1)
  scan.masked[scan.index] = '0'
  scan.index = at + 1
}

// Templates nest: `a ${ b ? `c ${ d }` : e }`. Each open `${` remembers its brace depth so the
// matching `}` hands control back to the template text.
const scanTemplate = (scan) => {
  const { source } = scan
  const start = scan.index
  let at = start + 1

  while (at < source.length) {
    const char = source[at]

    if (char === '\\') {
      at += 2
      continue
    }

    if (char === '`') break

    if (char === '$' && source[at + 1] === '{') {
      blank(scan, start + 1, at)
      scan.templateGaps.push({ index: at, side: 'open' })
      scan.index = at + 2
      scanCode(scan, true)
      scan.templateGaps.push({ index: scan.index - 1, side: 'close' })

      return scanTemplateRest(scan, start)
    }

    at += 1
  }

  blank(scan, start + 1, at)
  scan.strings.push({ start, end: at + 1, quote: '`' })
  scan.index = at + 1
}

const scanTemplateRest = (scan, start) => {
  const restStart = scan.index - 1

  scan.index = restStart
  scanTemplate(scan)
  scan.strings.push({ start, end: scan.index, quote: '`' })
}

const scanCode = (scan, insideTemplate = false) => {
  const { source } = scan
  let depth = 0

  while (scan.index < source.length) {
    const char = source[scan.index]
    const next = source[scan.index + 1]

    if (char === '/' && next === '/') skipLineComment(scan)
    else if (char === '/' && next === '*') skipBlockComment(scan)
    else if (char === '\'' || char === '"') skipQuoted(scan, char)
    else if (char === '`') scanTemplate(scan)
    else if (char === '/' && startsRegex(source, scan.index)) skipRegex(scan)
    else if (char === '{') {
      depth += 1
      scan.index += 1
    } else if (char === '}' && insideTemplate && depth === 0) {
      scan.index += 1

      return
    } else {
      if (char === '}') depth -= 1
      scan.index += 1
    }
  }
}

const scanFile = (source) => {
  const scan = createScan(source)

  scanCode(scan)

  return {
    strings: scan.strings,
    comments: scan.comments,
    templateGaps: scan.templateGaps,
    masked: scan.masked.join('')
  }
}

// Checks that read the scan. Each returns a list of { line, rule }.

const checkQuotes = ({ source, scan }) => {
  const isDouble = (string) => string.quote === '"'

  return scan.strings
    .filter(isDouble)
    .map((string) => ({ line: lineAt(source, string.start), rule: 'double-quotes' }))
}

const checkTemplateSpacing = ({ source, scan }) => {
  const isTight = (gap) => {
    const neighbour = gap.side === 'open' ? source[gap.index + 2] : source[gap.index - 1]

    return !/\s/.test(neighbour)
  }

  return scan.templateGaps
    .filter(isTight)
    .map((gap) => ({ line: lineAt(source, gap.index), rule: 'template-spacing' }))
}

const checkSemicolons = ({ source, scan }) => {
  const findings = []
  const forHeader = /\bfor\s*\(/g
  const allowed = []
  let match

  while ((match = forHeader.exec(scan.masked))) {
    const open = match.index + match[0].length - 1

    allowed.push([open, closingIndex(scan.masked, open)])
  }

  const isInForHeader = (index) => {
    const holds = ([from, to]) => index > from && index < to

    return allowed.some(holds)
  }

  // JSX text like &ldquo; ends in a semicolon that is not a statement end.
  const endsEntity = (index) => /&#?\w+$/.test(scan.masked.slice(Math.max(0, index - 12), index))

  for (let at = 0; at < scan.masked.length; at += 1) {
    const isSemicolon = scan.masked[at] === ';'

    if (isSemicolon && !isInForHeader(at) && !endsEntity(at)) {
      findings.push({ line: lineAt(source, at), rule: 'semicolon' })
    }
  }

  return findings
}

const closingIndex = (code, open) => {
  const pairs = { '(': ')', '[': ']', '{': '}' }
  const close = pairs[code[open]]
  let depth = 0

  for (let at = open; at < code.length; at += 1) {
    if (code[at] === code[open]) depth += 1
    if (code[at] === close) depth -= 1
    if (depth === 0) return at
  }

  return code.length
}

const checkTrailingCommas = ({ source, scan }) => {
  const findings = []
  const trailing = /,(\s*)[\])}]/g
  let match

  while ((match = trailing.exec(scan.masked))) {
    findings.push({ line: lineAt(source, match.index), rule: 'trailing-comma' })
  }

  return findings
}

// Built from parts, so this file does not flag itself.
const DASH_SPELLINGS = [String.fromCodePoint(0x2014), '\\u' + '2014', '&m' + 'dash;']

const checkEmDashes = ({ lines }) => {
  const hasDash = (line) => DASH_SPELLINGS.some((spelling) => line.includes(spelling))

  return lines
    .map((line, index) => ({ line: index + 1, text: line }))
    .filter(({ text }) => hasDash(text))
    .map(({ line }) => ({ line, rule: 'em-dash' }))
}

const checkKeywords = ({ file, maskedLines }) => {
  const name = basename(file, extname(file))
  const mayExportDefault = DEFAULT_EXPORT_FILES.has(name) || name.endsWith('.config')
  const isPageFunction = (text) => {
    return mayExportDefault && /^export default (async )?function [A-Z]/.test(text.trim())
  }

  const rowsFor = (text, line) => {
    const rows = []

    if (/\bvar\s/.test(text)) rows.push({ line, rule: 'var' })
    if (/\bfunction\b/.test(text) && !isPageFunction(text)) {
      rows.push({ line, rule: 'function-declaration' })
    }

    if (/\bexport default\b|\bas default\b/.test(text) && !mayExportDefault) {
      rows.push({ line, rule: 'default-export' })
    }

    return rows
  }

  return maskedLines.flatMap((text, index) => rowsFor(text, index + 1))
}

const checkImports = ({ file, lines }) => {
  const insideApp = file.startsWith('app/')
  const libraryPattern = new RegExp(`from '(${ HTTP_LIBRARIES.join('|') })'`)

  const rowsFor = (text, line) => {
    const rows = []
    const isImport = /^\s*(import|export)\b|\bimport\(/.test(text)

    if (!isImport) return rows

    if (insideApp && /(from |import\()'\.\.\//.test(text)) {
      rows.push({ line, rule: 'relative-import' })
    }

    if (libraryPattern.test(text)) rows.push({ line, rule: 'http-library' })

    return rows
  }

  return lines.flatMap((text, index) => rowsFor(text, index + 1))
}

const declaredNames = (pattern) => {
  const inner = pattern.replace(/^[{[]|[}\]]$/g, '')

  return inner
    .split(',')
    .map((part) => part.split(':').pop().split('=')[0].replace('...', '').trim())
    .filter((name) => /^[\w$]+$/.test(name))
}

const isReassigned = (code, name, declaredAt) => {
  const escaped = name.replace(/\$/g, '\\$')
  const assignment = new RegExp(
    `(?<![\\w$.])${ escaped }\\s*(\\*\\*|<<|>>>?|&&|\\|\\||\\?\\?|[-+*/%&|^])?=(?!=)`,
    'g'
  )

  const step = new RegExp(`(\\+\\+|--)${ escaped }\\b|(?<![\\w$.])${ escaped }(\\+\\+|--)`)
  const assignments = [...code.matchAll(assignment)].filter((match) => match.index !== declaredAt)

  return assignments.length > 0 || step.test(code)
}

const checkLet = ({ source, scan }) => {
  const findings = []
  const declaration = /\blet\s+(\{[^}]*\}|\[[^\]]*\]|[\w$]+)/g
  let match

  while ((match = declaration.exec(scan.masked))) {
    const nameAt = match.index + match[0].length - match[1].length
    const names = declaredNames(match[1])
    const isUnused = (name) => !isReassigned(scan.masked, name, nameAt)

    if (names.length > 0 && names.every(isUnused)) {
      findings.push({ line: lineAt(source, match.index), rule: 'let-never-reassigned' })
    }
  }

  return findings
}

// A top-level object that the file changes later is state, not a constant.
const isMutated = (code, name) => {
  const escaped = name.replace(/\$/g, '\\$')
  const write = new RegExp(`(?<![\\w$.])${ escaped }(\\.[\\w$]+|\\[[^\\]]*\\])+\\s*=(?!=)`)
  const change = new RegExp(`(?<![\\w$.])${ escaped }\\.(push|pop|shift|unshift|splice|set|add|delete|clear)\\(`)

  return write.test(code) || change.test(code)
}

const checkNames = ({ file, maskedLines, lines, scan }) => {
  const isTest = file.endsWith('.test.js')

  const rowsFor = (text, index) => {
    const match = text.match(/^(?:export )?const ([\w$]+) = (.*)$/)

    if (!match) return []

    const [, name, value] = match
    const valueText = lines[index].slice(lines[index].indexOf(' = ') + 3)
    const isData = DATA_VALUE.test(valueText) && !/^(\(|async\b)/.test(value)
    const isFixed = isData && !isTest && !isMutated(scan.masked, name)
    const wantsConstant = isFixed && !CONSTANT_NAME.test(name) && !NEXT_EXPORT_NAMES.has(name)
    const rows = []

    if (wantsConstant) rows.push({ line: index + 1, rule: 'constant-case' })
    if (/_/.test(name) && !CONSTANT_NAME.test(name)) {
      rows.push({ line: index + 1, rule: 'camel-case' })
    }

    return rows
  }

  return maskedLines.flatMap(rowsFor)
}

const longestStringOn = (scan, source, lineStart, lineEnd) => {
  const onLine = (string) => string.start >= lineStart && string.end <= lineEnd + 1
  const lengths = scan.strings.filter(onLine).map((string) => string.end - string.start)

  return lengths.length ? Math.max(...lengths) : 0
}

const isTableRow = (lines, index) => {
  const text = lines[index]
  const indent = text.match(/^\s*/)[0]
  const rowStart = text.trim()[0]
  const isRowShape = (other) => {
    return other !== undefined
      && other.match(/^\s*/)[0] === indent
      && other.trim()[0] === rowStart
  }

  const isRow = '{[\''.includes(rowStart) || /^\s*[\w$]+: /.test(text)
  const fits = [...text].length <= MAX_LINE + TABLE_ROW_SLACK

  return isRow && fits && (isRowShape(lines[index - 1]) || isRowShape(lines[index + 1]))
}

const checkLongLines = ({ source, lines, scan, maskedLines }) => {
  const starts = lineStarts(source)

  const isLong = (text, index) => {
    const length = [...text].length

    if (length <= MAX_LINE) return false

    const isComment = maskedLines[index].trim() === ''
    const hasLongWord = text.split(/\s+/).some((word) => word.length > 60)

    if (isComment) return !hasLongWord

    const longest = longestStringOn(scan, source, starts[index], starts[index] + text.length)
    const isMostlyString = length - longest <= UNBREAKABLE_REST

    return !isMostlyString && !isTableRow(lines, index)
  }

  return lines
    .map((text, index) => ({ line: index + 1, long: isLong(text, index) }))
    .filter(({ long }) => long)
    .map(({ line }) => ({ line, rule: 'long-line' }))
}

const lineStarts = (source) => {
  const starts = [0]

  for (let at = 0; at < source.length; at += 1) {
    if (source[at] === '\n') starts.push(at + 1)
  }

  return starts
}

// Layout checks: blank lines around comments, after multi-line statements, after guard clauses
// and before the final return. They follow the brackets line by line.

const opensBlock = (code, index) => {
  const before = code.slice(0, index).trimEnd()
  const word = lastWordBefore(code, index)

  if (before.endsWith('=>')) return 'function'
  if (before.endsWith(')')) return /\bfunction\b/.test(lineOf(code, index)) ? 'function' : 'block'
  if (BLOCK_AFTER_WORDS.has(word) && before.endsWith(word)) return 'block'

  return 'value'
}

const lineOf = (code, index) => {
  const start = code.lastIndexOf('\n', index - 1) + 1
  const end = code.indexOf('\n', index)

  return code.slice(start, end === -1 ? code.length : end)
}

const bracketsByLine = (masked) => {
  const stack = [{ kind: 'block', line: 0 }]
  const states = []
  let line = 1

  states[1] = { before: stack.slice() }

  for (let at = 0; at < masked.length; at += 1) {
    const char = masked[at]

    if (char === '\n') {
      states[line].after = stack.slice()
      line += 1
      states[line] = { before: stack.slice() }
    } else if (char === '{') {
      stack.push({ kind: opensBlock(masked, at), line })
    } else if (char === '(' || char === '[') {
      stack.push({ kind: 'value', line })
    } else if ('})]'.includes(char) && stack.length > 1) {
      stack.pop()
    }
  }

  states[line].after = stack.slice()

  return states
}

const isCommentLine = (text) => /^(\/\/|\/\*|\*|\{\/\*)/.test(text.trim())

const opensSomething = (text) => {
  const trimmed = text.trim()
  const opensTag = trimmed.endsWith('>') && !trimmed.endsWith('/>') && !trimmed.startsWith('</')

  return /[{([]$/.test(trimmed) || /^(case .*|default):$/.test(trimmed) || opensTag
}

const checkCommentSpacing = ({ lines, maskedLines }) => {
  const findings = []

  lines.forEach((text, index) => {
    const startsComment = isCommentLine(text) && !/^\s*\*/.test(text)
    const before = lines[index - 1]

    if (!startsComment || before === undefined) return

    const ok = isBlank(before) || isCommentLine(before) || opensSomething(maskedLines[index - 1])

    if (!ok) findings.push({ line: index + 1, rule: 'blank-before-comment' })
  })

  return findings
}

const nextCodeIndex = (maskedLines, index) => {
  for (let at = index + 1; at < maskedLines.length; at += 1) {
    if (!isBlank(maskedLines[at])) return at
  }

  return maskedLines.length
}

const statementEnds = (maskedLines, index) => {
  const text = maskedLines[index].trim()
  const next = (maskedLines[nextCodeIndex(maskedLines, index)] ?? '').trim()

  return !CONTINUES_AT_END.test(text) && !CONTINUES_AT_START.test(next)
}

// A finished statement that spans lines needs a blank line (or the end of its block) after it.
const needsBlankAfter = (start, line, following) => {
  const startText = start.text.trim()
  const spansLines = line > start.line
  const isControl = CONTROL_WORDS.test(startText) || startText.startsWith('}')
  const isImportGroup = /^import\b/.test(startText) && /^import\b/.test(following ?? '')
  const nextIsFine = following === undefined
    || isImportGroup
    || isBlank(following)
    || /^\s*([})\]]|<\/|case\b|default\b|\/\/|\/\*|\{\/\*)/.test(following)

  return spansLines && !isControl && !nextIsFine
}

// Statements are tracked per block, so the ones inside a function body are checked too.
const checkStatementSpacing = ({ lines, maskedLines }) => {
  const states = bracketsByLine(maskedLines.join('\n'))
  const findings = []
  const open = new Map()
  const topOf = (stack) => stack[stack.length - 1]

  maskedLines.forEach((text, index) => {
    const line = index + 1
    const { before, after } = states[line]
    const block = topOf(before)

    if (isBlank(text)) return

    if (block.kind !== 'value' && !open.has(block)) open.set(block, { line, text })

    const stillOpen = new Set(after)

    open.forEach((_, key) => {
      if (!stillOpen.has(key)) open.delete(key)
    })

    const start = open.get(topOf(after))

    if (!start || !statementEnds(maskedLines, index)) return

    open.delete(topOf(after))

    if (needsBlankAfter(start, line, lines[index + 1])) {
      findings.push({ line, rule: 'blank-after-multiline' })
    }
  })

  return findings
}

const isGuard = (text) => /^if \(.*\) (return|throw|continue|break)\b/.test(text.trim())

// What sits around one line of a function body, for the step checks below.
const neighboursOf = (lines, maskedLines, index) => {
  const previous = (maskedLines[index - 1] ?? '').trim()

  return {
    text: maskedLines[index].trim(),
    previous,
    following: (maskedLines[index + 1] ?? '').trim(),
    previousIsStep: previous !== ''
      && !opensSomething(previous)
      && !isCommentLine(lines[index - 1] ?? '')
      && !CONTINUES_AT_END.test(previous)
  }
}

const STEP_RULES = [
  {
    rule: 'blank-before-return',
    isBreak: ({ text, following, previousIsStep }) => {
      const isFinalReturn = /^return\b/.test(text) && following.startsWith('}')

      return isFinalReturn && previousIsStep
    }
  },
  {
    rule: 'blank-after-guard',
    isBreak: ({ text, following }) => {
      const followedByStep = following !== '' && !/^(if\b|[})\]])/.test(following)

      return isGuard(text) && !CONTINUES_AT_END.test(text) && followedByStep
    }
  }
]

const checkStepSpacing = ({ lines, maskedLines }) => {
  const states = bracketsByLine(maskedLines.join('\n'))

  const findingsAt = (text, index) => {
    const { before } = states[index + 1]
    const inFunction = before[before.length - 1].kind === 'function'

    if (!inFunction || isBlank(text)) return []

    const around = neighboursOf(lines, maskedLines, index)

    return STEP_RULES
      .filter(({ isBreak }) => isBreak(around))
      .map(({ rule }) => ({ line: index + 1, rule }))
  }

  return maskedLines.flatMap(findingsAt)
}

const checkTernaries = ({ maskedLines }) => {
  const isDangling = (text) => {
    const trimmed = text.trim()
    const isLabel = /^(case\b|default\b)/.test(trimmed) || /^[\w$'"]+:$/.test(trimmed)

    return / \?$/.test(trimmed) || (/ :$/.test(trimmed) && !isLabel)
  }

  return maskedLines
    .map((text, index) => ({ line: index + 1, dangling: isDangling(text) }))
    .filter(({ dangling }) => dangling)
    .map(({ line }) => ({ line, rule: 'ternary-format' }))
}

// The same `a?.b?.c` chain written more than once close together should be unpacked once.
const CHAIN_WINDOW = 30

const startsTopLevel = (text) => /^(export )?(const|let) /.test(text)

const checkOptionalChains = ({ maskedLines }) => {
  const seen = new Map()
  const findings = []

  maskedLines.forEach((text, index) => {
    if (startsTopLevel(text)) seen.clear()

    const chains = text.match(/[\w$]+(\?\.[\w$]+){2,}/g) ?? []

    chains.forEach((chain) => {
      const earlier = seen.get(chain)
      const isRepeat = earlier !== undefined && index - earlier.index <= CHAIN_WINDOW

      if (isRepeat && !earlier.reported) {
        findings.push({ line: earlier.index + 1, rule: 'repeated-optional-chain' })
        earlier.reported = true
      }

      if (!isRepeat) seen.set(chain, { index, reported: false })
    })
  })

  return findings
}

// Inline arrows with && or || inside filter, find, some or every read better as a named predicate.
const PREDICATE_CALL = /\.(filter|find|findIndex|findLast|some|every)\(\(?[\w$, {}[\]]*\)?\s*=>/

// Where the call that holds this text closes, so nested calls stay inside the predicate.
const closingParenAt = (text) => {
  let depth = 0

  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === '(') depth += 1
    if (text[at] === ')' && depth === 0) return at
    if (text[at] === ')') depth -= 1
  }

  return text.length
}

const hasInlinePredicate = (text) => {
  const match = text.match(PREDICATE_CALL)

  if (!match) return false

  const rest = text.slice(match.index + match[0].length)
  const end = closingParenAt(rest)

  return /&&|\|\|/.test(rest.slice(0, end))
}

const checkPredicates = ({ maskedLines }) => {
  return maskedLines
    .map((text, index) => ({ line: index + 1, inline: hasInlinePredicate(text) }))
    .filter(({ inline }) => inline)
    .map(({ line }) => ({ line, rule: 'unnamed-predicate' }))
}

// Theme colours come from CSS variables. The pet's own colours (app/components/pet) and image
// renderers are allowed literal colours.
const COLOUR_FOLDERS = /^app\/(components\/(?!pet\/)|.*page\.js$)/
const HEX_COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const STYLE_KEYS = ['fill', 'stroke', 'color', 'background', 'backgroundColor', 'borderColor']
const STYLE_KEY = new RegExp(`(${ STYLE_KEYS.join('|') })\\s*[=:]\\s*\\{?\\s*$`, 'i')

const checkColours = ({ file, source, scan }) => {
  if (!COLOUR_FOLDERS.test(file) || file.endsWith('.test.js')) return []

  const isColour = (string) => {
    const value = source.slice(string.start + 1, string.end - 1)
    const lineStart = source.lastIndexOf('\n', string.start) + 1
    const before = source.slice(lineStart, string.start)

    return HEX_COLOUR.test(value) && STYLE_KEY.test(before)
  }

  return scan.strings
    .filter(isColour)
    .map((string) => ({ line: lineAt(source, string.start), rule: 'hard-coded-colour' }))
}

const CHECKS = [
  checkQuotes,
  checkTemplateSpacing,
  checkSemicolons,
  checkTrailingCommas,
  checkEmDashes,
  checkKeywords,
  checkImports,
  checkLet,
  checkNames,
  checkLongLines,
  checkCommentSpacing,
  checkStatementSpacing,
  checkStepSpacing,
  checkTernaries,
  checkOptionalChains,
  checkPredicates,
  checkColours
]

const checkFile = (path) => {
  const file = relative(ROOT, path)
  const extension = extname(path)

  if (TYPESCRIPT_EXTENSIONS.has(extension)) return [{ file, line: 1, rule: 'typescript' }]

  const source = readFileSync(path, 'utf8')
  const scan = scanFile(source)
  const context = {
    file,
    source,
    scan,
    lines: source.split('\n'),
    maskedLines: scan.masked.split('\n')
  }

  const byLine = (a, b) => a.line - b.line || a.rule.localeCompare(b.rule)

  return CHECKS
    .flatMap((check) => check(context))
    .sort(byLine)
    .map((finding) => ({ file, ...finding }))
}

const filesIn = (path) => {
  const stats = statSync(path, { throwIfNoEntry: false })

  if (!stats) return []
  if (stats.isFile()) return [path]

  return readdirSync(path)
    .filter((name) => !SKIP_FOLDERS.has(name))
    .flatMap((name) => filesIn(join(path, name)))
}

const isCheckable = (path) => {
  const extension = extname(path)

  return CODE_EXTENSIONS.has(extension) || TYPESCRIPT_EXTENSIONS.has(extension)
}

const main = () => {
  const args = process.argv.slice(2)
  const targets = args.length ? args : DEFAULT_TARGETS
  const files = targets.flatMap((target) => filesIn(join(ROOT, target))).filter(isCheckable)
  const findings = files.flatMap(checkFile)

  findings.forEach(({ file, line, rule }) => console.log(`${ file }:${ line } ${ rule }`))
  console.error(`${ findings.length } findings in ${ files.length } files`)
  process.exitCode = findings.length ? 1 : 0
}

main()
