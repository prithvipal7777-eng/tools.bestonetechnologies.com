<script setup lang="ts">
import { jsonToCsv, jsonToXml, jsonToYaml, sortJsonKeys, validateJson, type JsonValidationResult } from '~/utils/json-tools'

const emit = defineEmits<{ evaluated: [] }>()

type Action = 'format' | 'minify' | 'sort' | 'csv' | 'xml' | 'yaml'

const MAX_SIZE = 5_000_000
const SAMPLE = `{
  "menu": {
    "id": "file",
    "value": "File",
    "popup": {
      "menuitem": [
        { "value": "New", "onclick": "CreateNewDoc()" },
        { "value": "Open", "onclick": "OpenDoc()" },
        { "value": "Close", "onclick": "CloseDoc()" }
      ]
    }
  }
}`

const ACTIONS: { key: Action; label: string; extension: string; mime: string }[] = [
  { key: 'format', label: 'Beautify', extension: 'json', mime: 'application/json' },
  { key: 'minify', label: 'Minify', extension: 'json', mime: 'application/json' },
  { key: 'sort', label: 'Sort keys', extension: 'json', mime: 'application/json' },
  { key: 'csv', label: 'JSON to CSV', extension: 'csv', mime: 'text/csv' },
  { key: 'xml', label: 'JSON to XML', extension: 'xml', mime: 'application/xml' },
  { key: 'yaml', label: 'JSON to YAML', extension: 'yaml', mime: 'application/yaml' }
]

const input = ref('')
const output = ref('')
const lastAction = ref<Action>('format')
const indentation = ref('  ')
const validation = ref<JsonValidationResult | null>(null)
const validatedSource = ref('')
const status = ref('')
const actionError = ref('')
const editor = ref<HTMLTextAreaElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const lineCount = computed(() => input.value ? input.value.split('\n').length : 0)

const errorSnippet = computed(() => {
  const error = validation.value?.error
  if (!error) return null
  // Use the text that was validated, not the live input (validation is debounced).
  const lines = validatedSource.value.split('\n')
  const line = lines[error.line - 1] ?? ''
  const start = Math.max(0, error.column - 60)
  const excerpt = line.slice(start, start + 120)
  return {
    before: error.line > 1 ? `${error.line - 1} | ${(lines[error.line - 2] ?? '').slice(0, 120)}` : null,
    current: `${error.line} | ${start ? '…' : ''}${excerpt}`,
    caret: `${' '.repeat(String(error.line).length + 3 + (start ? 1 : 0) + error.column - 1 - start)}^`
  }
})

let debounce: ReturnType<typeof setTimeout> | undefined
let reported = false

const runValidation = () => {
  actionError.value = ''
  if (!input.value.trim()) {
    validation.value = null
    return null
  }
  if (input.value.length > MAX_SIZE) {
    validation.value = null
    actionError.value = 'Input must be smaller than 5 MB.'
    return null
  }
  validatedSource.value = input.value
  validation.value = validateJson(input.value)
  return validation.value
}

watch(input, () => {
  clearTimeout(debounce)
  debounce = setTimeout(runValidation, input.value.length > 500_000 ? 600 : 200)
})
onBeforeUnmount(() => clearTimeout(debounce))

const apply = (action: Action) => {
  clearTimeout(debounce)
  status.value = ''
  const result = runValidation()
  if (!result) {
    if (!actionError.value) actionError.value = 'Paste some JSON first.'
    return
  }
  if (!result.valid) {
    output.value = ''
    goToError()
    return
  }
  try {
    const indent = indentation.value
    const value = result.value
    switch (action) {
      case 'format': output.value = JSON.stringify(value, null, indent); break
      case 'minify': output.value = JSON.stringify(value); break
      case 'sort': output.value = JSON.stringify(sortJsonKeys(value), null, indent); break
      case 'csv': output.value = jsonToCsv(value); break
      case 'xml': output.value = jsonToXml(value, indent); break
      case 'yaml': output.value = jsonToYaml(value, indent === '\t' ? 2 : indent.length); break
    }
    lastAction.value = action
    status.value = `${ACTIONS.find(item => item.key === action)!.label} complete — processed locally in your browser.`
    if (!reported) {
      reported = true
      emit('evaluated')
    }
  } catch (caught) {
    actionError.value = caught instanceof Error ? caught.message : 'The conversion failed.'
  }
}

const goToError = () => {
  const error = validation.value?.error
  if (!error || !editor.value) return
  editor.value.focus()
  editor.value.setSelectionRange(error.position, Math.min(error.position + 1, input.value.length))
  const lineHeight = parseFloat(getComputedStyle(editor.value).lineHeight) || 21
  editor.value.scrollTop = Math.max(0, (error.line - 3) * lineHeight)
}

const loadSample = () => {
  input.value = SAMPLE
  output.value = ''
  status.value = 'Sample loaded.'
  nextTick(runValidation)
}

const clearAll = () => {
  input.value = ''
  output.value = ''
  validation.value = null
  status.value = ''
  actionError.value = ''
}

const onFile = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > MAX_SIZE) {
    actionError.value = 'Files must be smaller than 5 MB.'
  } else {
    input.value = await file.text()
    output.value = ''
    status.value = `Loaded ${file.name}.`
  }
  if (fileInput.value) fileInput.value.value = ''
}

