export interface RegexMatch {
  index: number
  end: number
  value: string
  groups: { name: string; value: string | undefined }[]
}

export interface RegexUnitTest {
  id: number
  text: string
  expect: 'match' | 'no-match'
}

export interface RegexUnitResult {
  id: number
  passed: boolean
  matched: boolean
}

export interface RegexRunRequest {
  pattern: string
  flags: string
  text: string
  replacement?: string | null
  tests?: RegexUnitTest[]
  maxMatches?: number
}

export interface RegexRunResult {
  error?: string
  matches: RegexMatch[]
  truncated: boolean
  replaced?: string
  tests: RegexUnitResult[]
}

export const SUPPORTED_FLAGS = ['g', 'i', 'm', 's', 'u', 'y'] as const

export const FLAG_LABELS: Record<(typeof SUPPORTED_FLAGS)[number], string> = {
  g: 'global — find all matches',
  i: 'case-insensitive',
  m: 'multiline — ^ and $ match at line breaks',
  s: 'dotAll — . also matches line breaks',
  u: 'unicode — full Unicode and \\p{…} escapes',
  y: 'sticky — match only at lastIndex'
}

export const normalizeFlags = (flags: string) => {
  const unique = [...new Set(flags.split(''))]
  const invalid = unique.filter(flag => !'dgimsuyv'.includes(flag))
  if (invalid.length) throw new Error(`Unknown flag "${invalid[0]}". Supported flags: g, i, m, s, u, y.`)
  return unique.join('')
}

export const buildRegex = (pattern: string, flags: string) => {
  try {
    return new RegExp(pattern, normalizeFlags(flags))
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : 'Invalid regular expression.'
    throw new Error(message.replace(/^Invalid regular expression: /, ''))
  }
}

/** Names of capture groups in source order (null for unnamed groups). */
export const captureGroupNames = (pattern: string) => {
  const names: (string | null)[] = []
  let inClass = false
  for (let index = 0; index < pattern.length; index++) {
    const char = pattern[index]
    if (char === '\\') {
      index++
    } else if (inClass) {
      if (char === ']') inClass = false
    } else if (char === '[') {
      inClass = true
    } else if (char === '(') {
      const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(index))
      if (named) names.push(named[1])
      else if (pattern[index + 1] !== '?') names.push(null)
    }
  }
  return names
}

export function runRegex({ pattern, flags, text, replacement = null, tests = [], maxMatches = 1000 }: RegexRunRequest): RegexRunResult {
  if (!pattern) return { matches: [], truncated: false, tests: [] }
  let regex: RegExp
  try {
    regex = buildRegex(pattern, flags)
  } catch (caught) {
    return { error: caught instanceof Error ? caught.message : 'Invalid regular expression.', matches: [], truncated: false, tests: [] }
  }

  const names = captureGroupNames(pattern)
  const toMatch = (match: RegExpExecArray): RegexMatch => ({
    index: match.index,
    end: match.index + match[0].length,
    value: match[0],
    groups: match.slice(1).map((value, position) => ({
      name: names[position] ? `${position + 1}: ${names[position]}` : String(position + 1),
      value
    }))
  })

  const matches: RegexMatch[] = []
  let truncated = false
  if (regex.global || regex.sticky) {
    regex.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      if (matches.length >= maxMatches) {
        truncated = true
        break
      }
      matches.push(toMatch(match))
      if (!regex.global) break
      if (match[0] === '') regex.lastIndex += regex.unicode && (text.codePointAt(regex.lastIndex) ?? 0) > 0xffff ? 2 : 1
    }
  } else {
    const match = regex.exec(text)
    if (match) matches.push(toMatch(match))
  }

  const replaced = replacement === null ? undefined : text.replace(new RegExp(regex.source, regex.flags), replacement)

  const testResults = tests.map(test => {
    const tester = new RegExp(regex.source, regex.flags.replace(/[gy]/g, ''))
    const matched = tester.test(test.text)
    return { id: test.id, matched, passed: matched === (test.expect === 'match') }
  })

  return { matches, truncated, replaced, tests: testResults }
}

export interface HighlightSegment {
  text: string
  match: number | null
}

export const buildHighlightSegments = (text: string, matches: RegexMatch[]): HighlightSegment[] => {
  const segments: HighlightSegment[] = []
  let cursor = 0
  matches.forEach((match, position) => {
    if (match.end <= match.index || match.index < cursor) return
    if (match.index > cursor) segments.push({ text: text.slice(cursor, match.index), match: null })
    segments.push({ text: text.slice(match.index, match.end), match: position })
    cursor = match.end
  })
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: null })
  return segments
}

/* ---------- Explanation ---------- */

export interface RegexToken {
  token: string
  description: string
  depth: number
  kind: 'group' | 'class' | 'quantifier' | 'anchor' | 'escape' | 'literal' | 'alternation' | 'any'
}

