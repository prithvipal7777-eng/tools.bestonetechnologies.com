import { format as formatSql } from 'sql-formatter'

export interface ToolOptions {
  operation?: string
  indentation?: string
  dialect?: 'mysql' | 'postgresql'
  urlMode?: 'url' | 'component'
  timeMode?: 'timestamp' | 'date'
  timestampUnit?: 'seconds' | 'milliseconds'
  uuidCount?: number
  passwordLength?: number
  uppercase?: boolean
  lowercase?: boolean
  numbers?: boolean
  symbols?: boolean
  excludeAmbiguous?: boolean
}

export interface ToolResult {
  text: string
  notice?: string
}

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, Math.min(index + 0x8000, bytes.length)))
  }
  return btoa(binary)
}

const base64ToBytes = (value: string) => {
  const normalized = value.replace(/\s+/g, '')
  if (normalized.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error('Enter valid Base64 text.')
  }
  const binary = atob(normalized)
  return Uint8Array.from(binary, character => character.charCodeAt(0))
}

const decodeBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
  return new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(padded))
}

const formatXml = (source: string, indentation: string, minify: boolean) => {
  const document = new DOMParser().parseFromString(source, 'application/xml')
  if (document.getElementsByTagName('parsererror').length) {
    throw new Error('Invalid XML. Check the tag names, attributes, and closing tags.')
  }
  const serialize = (node: Node, depth: number): string => {
    const pad = minify ? '' : indentation.repeat(depth)
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? ''
    if (node.nodeType === Node.CDATA_SECTION_NODE) return `<![CDATA[${node.nodeValue ?? ''}]]>`
    if (node.nodeType === Node.COMMENT_NODE) return `${pad}<!--${node.nodeValue ?? ''}-->`
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) return `${pad}<?${node.nodeName} ${node.nodeValue ?? ''}?>`
    if (node.nodeType === Node.DOCUMENT_TYPE_NODE) return `<!DOCTYPE ${node.nodeName}>`
    if (node.nodeType !== Node.ELEMENT_NODE) return ''

    const element = node as Element
    const serialized = new XMLSerializer().serializeToString(element)
    const openEnd = (() => {
      let quote = ''
      for (let index = 0; index < serialized.length; index++) {
        const character = serialized[index]
        if (quote) {
          if (character === quote) quote = ''
        } else if (character === '"' || character === "'") {
          quote = character
        } else if (character === '>') {
          return index
        }
      }
      return serialized.length - 1
    })()
    const opening = serialized.slice(0, openEnd + 1)
    const children = [...element.childNodes]
    if (opening.endsWith('/>')) return `${pad}${opening}`
    if (!children.length) return `${pad}${opening}</${element.nodeName}>`

    const elementOnly = children.every(child =>
      child.nodeType === Node.ELEMENT_NODE ||
      child.nodeType === Node.COMMENT_NODE ||
      child.nodeType === Node.PROCESSING_INSTRUCTION_NODE ||
      (child.nodeType === Node.TEXT_NODE && !(child.nodeValue ?? '').trim())
    )
    const closing = `</${element.nodeName}>`
    if (!elementOnly) {
      const body = children.map(child => serialize(child, depth + 1)).join('')
      return `${pad}${opening}${body}${closing}`
    }

    const content = children
      .filter(child => child.nodeType !== Node.TEXT_NODE || (child.nodeValue ?? '').trim())
      .map(child => serialize(child, depth + 1))
    if (minify) return `${pad}${opening}${content.join('')}${closing}`
    if (!content.length) return `${pad}${opening}${closing}`
    return `${pad}${opening}\n${content.join('\n')}\n${pad}${closing}`
  }

  const roots = [...document.childNodes]
    .filter(node => node.nodeType !== Node.TEXT_NODE || (node.nodeValue ?? '').trim())
    .map(node => serialize(node, 0))
  return minify ? roots.join('') : roots.join('\n')
}

