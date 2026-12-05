export interface JsonErrorLocation {
  message: string
  position: number
  line: number
  column: number
}

export interface JsonStats {
  rootType: string
  depth: number
  keys: number
  arrays: number
  objects: number
  values: number
  bytes: number
}

export interface JsonValidationResult {
  valid: boolean
  value?: unknown
  error?: JsonErrorLocation
  warnings: string[]
  stats?: JsonStats
}

const describeChar = (char: string | undefined) => {
  if (char === undefined) return 'end of input'
  if (char === '\n') return 'a line break'
  if (char === '\t') return 'a tab'
  if (/\s/.test(char)) return 'whitespace'
  return `'${char}'`
}

const locate = (source: string, position: number) => {
  let line = 1
  let column = 1
  for (let index = 0; index < position && index < source.length; index++) {
    if (source[index] === '\n') {
      line++
      column = 1
    } else {
      column++
    }
  }
  return { line, column }
}

class JsonSyntaxError extends Error {
  constructor(message: string, public position: number) {
    super(message)
  }
}

/**
 * Strict RFC 8259 checker. It only reports where the input is invalid and
 * collects warnings (duplicate keys); values come from JSON.parse afterwards
 * so semantics match the platform exactly.
 */
const checkJson = (source: string, warnings: string[]) => {
  let index = 0
  const fail = (message: string, at = index): never => { throw new JsonSyntaxError(message, at) }
  const skipWhitespace = () => {
    while (index < source.length && ' \t\n\r'.includes(source[index])) index++
  }
  const expectLiteral = (literal: string) => {
    if (source.startsWith(literal, index)) {
      index += literal.length
      return
    }
    fail(`Unexpected ${describeChar(source[index])}. Expected a JSON value.`)
  }
  const parseString = (): string => {
    const start = index
    index++
    let value = ''
    while (index < source.length) {
      const char = source[index]
      if (char === '"') {
        index++
        return value
      }
      if (char === '\\') {
        const escape = source[index + 1]
        if (escape === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(source.slice(index + 2, index + 6))) fail('Invalid \\u escape. Use exactly four hex digits, e.g. \\u00e9.')
          value += String.fromCharCode(parseInt(source.slice(index + 2, index + 6), 16))
          index += 6
          continue
        }
        if (escape === undefined || !'"\\/bfnrt'.includes(escape)) fail(`Invalid escape sequence \\${escape ?? ''} in string.`)
        value += escape
        index += 2
        continue
      }
      if (char.charCodeAt(0) < 0x20) fail(char === '\n' ? 'Unterminated string: strings cannot contain raw line breaks (use \\n).' : 'Control characters must be escaped inside strings.')
      value += char
      index++
    }
    return fail('Unterminated string. Add the closing double quote.', start)
  }
  const parseNumber = () => {
    const match = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(source.slice(index))
    if (!match) fail(`Invalid number near ${describeChar(source[index])}.`)
    const next = source[index + match![0].length]
    if (next !== undefined && /[0-9.eE+\-xXa-zA-Z]/.test(next)) {
      if (/^-?0\d/.test(source.slice(index))) fail('Numbers cannot have leading zeros.', index)
      fail(`Invalid number near ${describeChar(next)}.`, index + match![0].length)
    }
    index += match![0].length
  }
  const parseValue = (depth: number, path: string): void => {
    if (depth > 1000) fail('JSON is nested too deeply (over 1,000 levels).')
    skipWhitespace()
    const char = source[index]
    if (char === '{') {
      index++
      const seen = new Set<string>()
      skipWhitespace()
      if (source[index] === '}') {
        index++
        return
      }
      while (true) {
        skipWhitespace()
        if (source[index] === '}') fail('Trailing comma before \'}\' is not allowed in JSON.', index)
        if (source[index] !== '"') {
          fail(source[index] === "'" ? 'Property names must use double quotes, not single quotes.' : `Expected a double-quoted property name but found ${describeChar(source[index])}.`)
        }
        const key = parseString()
        if (seen.has(key) && warnings.length < 50) warnings.push(`Duplicate key "${key}" in ${path || 'root object'} — only the last value is kept.`)
        seen.add(key)
        skipWhitespace()
        if (source[index] !== ':') fail(`Expected ':' after property name "${key}" but found ${describeChar(source[index])}.`)
        index++
        parseValue(depth + 1, `${path}.${key}`)
        skipWhitespace()
        if (source[index] === ',') {
          index++
          continue
        }
        if (source[index] === '}') {
          index++
          return
        }
        fail(`Expected ',' or '}' after property value but found ${describeChar(source[index])}.`)
      }
    }
    if (char === '[') {
      index++
      skipWhitespace()
      if (source[index] === ']') {
        index++
        return
      }
      let item = 0
      while (true) {
        skipWhitespace()
        if (source[index] === ']') fail('Trailing comma before \']\' is not allowed in JSON.', index)
        parseValue(depth + 1, `${path}[${item++}]`)
        skipWhitespace()
        if (source[index] === ',') {
          index++
          continue
        }
        if (source[index] === ']') {
          index++
          return
        }
        fail(`Expected ',' or ']' after array item but found ${describeChar(source[index])}.`)
      }
    }
    if (char === '"') {
      parseString()
      return
    }
    if (char === "'") fail('Strings must use double quotes, not single quotes.')
    if (char === '-' || (char >= '0' && char <= '9')) {
      parseNumber()
      return
    }
    if (char === 't') return expectLiteral('true')
    if (char === 'f') return expectLiteral('false')
    if (char === 'n') return expectLiteral('null')
    if (char === '/' ) fail('Comments are not allowed in JSON.')
    if (char === undefined) fail('Unexpected end of input. Expected a JSON value.')
    fail(`Unexpected ${describeChar(char)}. Expected a JSON value (object, array, string, number, true, false, or null).`)
  }

  if (source.charCodeAt(0) === 0xfeff) index = 1
  skipWhitespace()
  if (index >= source.length) fail('Input is empty. Paste some JSON to validate.')
  parseValue(0, '')
  skipWhitespace()
  if (index < source.length) fail(`Unexpected ${describeChar(source[index])} after the end of the JSON value.`)
}