const ESCAPES: Record<string, string> = {
  d: 'a digit (0–9)',
  D: 'any character that is not a digit',
  w: 'a word character (letter, digit, or underscore)',
  W: 'any character that is not a word character',
  s: 'a whitespace character (space, tab, line break…)',
  S: 'any character that is not whitespace',
  b: 'a word boundary',
  B: 'a position that is not a word boundary',
  n: 'a line feed (\\n)',
  r: 'a carriage return (\\r)',
  t: 'a tab character',
  v: 'a vertical tab',
  f: 'a form feed',
  '0': 'a NUL character'
}

const describeQuantifier = (token: string) => {
  const lazy = token.endsWith('?') && token.length > 1
  const core = lazy ? token.slice(0, -1) : token
  let text: string
  if (core === '*') text = 'zero or more times'
  else if (core === '+') text = 'one or more times'
  else if (core === '?') text = 'optionally (zero or one time)'
  else {
    const [, min, comma, max] = /^\{(\d+)(,?)(\d*)\}$/.exec(core) ?? []
    if (!comma) text = `exactly ${min} time${min === '1' ? '' : 's'}`
    else if (!max) text = `${min} or more times`
    else text = `between ${min} and ${max} times`
  }
  return `Repeat the previous item ${text}${lazy ? ', as few times as possible (lazy)' : core === '?' ? '' : ', as many times as possible (greedy)'}.`
}

const describeEscape = (sequence: string) => {
  const letter = sequence[1]
  if (ESCAPES[letter]) return `Matches ${ESCAPES[letter]}.`
  if (/^\\[1-9]\d*$/.test(sequence)) return `Back-reference: matches the same text as capture group ${sequence.slice(1)}.`
  if (sequence.startsWith('\\k<')) return `Back-reference: matches the same text as the group named "${sequence.slice(3, -1)}".`
  if (sequence.startsWith('\\x')) return `Matches the character with hex code ${sequence.slice(2)} (${JSON.stringify(String.fromCharCode(parseInt(sequence.slice(2), 16)))}).`
  if (sequence.startsWith('\\u')) return `Matches the Unicode character U+${sequence.replace(/[\\u{}]/g, '').toUpperCase()}.`
  if (/^\\[pP]\{/.test(sequence)) return `Matches ${letter === 'P' ? 'any character NOT in' : 'a character in'} the Unicode property "${sequence.slice(3, -1)}".`
  if (sequence.startsWith('\\c')) return `Matches the control character Ctrl+${sequence[2]}.`
  return `Matches the literal character "${letter}".`
}

const readEscape = (pattern: string, index: number) => {
  const rest = pattern.slice(index)
  const match =
    /^\\x[0-9a-fA-F]{2}/.exec(rest) ??
    /^\\u\{[0-9a-fA-F]+\}/.exec(rest) ??
    /^\\u[0-9a-fA-F]{4}/.exec(rest) ??
    /^\\[pP]\{[^}]*\}/.exec(rest) ??
    /^\\k<[^>]*>/.exec(rest) ??
    /^\\c[A-Za-z]/.exec(rest) ??
    /^\\[1-9]\d*/.exec(rest) ??
    /^\\[\s\S]?/.exec(rest)
  return match![0]
}

const describeClass = (token: string) => {
  const negated = token.startsWith('[^')
  const body = token.slice(negated ? 2 : 1, -1)
  const parts: string[] = []
  for (let index = 0; index < body.length;) {
    if (body[index] === '\\') {
      const escape = readEscape(body, index)
      parts.push(ESCAPES[escape[1]] ? ESCAPES[escape[1]].replace(/^an? /, '') : `"${escape.length === 2 ? escape[1] : escape}"`)
      index += escape.length
    } else if (body[index + 1] === '-' && body[index + 2] !== undefined && body[index + 2] !== ']') {
      parts.push(`${body[index]}–${body[index + 2]}`)
      index += 3
    } else {
      parts.push(`"${body[index]}"`)
      index++
    }
  }
  if (!parts.length) return negated ? 'Matches any character (empty negated set).' : 'Matches nothing (empty set).'
  return `Matches ${negated ? 'any character except' : 'one character from'}: ${parts.join(', ')}.`
}