const minifySql = (source: string) => {
  let result = ''
  let quote = ''
  let pendingSpace = false
  for (let index = 0; index < source.length; index++) {
    const char = source[index]
    const next = source[index + 1] ?? ''
    if (quote) {
      result += char
      if (char === quote && next === quote && (quote === "'" || quote === '"')) result += source[++index]
      else if (char === quote && source[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      if (pendingSpace && /[\w$]/.test(result.slice(-1)) && /[\w$]/.test(char)) result += ' '
      pendingSpace = false
      quote = char
      result += char
      continue
    }
    if ((char === '-' && next === '-') || (char === '/' && next === '*') || char === '#') {
      if (pendingSpace && result && !/\s$/.test(result)) result += ' '
      pendingSpace = false
      const lineComment = char !== '/' || next !== '*'
      if (lineComment) {
        const end = source.indexOf('\n', index)
        const comment = end === -1 ? source.slice(index) : source.slice(index, end)
        result += comment
        index = end === -1 ? source.length : end
      } else {
        const end = source.indexOf('*/', index + 2)
        const comment = end === -1 ? source.slice(index) : source.slice(index, end + 2)
        result += comment
        index = end === -1 ? source.length : end + 1
      }
      pendingSpace = true
      continue
    }
    if (/\s/.test(char)) {
      pendingSpace = true
      continue
    }
    if (pendingSpace && /[\w$]/.test(result.slice(-1)) && /[\w$]/.test(char)) result += ' '
    pendingSpace = false
    result += char
  }
  return result.trim()
}

const secureIndex = (limit: number) => {
  if (!Number.isInteger(limit) || limit < 1 || limit > 256) throw new Error('Invalid secure random range.')
  const max = Math.floor(256 / limit) * limit
  const buffer = new Uint8Array(1)
  do {
    crypto.getRandomValues(buffer)
  } while (buffer[0] >= max)
  return buffer[0] % limit
}

const createUuid = () => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

const makePassword = (options: ToolOptions) => {
  const groups = [
    options.uppercase && 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    options.lowercase && 'abcdefghijklmnopqrstuvwxyz',
    options.numbers && '0123456789',
    options.symbols && '!@#$%^&*()-_=+[]{}:,.?'
  ].filter((value): value is string => Boolean(value))
  if (!groups.length) throw new Error('Select at least one character set.')
  const characters = options.excludeAmbiguous ? groups.map(group => group.replace(/[Il1O0|]/g, '')) : groups
  if (characters.some(group => !group.length)) throw new Error('That character set has no characters after ambiguous characters are excluded.')
  const length = options.passwordLength ?? 20
  if (!Number.isInteger(length) || length < 8 || length > 128) {
    throw new Error('Password length must be a whole number between 8 and 128.')
  }
  if (length < characters.length) throw new Error('Password length must be at least the number of selected character sets.')
  const result = characters.map(group => group[secureIndex(group.length)])
  const allCharacters = characters.join('')
  while (result.length < length) result.push(allCharacters[secureIndex(allCharacters.length)])
  for (let index = result.length - 1; index > 0; index--) {
    const other = secureIndex(index + 1)
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result.join('')
}

const formatTimestamp = (date: Date) => {
  if (!Number.isFinite(date.getTime())) throw new Error('Enter a valid date or timestamp.')
  return [
    `UTC:         ${date.toUTCString()}`,
    `Local:       ${date.toLocaleString()}`,
    `ISO 8601:    ${date.toISOString()}`,
    `Unix seconds: ${Math.floor(date.getTime() / 1000)}`,
    `Milliseconds: ${date.getTime()}`
  ].join('\n')
}

export function runToolAction(slug: string, input: string, options: ToolOptions = {}): ToolResult {
  switch (slug) {
    case 'json-formatter': {
      const parsed = JSON.parse(input)
      return { text: options.operation === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, options.indentation ?? '  ') }
    }
    case 'jwt-decoder': {
      const parts = input.trim().split('.')
      if (parts.length !== 3 || !parts[0] || !parts[1]) throw new Error('A JWT must contain a header, payload, and signature separated by dots.')
      const header = JSON.parse(decodeBase64Url(parts[0]))
      const payload = JSON.parse(decodeBase64Url(parts[1]))
      if (!header || typeof header !== 'object' || Array.isArray(header) || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('A JWT header and payload must be JSON objects.')
      }
      const claims: string[] = []
      for (const claim of ['exp', 'iat', 'nbf'] as const) {
        const value = payload[claim]
        if (typeof value === 'number' && Number.isFinite(value)) {
          const date = new Date(value * 1000)
          claims.push(`${claim}: ${date.toISOString()}${claim === 'exp' ? (date.getTime() < Date.now() ? ' (expired)' : ' (not expired)') : ''}`)
        }
      }
      return {
        text: `Header:\n${JSON.stringify(header, null, 2)}\n\nPayload:\n${JSON.stringify(payload, null, 2)}${claims.length ? `\n\nStandard time claims:\n${claims.join('\n')}` : ''}`,
        notice: 'Decoding does not verify the JWT signature or establish that this token is authentic.'
      }
    }
    case 'base64-encoder-decoder': {
      if (options.operation === 'decode') {
        return { text: new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(input)) }
      }
      return { text: bytesToBase64(new TextEncoder().encode(input)) }
    }
    case 'url-encoder-decoder': {
      if (options.operation === 'decode') return { text: options.urlMode === 'component' ? decodeURIComponent(input) : decodeURI(input) }
      return { text: options.urlMode === 'component' ? encodeURIComponent(input) : encodeURI(input) }
    }
    case 'sql-formatter': {
      if (options.operation === 'minify') return { text: minifySql(input) }
      return { text: formatSql(input, { language: options.dialect ?? 'mysql', tabWidth: 2, useTabs: false, keywordCase: 'upper' }) }
    }
    case 'xml-formatter':
      return { text: formatXml(input, options.indentation ?? '  ', options.operation === 'minify') }
    case 'unix-timestamp-converter': {
      let date: Date
      if (options.timeMode === 'date') {
        date = new Date(input)
      } else {
        const timestamp = Number(input.trim())
        if (!input.trim() || !Number.isFinite(timestamp)) throw new Error('Enter a valid Unix timestamp.')
        const milliseconds = options.timestampUnit === 'milliseconds' || (options.timestampUnit !== 'seconds' && Math.abs(timestamp) >= 1e11)
        date = new Date(milliseconds ? timestamp : timestamp * 1000)
      }
      return { text: formatTimestamp(date) }
    }
    case 'uuid-generator': {
      if (!globalThis.crypto?.getRandomValues) throw new Error('Secure random number generation is not available in this browser context.')
      const count = options.uuidCount ?? 1
      if (!Number.isInteger(count) || count < 1 || count > 1000) {
        throw new Error('Generate between 1 and 1,000 UUIDs.')
      }
      return { text: Array.from({ length: count }, createUuid).join('\n') }
    }
    case 'password-generator': {
      if (!globalThis.crypto?.getRandomValues) throw new Error('Secure random number generation is not available in this browser context.')
      const passwords = Array.from({ length: 5 }, () => makePassword(options))
      const length = options.passwordLength ?? 20
      const sets = [options.uppercase, options.lowercase, options.numbers, options.symbols].filter(Boolean).length
      const entropy = Math.round(length * Math.log2(Math.max(1, sets * 20)))
      const estimate = entropy < 50 ? 'Moderate' : entropy < 80 ? 'Strong' : 'Very strong'
      return { text: passwords.join('\n'), notice: `Estimated strength: ${estimate} (about ${entropy} bits). Generated passwords stay in this browser.` }
    }
    default:
      throw new Error('This tool is not available.')
  }
}
