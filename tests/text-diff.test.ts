import { describe, expect, it } from 'vitest'
import { createTextDiffRows } from '../utils/text-diff'

describe('text diff rows', () => {
  it('highlights changed characters in paired lines with line numbers', () => {
    const rows = createTextDiffRows('Keep the original text', 'Keep the revised text', 'characters')

    expect(rows).toHaveLength(1)
    expect(rows[0].leftLineNumber).toBe(1)
    expect(rows[0].rightLineNumber).toBe(1)
    expect(rows[0].leftSegments.map(segment => segment.value).join('')).toBe('Keep the original text')
    expect(rows[0].rightSegments.map(segment => segment.value).join('')).toBe('Keep the revised text')
    expect(rows[0].leftSegments.some(segment => segment.removed)).toBe(true)
    expect(rows[0].rightSegments.some(segment => segment.added)).toBe(true)
  })

  it('numbers context and inserted lines independently', () => {
    const rows = createTextDiffRows('first\nold\nlast', 'first\nnew\ninserted\nlast', 'characters')

    expect(rows.map(row => [row.leftLineNumber, row.rightLineNumber])).toEqual([
      [1, 1],
      [2, 2],
      [null, 3],
      [3, 4]
    ])
    expect(rows[1].leftSegments.some(segment => segment.removed)).toBe(true)
    expect(rows[1].rightSegments.some(segment => segment.added)).toBe(true)
  })

  it('highlights whole changed lines in line comparison mode', () => {
    const [row] = createTextDiffRows('before', 'after', 'lines')

    expect(row.leftSegments).toEqual([{ value: 'before', added: false, removed: true }])
    expect(row.rightSegments).toEqual([{ value: 'after', added: true, removed: false }])
  })
})
