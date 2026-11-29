import { diffChars, diffLines } from 'diff'

export interface TextDiffSegment {
  value: string
  added: boolean
  removed: boolean
}

export interface TextDiffRow {
  leftLineNumber: number | null
  rightLineNumber: number | null
  leftSegments: TextDiffSegment[]
  rightSegments: TextDiffSegment[]
  changed: boolean
}

const splitLines = (value: string) => {
  if (!value) return []
  const lines = value.split('\n')
  if (value.endsWith('\n')) lines.pop()
  return lines.map(line => line.endsWith('\r') ? line.slice(0, -1) : line)
}

export const createTextDiffRows = (left: string, right: string, mode: 'lines' | 'characters'): TextDiffRow[] => {
  const rows: TextDiffRow[] = []
  let leftLineNumber = 1
  let rightLineNumber = 1
  let removedLines: string[] = []
  let addedLines: string[] = []

  const flushChanges = () => {
    const rowCount = Math.max(removedLines.length, addedLines.length)
    for (let index = 0; index < rowCount; index += 1) {
      const oldLine = removedLines[index]
      const newLine = addedLines[index]
      const leftSegments = oldLine === undefined
        ? []
        : mode === 'characters'
          ? diffChars(oldLine, newLine ?? '').filter(segment => !segment.added).map(segment => ({
              value: segment.value,
              added: false,
              removed: Boolean(segment.removed)
            }))
          : [{ value: oldLine, added: false, removed: true }]
      const rightSegments = newLine === undefined
        ? []
        : mode === 'characters'
          ? diffChars(oldLine ?? '', newLine).filter(segment => !segment.removed).map(segment => ({
              value: segment.value,
              added: Boolean(segment.added),
              removed: false
            }))
          : [{ value: newLine, added: true, removed: false }]

      rows.push({
        leftLineNumber: oldLine === undefined ? null : leftLineNumber++,
        rightLineNumber: newLine === undefined ? null : rightLineNumber++,
        leftSegments,
        rightSegments,
        changed: true
      })
    }
    removedLines = []
    addedLines = []
  }

  for (const change of diffLines(left, right)) {
    const lines = splitLines(change.value)
    if (change.removed) {
      removedLines.push(...lines)
    } else if (change.added) {
      addedLines.push(...lines)
    } else {
      flushChanges()
      for (const line of lines) {
        const segments = [{ value: line, added: false, removed: false }]
        rows.push({
          leftLineNumber: leftLineNumber++,
          rightLineNumber: rightLineNumber++,
          leftSegments: segments,
          rightSegments: segments,
          changed: false
        })
      }
    }
  }

  flushChanges()
  return rows
}