const copyOutput = async () => {
  try {
    await navigator.clipboard.writeText(output.value)
    status.value = 'Output copied to clipboard.'
  } catch {
    actionError.value = 'Clipboard access was denied by your browser. Select the output and copy it manually.'
  }
}

const downloadOutput = () => {
  const meta = ACTIONS.find(item => item.key === lastAction.value)!
  const url = URL.createObjectURL(new Blob([output.value], { type: `${meta.mime};charset=utf-8` }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `data.${meta.extension}`
  anchor.click()
  URL.revokeObjectURL(url)
}

const useOutputAsInput = () => {
  input.value = output.value
  output.value = ''
}

const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1_048_576).toFixed(2)} MB`
</script>

<template>
  <section class="tool-workspace tool-workspace-full json-validator-workspace" aria-label="JSON Validator workspace">
    <!-- Validation banner -->
    <div class="json-status mb-3" aria-live="polite">
      <div v-if="actionError" class="notice notice-error" role="alert">{{ actionError }}</div>
      <div v-else-if="!validation" class="notice">Paste JSON below — it is validated automatically as you type.</div>
      <div v-else-if="validation.valid" class="notice json-valid">
        <strong>✓ Valid JSON.</strong>
        Root {{ validation.stats!.rootType }} · {{ validation.stats!.objects.toLocaleString() }} objects · {{ validation.stats!.arrays.toLocaleString() }} arrays ·
        {{ validation.stats!.keys.toLocaleString() }} keys · depth {{ validation.stats!.depth }} · {{ formatBytes(validation.stats!.bytes) }}
        <ul v-if="validation.warnings.length" class="json-warnings mb-0 mt-2">
          <li v-for="warning in validation.warnings" :key="warning">⚠ {{ warning }}</li>
        </ul>
      </div>
      <div v-else class="notice notice-error" role="alert">
        <div class="d-flex flex-wrap justify-content-between gap-2">
          <strong>✗ Invalid JSON — line {{ validation.error!.line }}, column {{ validation.error!.column }}</strong>
          <button class="subtle-btn text-danger p-0" type="button" @click="goToError">Go to error →</button>
        </div>
        <div class="mt-1">{{ validation.error!.message }}</div>
        <pre v-if="errorSnippet" class="json-error-snippet mb-0 mt-2"><template v-if="errorSnippet.before">{{ errorSnippet.before }}
</template>{{ errorSnippet.current }}
{{ errorSnippet.caret }}</pre>
      </div>
    </div>

    <div class="row g-3 tool-input-grid">
      <div class="col-12 col-lg-5 tool-input-column">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <label for="json-input" class="editor-label">JSON input</label>
          <div class="d-flex gap-3">
            <button class="subtle-btn" type="button" @click="loadSample">Load sample</button>
            <button class="subtle-btn" type="button" @click="fileInput?.click()">Upload file</button>
            <input ref="fileInput" type="file" accept=".json,application/json,text/plain" class="d-none" @change="onFile">
          </div>
        </div>
        <textarea
          id="json-input"
          ref="editor"
          v-model="input"
          class="form-control editor-area tool-editor w-100 p-3"
          :class="{ 'is-invalid-json': validation && !validation.valid }"
          placeholder="Paste or type JSON here…"
          spellcheck="false"
          :maxlength="MAX_SIZE"
        />
        <small class="text-secondary mt-2">{{ lineCount.toLocaleString() }} lines · {{ input.length.toLocaleString() }} characters</small>
      </div>

      <div class="col-12 col-lg-2 d-flex flex-column gap-2 json-actions">
        <label for="json-indent" class="form-label mb-0">Indent</label>
        <select id="json-indent" v-model="indentation" class="form-select form-select-sm">
          <option value="  ">2 spaces</option>
          <option value="    ">4 spaces</option>
          <option value="&#9;">Tab</option>
        </select>
        <button
          v-for="action in ACTIONS"
          :key="action.key"
          class="btn btn-sm"
          :class="action.key === 'format' ? 'btn-brand' : 'btn-outline-brand'"
          type="button"
          :disabled="!input.trim()"
          @click="apply(action.key)"
        >{{ action.label }}</button>
        <button class="btn btn-sm btn-light border" type="button" @click="clearAll">Clear</button>
      </div>

      <div class="col-12 col-lg-5 tool-input-column">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="editor-label">Output{{ output ? ` · ${ACTIONS.find(item => item.key === lastAction)!.extension.toUpperCase()}` : '' }}</span>
          <div v-if="output" class="d-flex gap-3">
            <button class="subtle-btn" type="button" @click="copyOutput">Copy</button>
            <button class="subtle-btn" type="button" @click="downloadOutput">Download</button>
            <button v-if="['format','minify','sort'].includes(lastAction)" class="subtle-btn" type="button" @click="useOutputAsInput">Use as input</button>
          </div>
        </div>
        <pre class="output-panel tool-output mb-0">{{ output || 'Choose Beautify, Minify, or a conversion to see the result here.' }}</pre>
        <small v-if="output" class="text-secondary mt-2">{{ output.length.toLocaleString() }} characters</small>
      </div>
    </div>
    <div v-if="status && !actionError" class="notice mt-3" role="status">{{ status }}</div>
  </section>
</template>
