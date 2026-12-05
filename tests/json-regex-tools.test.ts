import { describe, expect, it } from 'vitest'
import { jsonToCsv, jsonToXml, jsonToYaml, sortJsonKeys, validateJson } from '../utils/json-tools'
import { buildHighlightSegments, captureGroupNames, explainRegex, runRegex } from '../utils/regex-tools'

describe('JSON validator', () => {
  it('accepts valid JSON and reports stats', () => {
    const result = validateJson('{"a":[1,2,{"b":null}],"c":"x"}')
    expect(result.valid).toBe(true)
    expect(result.stats).toMatchObject({ rootType: 'object', objects: 2, arrays: 1, depth: 4 })
  })

  it.each([
    ['{"a":1,}', 1, 8, /Trailing comma/],
    ['{\n  "a": 1\n  "b": 2\n}', 3, 3, /Expected ',' or '}'/],
    ["{'a':1}", 1, 2, /double quotes/],
    ['[1, 2', 1, 6, /Expected ',' or ']'/],
    ['{"a": 01}', 1, 7, /leading zeros/],
    ['"abc', 1, 1, /Unterminated string/],
    ['{"a":1} x', 1, 9, /after the end/],
    ['', 1, 1, /empty/]
  ])('locates errors in %j', (source, line, column, message) => {
    const result = validateJson(source)
    expect(result.valid).toBe(false)
    expect(result.error).toMatchObject({ line, column })
    expect(result.error!.message).toMatch(message)
  })

  it('agrees with JSON.parse on tricky valid input', () => {
    for (const source of ['0', '-0.5e+10', '"\\u00e9\\n"', '[]', '{}', ' true ', 'null', '[[[]]]']) {
      const result = validateJson(source)
      expect(result.valid).toBe(true)
      expect(result.value).toEqual(JSON.parse(source))
    }
  })

  it('warns about duplicate keys', () => {
    expect(validateJson('{"a":1,"a":2}').warnings[0]).toMatch(/Duplicate key "a"/)
  })
})

describe('JSON converters', () => {
  it('flattens objects into CSV with escaping', () => {
    const csv = jsonToCsv([{ name: 'A, B', address: { city: 'X' } }, { name: 'say "hi"', tags: [1, 2] }])
    expect(csv.split('\r\n')).toEqual([
      'name,address.city,tags',
      '"A, B",X,',
      '"say ""hi""",,"[1,2]"'
    ])
  })

  it('builds XML with escaped values and safe tag names', () => {
    const xml = jsonToXml({ items: [{ id: 1 }, { id: 2 }], '1bad key': '<&>' })
    expect(xml).toContain('<items>\n    <id>1</id>\n  </items>')
    expect(xml).toContain('<_1bad_key>&lt;&amp;&gt;</_1bad_key>')
  })

  it('builds YAML with quoting for ambiguous scalars', () => {
    const yaml = jsonToYaml({ a: 'true', b: true, list: [{ x: 1, y: '' }, 2], empty: {}, n: '123' })
    expect(yaml).toBe('a: "true"\nb: true\nlist:\n  - x: 1\n    "y": ""\n  - 2\nempty: {}\n"n": "123"')
  })

  it('sorts keys recursively', () => {
    expect(JSON.stringify(sortJsonKeys({ b: 1, a: { d: 1, c: 2 } }))).toBe('{"a":{"c":2,"d":1},"b":1}')
  })
})

describe('Regex tester', () => {
  it('finds all matches with numbered and named groups', () => {
    const result = runRegex({ pattern: '(?<user>\\w+)@(\\w+)\\.com', flags: 'g', text: 'a@b.com, c@d.com' })
    expect(result.matches).toHaveLength(2)
    expect(result.matches[1]).toMatchObject({ index: 9, value: 'c@d.com' })
    expect(result.matches[0].groups).toEqual([{ name: '1: user', value: 'a' }, { name: '2', value: 'b' }])
  })

  it('handles zero-length matches without looping forever', () => {
    expect(runRegex({ pattern: '\\b', flags: 'g', text: 'ab cd' }).matches).toHaveLength(4)
  })

  it('returns only the first match without the g flag', () => {
    expect(runRegex({ pattern: 'a', flags: '', text: 'aaa' }).matches).toHaveLength(1)
  })

  it('reports invalid patterns and flags', () => {
    expect(runRegex({ pattern: '(', flags: 'g', text: '' }).error).toBeTruthy()
    expect(runRegex({ pattern: 'a', flags: 'q', text: '' }).error).toMatch(/Unknown flag/)
  })

  it('applies replacements and unit tests', () => {
    const result = runRegex({
      pattern: '(\\d+)', flags: 'g', text: 'a1 b22', replacement: '<$1>',
      tests: [{ id: 1, text: 'x9', expect: 'match' }, { id: 2, text: 'none', expect: 'match' }]
    })
    expect(result.replaced).toBe('a<1> b<22>')
    expect(result.tests).toEqual([{ id: 1, matched: true, passed: true }, { id: 2, matched: false, passed: false }])
  })

  it('builds highlight segments', () => {
    const { matches } = runRegex({ pattern: 'b+', flags: 'g', text: 'abbcb' })
    expect(buildHighlightSegments('abbcb', matches)).toEqual([
      { text: 'a', match: null }, { text: 'bb', match: 0 }, { text: 'c', match: null }, { text: 'b', match: 1 }
    ])
  })

  it('finds capture group names while skipping escapes and classes', () => {
    expect(captureGroupNames('\\((?<a>x)[(](?:y)(z)(?=w)')).toEqual(['a', null])
  })

  it('explains tokens', () => {
    const tokens = explainRegex('^(?<word>\\w+)\\s*[a-c]{2,3}?$')
    expect(tokens.map(token => token.token)).toEqual(['^', '(?<word>', '\\w', '+', ')', '\\s', '*', '[a-c]', '{2,3}?', '$'])
    expect(tokens[8].description).toMatch(/between 2 and 3 times.*lazy/)
    expect(explainRegex('abc+').map(token => token.token)).toEqual(['ab', 'c', '+'])
  })
})
