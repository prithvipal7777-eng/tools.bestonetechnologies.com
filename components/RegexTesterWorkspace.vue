<script setup lang="ts">
import {
  buildHighlightSegments, explainRegex, FLAG_LABELS, QUICK_REFERENCE, SUPPORTED_FLAGS,
  type RegexRunResult, type RegexUnitTest
} from '~/utils/regex-tools'

const emit = defineEmits<{ evaluated: [] }>()

const TIMEOUT_MS = 2000
const MAX_TEXT = 500_000

const pattern = ref('')
const flags = ref('g')
const text = ref('')
const replaceEnabled = ref(false)
const replacement = ref('')
const tests = ref<RegexUnitTest[]>([])
let nextTestId = 1

const result = ref<RegexRunResult | null>(null)
const running = ref(false)
const timeoutError = ref('')
const status = ref('')
const activeMatch = ref<number | null>(null)

const explanation = computed(() => pattern.value ? explainRegex(pattern.value) : [])
const segments = computed(() => result.value && !result.value.error ? buildHighlightSegments(text.value, result.value.matches) : [])
const errorMessage = computed(() => timeoutError.value || result.value?.error || '')
const testSummary = computed(() => {
  const results = result.value?.tests ?? []
  return { passed: results.filter(item => item.passed).length, total: tests.value.length }
})
const testResult = (id: number) => result.value?.tests.find(item => item.id === id)

const toggleFlag = (flag: string) => {
  flags.value = flags.value.includes(flag) ? flags.value.replace(flag, '') : SUPPORTED_FLAGS.filter(item => item === flag || flags.value.includes(item)).join('')
}

/* ---------- Worker with timeout (guards against catastrophic backtracking) ---------- */
let worker: Worker | null = null
let requestId = 0
let busy = false
let timer: ReturnType<typeof setTimeout> | undefined
let debounce: ReturnType<typeof setTimeout> | undefined
let reported = false

const stopWorker = () => {
  worker?.terminate()
  worker = null
  busy = false
}

const getWorker = () => {
  if (!worker) {
    worker = new Worker(new URL('../workers/regex.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ requestId: number; result: RegexRunResult }>) => {
      if (event.data.requestId !== requestId) return
      clearTimeout(timer)
      busy = false
      running.value = false
      result.value = event.data.result
      if (!event.data.result.error && event.data.result.matches.length && !reported) {
        reported = true
        emit('evaluated')
      }
    }
    worker.onerror = () => {
      clearTimeout(timer)
      stopWorker()
      running.value = false
      timeoutError.value = 'The expression could not be evaluated in this browser.'
    }
  }
  return worker
}

const evaluate = () => {
  timeoutError.value = ''
  if (!pattern.value) {
    result.value = null
    return
  }
  if (text.value.length > MAX_TEXT) {
    timeoutError.value = 'The test string must be smaller than 500 KB.'
    return
  }
  if (busy) stopWorker() // a slow previous run should not block the newer one
  const id = ++requestId
  busy = true
  running.value = true
  getWorker().postMessage({
    requestId: id,
    pattern: pattern.value,
    flags: flags.value,
    text: text.value,
    replacement: replaceEnabled.value ? replacement.value : null,
    tests: tests.value.map(test => ({ id: test.id, text: test.text, expect: test.expect }))
  })
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (id !== requestId || !busy) return
    stopWorker()
    running.value = false
    result.value = null
    timeoutError.value = `Evaluation stopped after ${TIMEOUT_MS / 1000} seconds. The pattern may cause catastrophic backtracking — try making nested quantifiers more specific.`
  }, TIMEOUT_MS)
}

watch([pattern, flags, text, replaceEnabled, replacement, tests], () => {
  clearTimeout(debounce)
  debounce = setTimeout(evaluate, 180)
}, { deep: true })

onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(debounce)
  stopWorker()
})

/* ---------- Actions ---------- */
const addTest = (expectValue: RegexUnitTest['expect'] = 'match', value = '') => {
  tests.value.push({ id: nextTestId++, text: value, expect: expectValue })
}
const removeTest = (id: number) => {
  tests.value = tests.value.filter(test => test.id !== id)
}

const loadExample = () => {
  pattern.value = '(?<user>[\\w.+-]+)@(?<domain>[\\w-]+\\.[\\w.-]+)'
  flags.value = 'gi'
  text.value = 'Contact sales@bestone.dev or support@example.co.uk for help.\nInvalid: user@localhost, @missing.com\nTeam: jane.doe+tools@mail.example.org'
  replacement.value = '$<user> [at] $<domain>'
  tests.value = []
  addTest('match', 'hello@world.com')
  addTest('no-match', 'not-an-email')
  addTest('no-match', 'user@localhost')
  status.value = 'Example loaded.'
}

