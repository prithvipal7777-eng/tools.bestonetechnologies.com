<script setup lang="ts">
import { findTool } from '~/data/tools'
import { recordUsage } from '~/utils/analytics'
import type { TextDiffRow } from '~/utils/text-diff'
import { runToolAction } from '~/utils/tool-actions'

const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const { publicTools, loaded: catalogLoaded } = usePublicTools()
const tool = computed(() => catalogLoaded.value
  ? publicTools.value.find(entry => entry.slug === String(route.params.slug ?? ''))
  : findTool(String(route.params.slug ?? '')))

if (!tool.value) {
  throw createError({ statusCode: 404, statusMessage: 'Developer tool not found' })
}

useHead(() => {
  const current = tool.value
  if (!current) {
    return {
      title: 'Tool unavailable',
      meta: [{ name: 'robots', content: 'noindex,nofollow' }]
    }
  }
  const url = `https://tools.bestonetechnologies.com/${current.slug}`
  const description = current.metaDescription ?? `${current.description} Free, fast, and processed locally in your browser.`
  return {
    title: current.metaTitle ?? current.name,
    meta: [
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: current.metaTitle ?? `${current.name} | BestOne Developer Tools` },
      { property: 'og:description', content: description },
      { property: 'og:url', content: current.canonicalUrl ?? url },
      { name: 'twitter:card', content: 'summary' }
    ],
    link: [{ rel: 'canonical', href: current.canonicalUrl ?? url }],
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: current.name,
        description,
        url,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      }).replace(/</g, '\\u003C')
    }, ...(current.faqs.length ? [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: current.faqs.map(faq => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer }
        }))
      }).replace(/</g, '\\u003C')
    }] : [])]
  }
})

const input = ref('')
const secondInput = ref('')
const output = ref('')
const hasRun = ref(false)
const diffRows = ref<TextDiffRow[]>([])
const error = ref('')
const status = ref('')
const loading = ref(false)
const operation = ref<'format' | 'minify' | 'encode' | 'decode'>('format')
const indentation = ref('  ')
const dialect = ref<'mysql' | 'postgresql'>('mysql')
const urlMode = ref<'url' | 'component'>('url')
const timeMode = ref<'timestamp' | 'date'>('timestamp')
const timestampUnit = ref<'seconds' | 'milliseconds'>('seconds')
const diffMode = ref<'lines' | 'characters'>('characters')
const diffResultElement = ref<HTMLElement | null>(null)
const uuidCount = ref(1)
const passwordLength = ref(20)
const passwordOptions = reactive({ uppercase: true, lowercase: true, numbers: true, symbols: true, excludeAmbiguous: false })
const passwordCharacterGroups = [
  { key: 'uppercase', label: 'A–Z' },
  { key: 'lowercase', label: 'a–z' },
  { key: 'numbers', label: '0–9' },
  { key: 'symbols', label: 'Symbols' }
] as const
const isDiffTool = computed(() => tool.value?.slug === 'text-diff-checker')
const isUuidTool = computed(() => tool.value?.slug === 'uuid-generator')
const isPasswordTool = computed(() => tool.value?.slug === 'password-generator')
const isTimestampTool = computed(() => tool.value?.slug === 'unix-timestamp-converter')
const hasOperations = computed(() => ['json-formatter', 'xml-formatter', 'sql-formatter', 'base64-encoder-decoder', 'url-encoder-decoder'].includes(tool.value!.slug))
const operationLabel = computed(() => {
  if (tool.value?.slug === 'json-formatter' || tool.value?.slug === 'xml-formatter' || tool.value?.slug === 'sql-formatter') return operation.value === 'minify' ? 'Minified output' : 'Formatted output'
  if (tool.value?.slug === 'jwt-decoder') return 'Decoded token'
  if (tool.value?.slug === 'unix-timestamp-converter') return 'Converted date and time'
  if (tool.value?.slug === 'uuid-generator') return 'Generated UUIDs'
  if (tool.value?.slug === 'password-generator') return 'Generated passwords'
  if (tool.value?.slug === 'text-diff-checker') return 'Comparison output'
  return operation.value === 'decode' ? 'Decoded output' : 'Encoded output'
})
const canRun = computed(() =>
  isUuidTool.value ||
  isPasswordTool.value ||
  isDiffTool.value ||
  ['base64-encoder-decoder', 'url-encoder-decoder'].includes(tool.value?.slug ?? '') ||
  Boolean(input.value)
)
const sampleTitle = computed(() => tool.value?.slug === 'unix-timestamp-converter' ? 'Use current time' : 'Load example')
const toolResult = ref<{ text: string; notice?: string } | null>(null)