export function explainRegex(pattern: string): RegexToken[] {
  const tokens: RegexToken[] = []
  let depth = 0
  let groupNumber = 0
  let index = 0
  while (index < pattern.length) {
    const char = pattern[index]
    const rest = pattern.slice(index)

    if (char === '\\') {
      const sequence = readEscape(pattern, index)
      const isAnchor = sequence === '\\b' || sequence === '\\B'
      tokens.push({ token: sequence, description: describeEscape(sequence), depth, kind: isAnchor ? 'anchor' : 'escape' })
      index += sequence.length
      continue
    }
    if (char === '[') {
      let end = index + 1
      if (pattern[end] === '^') end++
      if (pattern[end] === ']') end++
      while (end < pattern.length && pattern[end] !== ']') end += pattern[end] === '\\' ? 2 : 1
      const token = pattern.slice(index, end + 1)
      tokens.push({ token, description: describeClass(token), depth, kind: 'class' })
      index = end + 1
      continue
    }
    if (char === '(') {
      let token = '('
      let description: string
      const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(rest)
      if (named) {
        token = named[0]
        groupNumber++
        description = `Start of capture group ${groupNumber}, named "${named[1]}".`
      } else if (rest.startsWith('(?:')) {
        token = '(?:'
        description = 'Start of a non-capturing group (groups items without saving the match).'
      } else if (rest.startsWith('(?=')) {
        token = '(?='
        description = 'Positive lookahead: the following must match next, without consuming text.'
      } else if (rest.startsWith('(?!')) {
        token = '(?!'
        description = 'Negative lookahead: the following must NOT match next.'
      } else if (rest.startsWith('(?<=')) {
        token = '(?<='
        description = 'Positive lookbehind: the following must match immediately before this position.'
      } else if (rest.startsWith('(?<!')) {
        token = '(?<!'
        description = 'Negative lookbehind: the following must NOT match immediately before this position.'
      } else {
        groupNumber++
        description = `Start of capture group ${groupNumber}.`
      }
      tokens.push({ token, description, depth, kind: 'group' })
      depth++
      index += token.length
      continue
    }
    if (char === ')') {
      depth = Math.max(0, depth - 1)
      tokens.push({ token: ')', description: 'End of group.', depth, kind: 'group' })
      index++
      continue
    }
    const quantifier = /^(?:[*+?]|\{\d+(?:,\d*)?\})\??/.exec(rest)
    if (quantifier) {
      tokens.push({ token: quantifier[0], description: describeQuantifier(quantifier[0]), depth, kind: 'quantifier' })
      index += quantifier[0].length
      continue
    }
    if (char === '^') {
      tokens.push({ token: '^', description: 'Anchor: start of the string (or start of a line with the m flag).', depth, kind: 'anchor' })
      index++
      continue
    }
    if (char === '$') {
      tokens.push({ token: '$', description: 'Anchor: end of the string (or end of a line with the m flag).', depth, kind: 'anchor' })
      index++
      continue
    }
    if (char === '|') {
      tokens.push({ token: '|', description: 'Alternation: OR — match either the expression before or after.', depth, kind: 'alternation' })
      index++
      continue
    }
    if (char === '.') {
      tokens.push({ token: '.', description: 'Matches any single character except line breaks (unless the s flag is set).', depth, kind: 'any' })
      index++
      continue
    }

    // Merge consecutive literal characters, but leave the last one alone if a quantifier follows it.
    let end = index
    while (end < pattern.length && !'\\[]()|.^$*+?{'.includes(pattern[end])) end++
    if (end === index) end = index + 1
    if (end - index > 1 && /^(?:[*+?]|\{\d+(?:,\d*)?\})/.test(pattern.slice(end))) end--
    const literal = pattern.slice(index, end)
    tokens.push({
      token: literal,
      description: literal.length === 1 ? `Matches the character "${literal}" literally.` : `Matches the text "${literal}" literally.`,
      depth,
      kind: 'literal'
    })
    index = end
  }
  return tokens
}

export const QUICK_REFERENCE: { section: string; items: [string, string][] }[] = [
  { section: 'Character classes', items: [['.', 'Any character except newline'], ['\\d', 'Digit'], ['\\w', 'Word character'], ['\\s', 'Whitespace'], ['\\D \\W \\S', 'Negated versions'], ['[abc]', 'Any of a, b, or c'], ['[^abc]', 'Not a, b, or c'], ['[a-z]', 'Character range']] },
  { section: 'Anchors', items: [['^', 'Start of string / line'], ['$', 'End of string / line'], ['\\b', 'Word boundary'], ['\\B', 'Not a word boundary']] },
  { section: 'Quantifiers', items: [['*', '0 or more'], ['+', '1 or more'], ['?', '0 or 1'], ['{3}', 'Exactly 3'], ['{3,}', '3 or more'], ['{3,6}', 'Between 3 and 6'], ['*? +?', 'Lazy (fewest) versions']] },
  { section: 'Groups & lookaround', items: [['(abc)', 'Capture group'], ['(?<name>abc)', 'Named capture group'], ['(?:abc)', 'Non-capturing group'], ['\\1', 'Back-reference to group 1'], ['a|b', 'a or b'], ['(?=abc)', 'Positive lookahead'], ['(?!abc)', 'Negative lookahead'], ['(?<=abc)', 'Positive lookbehind'], ['(?<!abc)', 'Negative lookbehind']] },
  { section: 'Replacement', items: [['$1', 'Insert group 1'], ['$<name>', 'Insert named group'], ['$&', 'Insert whole match'], ['$$', 'Literal $']] }
]
