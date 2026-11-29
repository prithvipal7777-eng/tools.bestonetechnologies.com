/// <reference lib="webworker" />
import { createTextDiffRows } from '../utils/text-diff'

interface DiffRequest {
  left: string
  right: string
  mode: 'lines' | 'characters'
}

const worker = self as DedicatedWorkerGlobalScope

worker.addEventListener('message', (event: MessageEvent<DiffRequest>) => {
  const { left, right, mode } = event.data
  worker.postMessage(createTextDiffRows(left, right, mode))
})