watch(() => tool.value?.slug, slug => {
  if (slug) recordUsage(slug, 'opened', String(runtimeConfig.public.apiBase))
}, { immediate: true })

const recordCustomAction = () => {
  if (tool.value) recordUsage(tool.value.slug, 'action_completed', String(runtimeConfig.public.apiBase))
}

const clearTool = () => {
  input.value = ''
  secondInput.value = ''
  output.value = ''
  hasRun.value = false
  diffRows.value = []
  error.value = ''
  status.value = ''
  toolResult.value = null
}

const loadExample = () => {
  if (tool.value?.slug === 'unix-timestamp-converter') {
    input.value = timeMode.value === 'date'
      ? new Date().toISOString()
      : String(Math.floor(Date.now() / (timestampUnit.value === 'milliseconds' ? 1 : 1000)))
  } else {
    input.value = tool.value?.example ?? ''
    if (isDiffTool.value) secondInput.value = `${tool.value?.example ?? ''}\nA new line has been added.`
  }
  error.value = ''
  status.value = 'Example loaded.'
}

const runAction = async () => {
  error.value = ''
  status.value = ''
  toolResult.value = null
  diffRows.value = []
  output.value = ''
  hasRun.value = false
  loading.value = true
  try {
    if (isDiffTool.value) {
      if (input.value.length > 1_000_000 || secondInput.value.length > 1_000_000) throw new Error('Each text input must be smaller than 1 MB.')
      const worker = new Worker(new URL('../workers/diff.worker.ts', import.meta.url), { type: 'module' })
      const rows = await new Promise<TextDiffRow[]>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          worker.terminate()
          reject(new Error('The comparison took too long. Try smaller inputs.'))
        }, 20_000)
        worker.onmessage = event => {
          window.clearTimeout(timer)
          resolve(event.data)
          worker.terminate()
        }
        worker.onerror = () => {
          window.clearTimeout(timer)
          worker.terminate()
          reject(new Error('The comparison could not be completed.'))
        }
        worker.postMessage({ left: input.value, right: secondInput.value, mode: diffMode.value })
      })
      diffRows.value = rows
      output.value = rows.flatMap(row => {
        const oldLine = row.leftSegments.map(segment => segment.value).join('')
        const newLine = row.rightSegments.map(segment => segment.value).join('')
        if (!row.changed) return [`  ${oldLine}`]
        return [
          ...(row.leftLineNumber === null ? [] : [`- ${oldLine}`]),
          ...(row.rightLineNumber === null ? [] : [`+ ${newLine}`])
        ]
      }).join('\n')
      hasRun.value = true
      status.value = 'Comparison complete.'
      recordUsage(tool.value!.slug, 'action_completed', String(runtimeConfig.public.apiBase))
      await nextTick()
      if (diffResultElement.value) {
        diffResultElement.value.focus({ preventScroll: true })
        const scrollContainer = diffResultElement.value.closest<HTMLElement>('.tool-page-shell')
        if (scrollContainer) {
          const resultTop = diffResultElement.value.getBoundingClientRect().top
          const containerTop = scrollContainer.getBoundingClientRect().top
          scrollContainer.scrollTo({
            top: scrollContainer.scrollTop + resultTop - containerTop - 16,
            behavior: 'auto'
          })
        }
      }
    } else {
      const result = runToolAction(tool.value!.slug, input.value, {
        operation: operation.value,
        indentation: indentation.value,
        dialect: dialect.value,
        urlMode: urlMode.value,
        timeMode: timeMode.value,
        timestampUnit: timestampUnit.value,
        uuidCount: uuidCount.value,
        passwordLength: passwordLength.value,
        ...passwordOptions
      })
      toolResult.value = result
      output.value = result.text
      hasRun.value = true
      status.value = 'Done — processed locally in your browser.'
      recordUsage(tool.value!.slug, 'action_completed', String(runtimeConfig.public.apiBase))
    }
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Something went wrong while processing this input.'
  } finally {
    loading.value = false
  }
}