const typeOf = (value: unknown) => value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value

export const getJsonStats = (value: unknown, source: string): JsonStats => {
  const stats: JsonStats = { rootType: typeOf(value), depth: 0, keys: 0, arrays: 0, objects: 0, values: 0, bytes: new TextEncoder().encode(source).length }
  const stack: [unknown, number][] = [[value, 1]]
  while (stack.length) {
    const [current, depth] = stack.pop()!
    stats.depth = Math.max(stats.depth, depth)
    if (Array.isArray(current)) {
      stats.arrays++
      for (const item of current) stack.push([item, depth + 1])
    } else if (current && typeof current === 'object') {
      stats.objects++
      const entries = Object.values(current)
      stats.keys += entries.length
      for (const item of entries) stack.push([item, depth + 1])
    } else {
      stats.values++
    }
  }
  return stats
}

export function validateJson(source: string): JsonValidationResult {
  const warnings: string[] = []
  try {
    checkJson(source, warnings)
  } catch (caught) {
    if (caught instanceof JsonSyntaxError) {
      return { valid: false, warnings, error: { message: caught.message, position: caught.position, ...locate(source, caught.position) } }
    }
    throw caught
  }
  const value = JSON.parse(source.charCodeAt(0) === 0xfeff ? source.slice(1) : source)
  return { valid: true, value, warnings, stats: getJsonStats(value, source) }
}

/* ---------- Converters ---------- */

const flatten = (value: unknown, prefix: string, row: Record<string, unknown>) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value)
    if (!entries.length && prefix) row[prefix] = '{}'
    for (const [key, item] of entries) flatten(item, prefix ? `${prefix}.${key}` : key, row)
  } else if (Array.isArray(value)) {
    row[prefix || 'value'] = JSON.stringify(value)
  } else {
    row[prefix || 'value'] = value
  }
}

const csvCell = (value: unknown) => {
  if (value === null || value === undefined) return ''
  const text = String(value)
  return /[",\r\n]/.test(text) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function jsonToCsv(value: unknown): string {
  const records = Array.isArray(value) ? value : [value]
  if (!records.length) throw new Error('The JSON array is empty, so there are no rows to convert.')
  const rows = records.map(record => {
    const row: Record<string, unknown> = {}
    flatten(record, '', row)
    return row
  })
  const headers: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        headers.push(key)
      }
    }
  }
  return [headers.map(csvCell).join(','), ...rows.map(row => headers.map(header => csvCell(row[header])).join(','))].join('\r\n')
}