const clearAll = () => {
  pattern.value = ''
  text.value = ''
  replacement.value = ''
  tests.value = []
  result.value = null
  timeoutError.value = ''
  status.value = ''
}

const insertToken = (token: string) => {
  pattern.value += token.split(' ')[0]
}

const copy = async (value: string, label: string) => {
  try {
    await navigator.clipboard.writeText(value)
    status.value = `${label} copied to clipboard.`
  } catch {
    status.value = 'Clipboard access was denied by your browser.'
  }
}

const formatGroup = (value: string | undefined) => value === undefined ? 'undefined (group did not participate)' : value === '' ? '(empty string)' : value
</script>

<template>
  <section class="tool-workspace tool-workspace-full regex-workspace" aria-label="Regex Tester workspace">
    <div class="row g-3">
      <div class="col-12 col-xl-8 d-flex flex-column gap-3">
        <!-- Pattern -->
        <div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <label for="regex-pattern" class="editor-label">Regular expression</label>
            <div class="d-flex gap-3">
              <button class="subtle-btn" type="button" @click="loadExample">Load example</button>
              <button class="subtle-btn" type="button" :disabled="!pattern" @click="copy(`/${pattern}/${flags}`, 'Regex')">Copy regex</button>
            </div>
          </div>
          <div class="regex-pattern-bar" :class="{ 'is-invalid': errorMessage }">
            <span class="regex-delimiter" aria-hidden="true">/</span>
            <input
              id="regex-pattern"
              v-model="pattern"
              class="regex-pattern-input"
              type="text"
              placeholder="insert your regular expression here"
              spellcheck="false"
              autocomplete="off"
              :aria-invalid="Boolean(errorMessage)"
              aria-describedby="regex-status"
            >
            <span class="regex-delimiter" aria-hidden="true">/</span>
            <input v-model="flags" class="regex-flags-input" type="text" aria-label="Flags" spellcheck="false" maxlength="8">
          </div>
          <div class="d-flex flex-wrap gap-2 mt-2" role="group" aria-label="Regex flags">
            <button
              v-for="flag in SUPPORTED_FLAGS"
              :key="flag"
              type="button"
              class="regex-flag"
              :class="{ active: flags.includes(flag) }"
              :title="FLAG_LABELS[flag]"
              :aria-pressed="flags.includes(flag)"
              @click="toggleFlag(flag)"
            >
              <code>{{ flag }}</code> {{ FLAG_LABELS[flag].split(' — ')[0] }}
            </button>
          </div>
          <div id="regex-status" class="mt-2 small" aria-live="polite">
            <span v-if="errorMessage" class="text-danger">{{ errorMessage }}</span>
            <span v-else-if="running" class="text-secondary">Evaluating…</span>
            <span v-else-if="result && pattern" class="regex-match-count">
              {{ result.matches.length.toLocaleString() }}{{ result.truncated ? '+' : '' }} match{{ result.matches.length === 1 ? '' : 'es' }}
              <template v-if="result.truncated"> (showing the first 1,000)</template>
            </span>
          </div>
        </div>

        <!-- Test string -->
        <div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <label for="regex-text" class="editor-label">Test string</label>
            <small class="text-secondary">{{ text.length.toLocaleString() }} characters</small>
          </div>
          <textarea id="regex-text" v-model="text" class="form-control editor-area w-100 p-3 regex-text" placeholder="Paste or type the text to test against…" spellcheck="false" :maxlength="MAX_TEXT" />
        </div>

        <div>
          <div class="editor-label mb-2">Match highlights</div>
          <div class="output-panel regex-highlight" aria-label="Test string with matches highlighted">
            <template v-if="segments.length && result?.matches.length">
              <template v-for="(segment, index) in segments" :key="index">
                <mark
                  v-if="segment.match !== null"
                  class="regex-mark"
                  :class="[segment.match % 2 ? 'regex-mark-alt' : '', { 'regex-mark-active': activeMatch === segment.match }]"
                  :title="`Match ${segment.match + 1}`"
                  @mouseenter="activeMatch = segment.match"
                  @mouseleave="activeMatch = null"
                >{{ segment.text }}</mark>
                <span v-else>{{ segment.text }}</span>
              </template>
            </template>
            <span v-else class="text-secondary">{{ pattern && text ? 'No matches.' : 'Matches will be highlighted here as you type.' }}</span>
          </div>
        </div>

        <!-- Substitution -->
        <div>
          <label class="small fw-semibold d-inline-flex align-items-center gap-2">
            <input v-model="replaceEnabled" class="form-check-input m-0" type="checkbox"> Substitution (replace)
          </label>
          <template v-if="replaceEnabled">
            <input v-model="replacement" class="form-control font-monospace mt-2" type="text" placeholder="Replacement, e.g. $1 or $<name>" spellcheck="false" aria-label="Replacement">
            <div class="d-flex justify-content-between align-items-center mt-3 mb-2">
              <span class="editor-label">Result</span>
              <button v-if="result?.replaced !== undefined" class="subtle-btn" type="button" @click="copy(result!.replaced!, 'Result')">Copy result</button>
            </div>
            <pre class="output-panel regex-replace-output mb-0">{{ result?.replaced ?? 'The replaced text will appear here.' }}</pre>
          </template>
        </div>

        <!-- Unit tests -->
        <div class="regex-tests">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="editor-label">Unit tests</span>
            <span v-if="tests.length && pattern && !errorMessage" class="regex-test-summary" :class="testSummary.passed === testSummary.total ? 'text-success' : 'text-danger'">
              {{ testSummary.passed }} / {{ testSummary.total }} passed
            </span>
          </div>
          <p v-if="!tests.length" class="small text-secondary mb-2">Add strings that should (or should not) match to check your pattern against edge cases.</p>
          <div v-for="test in tests" :key="test.id" class="regex-test-row" :class="{ passed: testResult(test.id)?.passed, failed: testResult(test.id) && !testResult(test.id)!.passed }">
            <select v-model="test.expect" class="form-select form-select-sm" aria-label="Expected result">
              <option value="match">should match</option>
              <option value="no-match">should not match</option>
            </select>
            <input v-model="test.text" class="form-control form-control-sm font-monospace" type="text" placeholder="Test input" aria-label="Test input" spellcheck="false">
            <span class="regex-test-badge" aria-live="polite">{{ !pattern || errorMessage || !testResult(test.id) ? '—' : testResult(test.id)!.passed ? '✓ Pass' : '✗ Fail' }}</span>
            <button class="btn btn-sm btn-light border" type="button" :aria-label="`Remove test`" @click="removeTest(test.id)">×</button>
          </div>
          <div class="d-flex flex-wrap gap-2 mt-2">
            <button class="btn btn-sm btn-outline-brand" type="button" @click="addTest()">Add test</button>
            <button class="btn btn-sm btn-light border" type="button" @click="clearAll">Clear all</button>
          </div>
        </div>
        <div v-if="status" class="notice" role="status">{{ status }}</div>
      </div>

      <!-- Sidebar -->
      <div class="col-12 col-xl-4 d-flex flex-column gap-3">
        <div class="regex-side-panel">
          <div class="editor-label mb-2">Match information</div>
          <div v-if="!result || !result.matches.length" class="small text-secondary">No match information yet.</div>
          <ol v-else class="regex-match-list list-unstyled mb-0">
            <li
              v-for="(match, index) in result.matches.slice(0, 200)"
              :key="index"
              :class="{ active: activeMatch === index }"
              @mouseenter="activeMatch = index"
              @mouseleave="activeMatch = null"
            >
              <div class="d-flex justify-content-between">
                <strong>Match {{ index + 1 }}</strong>
                <span class="text-secondary">{{ match.index }}–{{ match.end }}</span>
              </div>
              <code class="regex-match-value">{{ match.value === '' ? '(empty string)' : match.value }}</code>
              <div v-for="group in match.groups" :key="group.name" class="regex-group-row">
                <span>Group {{ group.name }}</span>
                <code>{{ formatGroup(group.value) }}</code>
              </div>
            </li>
            <li v-if="result.matches.length > 200" class="small text-secondary">…and {{ (result.matches.length - 200).toLocaleString() }} more matches.</li>
          </ol>
        </div>

        <div class="regex-side-panel">
          <div class="editor-label mb-2">Explanation</div>
          <div v-if="!explanation.length" class="small text-secondary">Type a pattern to see a token-by-token explanation.</div>
          <ul v-else class="regex-explain list-unstyled mb-0">
            <li v-for="(item, index) in explanation" :key="index" :style="{ paddingLeft: `${item.depth * 14}px` }">
              <code :class="`regex-token-${item.kind}`">{{ item.token }}</code>
              <span>{{ item.description }}</span>
            </li>
          </ul>
        </div>

        <details class="regex-side-panel" open>
          <summary class="editor-label">Quick reference</summary>
          <p class="small text-secondary mt-2 mb-2">Click a token to append it to your pattern.</p>
          <div v-for="section in QUICK_REFERENCE" :key="section.section" class="mb-2">
            <div class="regex-ref-title">{{ section.section }}</div>
            <button v-for="[token, label] in section.items" :key="token" type="button" class="regex-ref-item" :disabled="section.section === 'Replacement'" @click="insertToken(token)">
              <code>{{ token }}</code><span>{{ label }}</span>
            </button>
          </div>
        </details>
      </div>
    </div>
  </section>
</template>