const copyOutput = async () => {
  if (!output.value) return
  try {
    await navigator.clipboard.writeText(output.value)
    status.value = 'Copied to clipboard.'
  } catch {
    error.value = 'Clipboard access was denied by your browser. Select the output and copy it manually.'
  }
}

const downloadOutput = () => {
  if (!output.value) return
  const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${tool.value!.slug}.txt`
  anchor.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div v-if="tool" class="tool-page">
    <div class="tool-page-body">
      <div class="tool-page-main">
        <div class="tool-page-heading">
          <div>
            <h1 class="page-title mb-1">{{ tool.name }}</h1>
            <p class="section-subtitle mb-0">{{ tool.description }}</p>
          </div>
          <span class="tool-privacy-note">Private by default · processed in your browser</span>
        </div>

        <JsonValidatorWorkspace v-if="tool.slug === 'json-validator'" @evaluated="recordCustomAction" />
        <RegexTesterWorkspace v-else-if="tool.slug === 'regex-tester'" @evaluated="recordCustomAction" />
        <section v-else class="tool-workspace tool-workspace-full" :class="{ 'diff-workspace': isDiffTool }" :aria-label="`${tool.name} workspace`">
          <div v-if="isTimestampTool" class="mb-3">
            <label class="form-label d-block">I want to convert</label>
            <div class="d-flex flex-wrap gap-3">
              <label class="small"><input v-model="timeMode" class="form-check-input me-1" type="radio" value="timestamp"> Timestamp to date</label>
              <label class="small"><input v-model="timeMode" class="form-check-input me-1" type="radio" value="date"> Date to timestamp</label>
            </div>
            <div v-if="timeMode === 'timestamp'" class="mt-3">
              <label for="timestamp-unit" class="form-label">Timestamp unit</label>
              <select id="timestamp-unit" v-model="timestampUnit" class="form-select" style="max-width:220px">
                <option value="seconds">Seconds</option>
                <option value="milliseconds">Milliseconds</option>
              </select>
            </div>
          </div>

          <div v-if="isUuidTool" class="mb-3">
            <label for="uuid-count" class="form-label">How many UUIDs?</label>
            <input id="uuid-count" v-model.number="uuidCount" class="form-control" type="number" min="1" max="1000" style="max-width:200px">
          </div>

          <fieldset v-if="isPasswordTool" class="mb-3 border-0 p-0">
            <legend class="form-label d-block">Include character types</legend>
            <div class="row g-3">
              <div class="col-sm-4">
                <label for="password-length" class="form-label">Password length</label>
                <input id="password-length" v-model.number="passwordLength" class="form-control" type="number" min="8" max="128">
              </div>
              <div class="col-sm-8">
                <div class="d-flex flex-wrap gap-3">
                  <label v-for="item in passwordCharacterGroups" :key="item.key" class="small">
                    <input v-model="passwordOptions[item.key]" class="form-check-input me-1" type="checkbox">{{ item.label }}
                  </label>
                  <label class="small mt-2"><input v-model="passwordOptions.excludeAmbiguous" class="form-check-input me-1" type="checkbox"> Exclude ambiguous characters (I, l, 1, O, 0)</label>
                </div>
              </div>
            </div>
          </fieldset>

          <div v-if="hasOperations" class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
            <div class="d-flex gap-2">
              <template v-if="['json-formatter','xml-formatter','sql-formatter'].includes(tool.slug)">
                <button class="btn btn-sm" :class="operation === 'format' ? 'btn-brand' : 'btn-outline-brand'" type="button" @click="operation = 'format'">Format</button>
                <button class="btn btn-sm" :class="operation === 'minify' ? 'btn-brand' : 'btn-outline-brand'" type="button" @click="operation = 'minify'">Minify</button>
              </template>
              <template v-else>
                <button class="btn btn-sm" :class="operation === 'encode' ? 'btn-brand' : 'btn-outline-brand'" type="button" @click="operation = 'encode'">Encode</button>
                <button class="btn btn-sm" :class="operation === 'decode' ? 'btn-brand' : 'btn-outline-brand'" type="button" @click="operation = 'decode'">Decode</button>
              </template>
            </div>
            <div v-if="['json-formatter','xml-formatter'].includes(tool.slug)" class="d-flex align-items-center gap-2">
              <label for="indentation" class="form-label mb-0">Indent</label>
              <select id="indentation" v-model="indentation" class="form-select form-select-sm" style="width:125px">
                <option value="  ">2 spaces</option>
                <option value="    ">4 spaces</option>
                <option value="&#9;">Tab</option>
              </select>
            </div>
            <div v-if="tool.slug === 'sql-formatter'" class="d-flex align-items-center gap-2">
              <label for="sql-dialect" class="form-label mb-0">Dialect</label>
              <select id="sql-dialect" v-model="dialect" class="form-select form-select-sm" style="width:145px">
                <option value="mysql">MySQL</option>
                <option value="postgresql">PostgreSQL</option>
              </select>
            </div>
            <div v-if="tool.slug === 'url-encoder-decoder'" class="d-flex align-items-center gap-2">
              <label for="url-mode" class="form-label mb-0">Mode</label>
              <select id="url-mode" v-model="urlMode" class="form-select form-select-sm" style="width:190px">
                <option value="url">Full URL</option>
                <option value="component">URL component</option>
              </select>
            </div>
          </div>

          <div v-if="isDiffTool" class="d-flex flex-wrap align-items-center gap-3 mb-3 diff-mode-toolbar">
            <label class="small"><input v-model="diffMode" class="form-check-input me-1" type="radio" value="lines"> Compare lines</label>
            <label class="small"><input v-model="diffMode" class="form-check-input me-1" type="radio" value="characters"> Compare characters</label>
            <button class="subtle-btn ms-md-auto" type="button" @click="loadExample">{{ sampleTitle }}</button>
          </div>

          <div v-if="isDiffTool && hasRun" ref="diffResultElement" class="diff-result mb-3" tabindex="-1" aria-label="Comparison result">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <label class="editor-label">{{ operationLabel }}</label>
              <span class="text-secondary small">{{ output.length.toLocaleString() }} characters</span>
            </div>
            <div class="output-panel diff-output" aria-live="polite">
              <template v-if="diffRows.length">
                <div class="diff-header" aria-hidden="true"><span>Original</span><span>Changed</span></div>
                <div class="diff-table">
                  <div v-for="(row, index) in diffRows" :key="index" class="diff-row">
                    <div class="diff-cell" :class="{ 'diff-cell-removed': row.changed && row.leftLineNumber !== null, 'diff-cell-empty': row.leftLineNumber === null }">
                      <span class="diff-line-number" aria-hidden="true">{{ row.leftLineNumber ?? '' }}</span>
                      <div class="diff-line-content" :aria-label="row.leftLineNumber === null ? 'No original line' : `Original line ${row.leftLineNumber}`">
                        <span v-for="(segment, segmentIndex) in row.leftSegments" :key="segmentIndex" :class="{ 'diff-removed': segment.removed }">{{ segment.value }}</span>
                      </div>
                    </div>
                    <div class="diff-cell" :class="{ 'diff-cell-added': row.changed && row.rightLineNumber !== null, 'diff-cell-empty': row.rightLineNumber === null }">
                      <span class="diff-line-number" aria-hidden="true">{{ row.rightLineNumber ?? '' }}</span>
                      <div class="diff-line-content" :aria-label="row.rightLineNumber === null ? 'No changed line' : `Changed line ${row.rightLineNumber}`">
                        <span v-for="(segment, segmentIndex) in row.rightSegments" :key="segmentIndex" :class="{ 'diff-added': segment.added }">{{ segment.value }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              <span v-else>No differences found.</span>
            </div>
          </div>

          <div class="row g-3 tool-input-grid" :class="{ 'diff-input-grid': isDiffTool }">
            <div class="col-12 col-lg-6 tool-input-column" :class="{ 'diff-input-column': isDiffTool }">
              <template v-if="isDiffTool">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <label for="tool-input" class="editor-label">Original text</label>
                  <small class="text-secondary">Up to 1 MB</small>
                </div>
                <textarea
                  id="tool-input"
                  v-model="input"
                  class="form-control editor-area tool-editor w-100 p-3 diff-editor"
                  placeholder="Paste or type your original text here…"
                  spellcheck="false"
                  maxlength="1000000"
                  aria-describedby="diff-limit"
                />
                <small id="diff-limit" class="text-secondary mt-2">Your text stays in this browser.</small>
              </template>
              <template v-else-if="!isPasswordTool && !isUuidTool">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <label for="tool-input" class="editor-label">{{ isTimestampTool && timeMode === 'date' ? 'Date and time' : 'Input' }}</label>
                  <button class="subtle-btn" type="button" @click="loadExample">{{ sampleTitle }}</button>
                </div>
                <textarea
                  id="tool-input"
                  v-model="input"
                  class="form-control editor-area tool-editor w-100 p-3"
                  :placeholder="isTimestampTool ? (timeMode === 'date' ? 'e.g. 2025-01-01T00:00:00Z' : 'e.g. 1735689600') : tool.slug === 'jwt-decoder' ? 'Paste a JWT to decode its header and payload…' : 'Paste or type your input here…'"
                  spellcheck="false"
                  maxlength="2000000"
                />
              </template>
              <div v-else class="notice h-100 d-flex align-items-center">No input is required. Choose your settings above, then generate locally in your browser.</div>
            </div>
            <div class="col-12 col-lg-6 tool-input-column" :class="{ 'diff-input-column': isDiffTool }">
              <template v-if="isDiffTool">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <label for="tool-input-second" class="editor-label">Changed text</label>
                  <small class="text-secondary">Up to 1 MB</small>
                </div>
                <textarea id="tool-input-second" v-model="secondInput" class="form-control editor-area tool-editor w-100 p-3 diff-editor" placeholder="Paste the changed text here…" spellcheck="false" maxlength="1000000" />
                <small class="text-secondary mt-2">Compare your original and revised versions.</small>
              </template>
              <template v-else>
              <div class="d-flex justify-content-between align-items-center mb-2">
                <label class="editor-label">{{ hasRun ? operationLabel : 'Output' }}</label>
                <span v-if="hasRun" class="text-secondary small">{{ output.length.toLocaleString() }} characters</span>
              </div>
              <pre class="output-panel tool-output mb-0" aria-live="polite">{{ hasRun ? (output || 'Output is empty.') : 'Your result will appear here.' }}</pre>
              <div v-if="hasRun && toolResult?.notice" class="notice notice-warning mt-3">{{ toolResult.notice }}</div>
              </template>
            </div>
          </div>

          <div class="d-flex flex-wrap gap-2 mt-3 tool-actions" :class="{ 'diff-actions': isDiffTool }">
            <button class="btn btn-brand px-3" type="button" :disabled="!canRun || loading" @click="runAction">
              <span v-if="loading" class="spinner-border spinner-border-sm me-1" aria-hidden="true" />
              {{ loading ? 'Working…' : isDiffTool ? 'Compare text' : isUuidTool || isPasswordTool ? 'Generate' : isTimestampTool ? 'Convert' : tool.slug === 'jwt-decoder' ? 'Decode token' : operation === 'decode' ? 'Decode' : operation === 'encode' ? 'Encode' : operation === 'minify' ? 'Minify' : 'Format' }}
            </button>
            <button v-if="output" class="btn btn-outline-brand px-3" type="button" @click="copyOutput">Copy output</button>
            <button v-if="output && ['json-formatter','xml-formatter','uuid-generator','text-diff-checker'].includes(tool.slug)" class="btn btn-outline-brand px-3" type="button" @click="downloadOutput">Download</button>
            <button class="btn btn-light border px-3" type="button" @click="clearTool">Clear</button>
          </div>

          <div v-if="error" class="notice notice-error mt-3" role="alert">{{ error }}</div>
          <div v-else-if="status" class="notice mt-3" role="status">{{ status }}</div>
          <div v-if="tool.slug === 'jwt-decoder'" class="notice notice-warning mt-3">This tool only decodes JWT data. It does not verify a token’s signature or authenticity. Never paste production tokens into a device you do not trust.</div>
          <div v-if="tool.slug === 'sql-formatter'" class="notice mt-3">SQL is formatted only in your browser. This tool never executes or sends submitted queries.</div>
        </section>

        <section class="content-card p-4 mt-4 tool-help">
          <h2>About the {{ tool.shortName }}</h2>
          <p>{{ tool.intro }}</p>
          <h2 class="mt-4">How to use this tool</h2>
          <ol v-if="tool.slug === 'json-validator'" class="mb-0">
            <li>Paste JSON, upload a .json file, or choose “Load sample”. It is validated automatically as you type.</li>
            <li>If the JSON is invalid, read the line and column in the error banner and choose “Go to error”.</li>
            <li>Beautify, minify, sort keys, or convert valid JSON to CSV, XML, or YAML, then copy or download the result.</li>
          </ol>
          <ol v-else-if="tool.slug === 'regex-tester'" class="mb-0">
            <li>Type a regular expression and toggle flags such as g (global) or i (case-insensitive).</li>
            <li>Enter a test string — matches are highlighted live and listed with their capture groups.</li>
            <li>Optionally enable substitution or add unit tests to check strings that should and should not match.</li>
          </ol>
          <ol v-else class="mb-0">
            <li v-if="isPasswordTool">Choose a password length and one or more character sets above.</li>
            <li v-else-if="isUuidTool">Choose how many unique UUIDs to generate.</li>
            <li v-else-if="isDiffTool">Paste the original text and the revision into the two input fields above.</li>
            <li v-else>Enter or paste your content into the input above (or choose “{{ sampleTitle }}”).</li>
            <li v-if="hasOperations">Choose an operation and any formatting options.</li>
            <li v-else-if="isDiffTool">Choose whether to compare lines or characters.</li>
            <li v-else-if="isTimestampTool">Choose a timestamp unit or switch to date-to-timestamp mode.</li>
            <li>Run the tool, then copy or download the result.</li>
          </ol>
          <h2 class="mt-4">Example</h2>
          <pre class="output-panel mb-0">{{ tool.example }}</pre>
        </section>
      </div>
      <aside class="tool-page-extras">
        <div class="content-card p-4 mb-3">
          <div class="d-flex gap-2 align-items-center mb-3"><span class="feature-icon">◉</span><h2 class="mb-0">Private by default</h2></div>
          <p class="mb-0">This tool processes input locally in your browser. Tool content is not sent to BestOne servers or included in analytics.</p>
        </div>
        <div class="content-card p-4">
          <h2 class="mb-3">Related tools</h2>
          <NuxtLink v-for="slug in tool.related" :key="slug" :to="`/${slug}`" class="d-flex align-items-center justify-content-between py-2 border-bottom">
            <span class="small fw-semibold">{{ findTool(slug)?.shortName }}</span><span class="arrow-link">↗</span>
          </NuxtLink>
          <NuxtLink to="/tools" class="arrow-link d-inline-block mt-3">Browse all tools →</NuxtLink>
        </div>
        <div class="content-card p-4 mt-3">
          <h2 class="mb-3">Frequently asked questions</h2>
          <div v-for="(faq, index) in tool.faqs" :key="faq.question" class="faq-item py-3" :class="{ 'pt-0': index === 0 }">
            <h3>{{ faq.question }}</h3>
            <p>{{ faq.answer }}</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
  <div v-else class="container py-5">
    <div class="notice notice-error mb-3">This tool is currently unavailable.</div>
    <NuxtLink to="/tools" class="btn btn-outline-brand">Browse active tools</NuxtLink>
  </div>
</template>