const xmlEscape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const xmlName = (key: string) => {
  let name = key.replace(/[^A-Za-z0-9_.-]/g, '_')
  if (!/^[A-Za-z_]/.test(name)) name = `_${name}`
  if (/^xml/i.test(name)) name = `_${name}`
  return name
}

export function jsonToXml(value: unknown, indentation = '  ', rootName = 'root'): string {
  const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>']
  const write = (name: string, item: unknown, depth: number) => {
    const pad = indentation.repeat(depth)
    const tag = xmlName(name)
    if (Array.isArray(item)) {
      if (!item.length) lines.push(`${pad}<${tag}/>`)
      for (const child of item) write(name, child, depth)
      return
    }
    if (item && typeof item === 'object') {
      const entries = Object.entries(item)
      if (!entries.length) {
        lines.push(`${pad}<${tag}/>`)
        return
      }
      lines.push(`${pad}<${tag}>`)
      for (const [key, child] of entries) write(key, child, depth + 1)
      lines.push(`${pad}</${tag}>`)
      return
    }
    if (item === null) {
      lines.push(`${pad}<${tag}/>`)
      return
    }
    lines.push(`${pad}<${tag}>${xmlEscape(String(item))}</${tag}>`)
  }
  if (Array.isArray(value)) {
    lines.push(`<${rootName}>`)
    for (const item of value) write('item', item, 1)
    lines.push(`</${rootName}>`)
  } else if (value && typeof value === 'object') {
    write(rootName, value, 0)
  } else {
    write(rootName, value, 0)
  }
  return lines.join('\n')
}

const yamlString = (text: string) => {
  const needsQuotes =
    text === '' ||
    /^[\s\-?:,[\]{}#&*!|>'"%@`~]/.test(text) ||
    /[:#]\s|:$|\s$|[\n\r\t]/.test(text) ||
    /^(true|false|yes|no|on|off|null|~|y|n)$/i.test(text) ||
    /^[-+]?(\d[\d_]*(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(text) ||
    /^0x[0-9a-f]+$/i.test(text) ||
    /^\.(inf|nan)$/i.test(text)
  return needsQuotes ? JSON.stringify(text) : text
}

const yamlScalar = (value: unknown) => {
  if (value === null) return 'null'
  if (typeof value === 'string') return yamlString(value)
  return String(value)
}

export function jsonToYaml(value: unknown, indentSize = 2): string {
  const space = ' '.repeat(indentSize)
  const isEmptyContainer = (item: unknown) => (Array.isArray(item) && !item.length) || (item !== null && typeof item === 'object' && !Array.isArray(item) && !Object.keys(item).length)
  const emptyLiteral = (item: unknown) => Array.isArray(item) ? '[]' : '{}'
  const isContainer = (item: unknown) => item !== null && typeof item === 'object' && !isEmptyContainer(item)

  const render = (item: unknown, depth: number): string[] => {
    const pad = space.repeat(depth)
    if (Array.isArray(item)) {
      return item.flatMap(child => {
        if (!isContainer(child)) return [`${pad}- ${isEmptyContainer(child) ? emptyLiteral(child) : yamlScalar(child)}`]
        const nested = render(child, depth + 1)
        nested[0] = `${pad}- ${nested[0].slice(pad.length + space.length)}`
        return nested
      })
    }
    return Object.entries(item as Record<string, unknown>).flatMap(([key, child]) => {
      const label = `${pad}${yamlString(key)}:`
      if (isEmptyContainer(child)) return [`${label} ${emptyLiteral(child)}`]
      if (!isContainer(child)) return [`${label} ${yamlScalar(child)}`]
      return [label, ...render(child, depth + 1)]
    })
  }

  if (isEmptyContainer(value)) return emptyLiteral(value)
  if (!isContainer(value)) return yamlScalar(value)
  return render(value, 0).join('\n')
}

export const sortJsonKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortJsonKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort((a, b) => a.localeCompare(b)).map(key => [key, sortJsonKeys((value as Record<string, unknown>)[key])]))
  }
  return value
}
