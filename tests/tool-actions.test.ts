import { describe, expect, it } from 'vitest'
import { runToolAction } from '../utils/tool-actions'

describe('browser tool actions', () => {
  it('formats and minifies JSON while preserving values', () => {
    const input = '{"message":"hello","nested":[1,true]}'
    expect(runToolAction('json-formatter', input).text).toContain('"nested": [')
    expect(runToolAction('json-formatter', input, { operation: 'minify' }).text).toBe(input)
  })

  it('reports malformed JSON', () => {
    expect(() => runToolAction('json-formatter', '{"broken":')).toThrow()
  })

  it('round-trips Unicode Base64 text, including empty input', () => {
    const input = 'Hello, world! こんにちは 🌱'
    const encoded = runToolAction('base64-encoder-decoder', input).text
    expect(runToolAction('base64-encoder-decoder', encoded, { operation: 'decode' }).text).toBe(input)
    expect(runToolAction('base64-encoder-decoder', '', { operation: 'decode' }).text).toBe('')
  })

  it('distinguishes URL component encoding from full URL encoding', () => {
    const input = 'hello world&next=one'
    const component = runToolAction('url-encoder-decoder', input, { operation: 'encode', urlMode: 'component' }).text
    expect(component).toBe('hello%20world%26next%3Done')
    expect(runToolAction('url-encoder-decoder', component, { operation: 'decode', urlMode: 'component' }).text).toBe(input)
  })

  it('formats and minifies SQL without modifying quoted text', () => {
    const input = "select name from users where note = 'keep   spaces'"
    expect(runToolAction('sql-formatter', input).text).toContain('SELECT')
    expect(runToolAction('sql-formatter', input, { operation: 'minify' }).text).toContain("'keep   spaces'")
  })

  it('converts negative Unix timestamps', () => {
    const output = runToolAction('unix-timestamp-converter', '-1', { timestampUnit: 'seconds' }).text
    expect(output).toContain('Unix seconds: -1')
    expect(output).toContain('1969')
  })

  it('generates unique-looking UUID v4 values in bulk', () => {
    const values = runToolAction('uuid-generator', '', { uuidCount: 4 }).text.split('\n')
    expect(values).toHaveLength(4)
    expect(new Set(values).size).toBe(4)
    for (const value of values) expect(value).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
  })

  it('creates passwords that satisfy the selected character groups', () => {
    const passwords = runToolAction('password-generator', '', {
      passwordLength: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true
    }).text.split('\n').slice(0, 5)
    expect(passwords).toHaveLength(5)
    for (const password of passwords) {
      expect(password).toHaveLength(24)
      expect(password).toMatch(/[A-HJ-NP-Z]/)
      expect(password).toMatch(/[a-km-np-z]/)
      expect(password).toMatch(/[2-9]/)
      expect(password).toMatch(/[!@#$%^&*()\-_=\+\[\]{}:,.?]/)
    }
  })

  it('decodes JWT claims without asserting signature verification', () => {
    const toBase64Url = (value: string) => btoa(value).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
    const token = `${toBase64Url('{"alg":"none","typ":"JWT"}')}.${toBase64Url('{"sub":"123","exp":4102444800}')}.`
    const decoded = runToolAction('jwt-decoder', token)
    expect(decoded.text).toContain('"sub": "123"')
    expect(decoded.text).toContain('exp:')
    expect(decoded.notice).toContain('does not verify')
  })
})
