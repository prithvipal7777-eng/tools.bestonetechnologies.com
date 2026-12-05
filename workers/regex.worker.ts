/// <reference lib="webworker" />
import { runRegex, type RegexRunRequest } from '../utils/regex-tools'

const worker = self as DedicatedWorkerGlobalScope

worker.addEventListener('message', (event: MessageEvent<RegexRunRequest & { requestId: number }>) => {
  const { requestId, ...request } = event.data
  try {
    worker.postMessage({ requestId, result: runRegex(request) })
  } catch (caught) {
    worker.postMessage({ requestId, result: { error: caught instanceof Error ? caught.message : 'The expression could not be evaluated.', matches: [], truncated: false, tests: [] } })
  }
})
