<script setup lang="ts">
type AdminTool = {
  id: number
  category_id: number | null
  name: string
  slug: string
  description: string
  keywords: string[] | null
  icon: string | null
  processing_type: 'browser' | 'server'
  is_active: boolean
  is_featured: boolean
  meta_title: string | null
  meta_description: string | null
  canonical_url: string | null
  sort_order: number
  category?: { id: number; name: string }
}
type AdminCategory = { id: number; name: string; slug: string; description: string | null; is_active: boolean; sort_order: number; tools_count?: number }
type Dashboard = { tool_count: number; active_tool_count: number; category_count: number; events_30_days: number; popular_tools: { tool?: { name: string }; event_count: number }[] }
type AdminTab = 'overview' | 'tools' | 'categories' | 'usage' | 'settings'
type AdminRequestOptions = { method?: 'POST' | 'PUT' | 'DELETE'; body?: Record<string, unknown> }

const tabs: { key: AdminTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'tools', label: 'Tools' },
  { key: 'categories', label: 'Categories' },
  { key: 'usage', label: 'Usage' },
  { key: 'settings', label: 'Settings' }
]

useHead({
  title: 'Admin dashboard',
  meta: [{ name: 'robots', content: 'noindex,nofollow' }]
})

const config = useRuntimeConfig()
const apiBase = String(config.public.apiBase)
const token = ref('')
const email = ref('')
const password = ref('')
const activeTab = ref<'overview' | 'tools' | 'categories' | 'usage' | 'settings'>('overview')
const loginError = ref('')
const pageError = ref('')
const successMessage = ref('')
const busy = ref(false)
const dashboard = ref<Dashboard | null>(null)
const toolList = ref<AdminTool[]>([])
const categories = ref<AdminCategory[]>([])
const usageEvents = ref<Record<string, unknown>[]>([])
const draft = reactive({
  id: null as number | null,
  category_id: null as number | null,
  name: '',
  slug: '',
  description: '',
  keywords: '',
  icon: '',
  processing_type: 'browser' as 'browser' | 'server',
  is_active: true,
  is_featured: false,
  meta_title: '',
  meta_description: '',
  canonical_url: '',
  sort_order: 0
})
const newCategory = reactive({ name: '', slug: '', description: '', is_active: true, sort_order: 0 })
const siteSettings = reactive({ site_name: '', contact_url: '', analytics_enabled: true })

const authHeaders = computed<Record<string, string>>(() => ({
  Accept: 'application/json',
  ...(token.value ? { Authorization: `Bearer ${token.value}` } : {})
}))
const request = async <T>(path: string, options: AdminRequestOptions = {}) => {
  return await $fetch<T>(path, {
    baseURL: apiBase,
    headers: authHeaders.value,
    method: options.method,
    body: options.body
  })
}

const getErrorMessage = (caught: unknown) => {
  if (caught && typeof caught === 'object' && 'data' in caught) {
    const data = (caught as { data?: { message?: string; errors?: Record<string, string[]> } }).data
    const firstError = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
    if (firstError) return firstError
    if (data?.message) return data.message
  }
  return caught instanceof Error ? caught.message : 'The request could not be completed.'
}

const usageToolName = (event: Record<string, unknown>) => {
  const tool = event.tool
  return tool && typeof tool === 'object' && 'name' in tool && typeof tool.name === 'string' ? tool.name : 'Unknown'
}

const loadDashboard = async () => {
  const response = await request<{ data: Dashboard }>('/admin/dashboard')
  dashboard.value = response.data
}

const loadTools = async () => {
  const response = await request<{ data: AdminTool[]; categories: AdminCategory[] }>('/admin/tools')
  toolList.value = response.data
  categories.value = response.categories
}

const loadCategories = async () => {
  const response = await request<{ data: AdminCategory[] }>('/admin/categories')
  categories.value = response.data
}

const loadUsage = async () => {
  const response = await request<{ data: Record<string, unknown>[] }>('/admin/usage')
  usageEvents.value = response.data
}

const loadSettings = async () => {
  const response = await request<{ data: Partial<typeof siteSettings> }>('/site/settings')
  Object.assign(siteSettings, response.data)
}

const loadTab = async () => {
  pageError.value = ''
  try {
    if (activeTab.value === 'overview') await loadDashboard()
    if (activeTab.value === 'tools') await loadTools()
    if (activeTab.value === 'categories') await loadCategories()
    if (activeTab.value === 'usage') await loadUsage()
    if (activeTab.value === 'settings') await loadSettings()
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  }
}

const signIn = async () => {
  loginError.value = ''
  busy.value = true
  try {
    const response = await $fetch<{ data: { token: string } }>('/admin/login', {
      baseURL: apiBase,
      headers: { Accept: 'application/json' },
      method: 'POST',
      body: { email: email.value, password: password.value }
    })
    token.value = response.data.token
    sessionStorage.setItem('bestone-admin-token', token.value)
    password.value = ''
    await loadTab()
  } catch (caught) {
    loginError.value = getErrorMessage(caught)
  } finally {
    busy.value = false
  }
}

const signOut = async () => {
  try {
    await request('/admin/logout', { method: 'POST' })
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  } finally {
    token.value = ''
    sessionStorage.removeItem('bestone-admin-token')
    dashboard.value = null
  }
}

const resetDraft = () => {
  Object.assign(draft, {
    id: null, category_id: categories.value[0]?.id ?? null,
    name: '', slug: '', description: '', keywords: '', icon: '',
    processing_type: 'browser', is_active: true, is_featured: false,
    meta_title: '', meta_description: '', canonical_url: '', sort_order: 0
  })
}

const editTool = (tool: AdminTool) => {
  Object.assign(draft, {
    ...tool,
    keywords: (tool.keywords ?? []).join(', '),
    meta_title: tool.meta_title ?? '',
    meta_description: tool.meta_description ?? '',
    canonical_url: tool.canonical_url ?? ''
  })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const saveTool = async () => {
  pageError.value = ''
  successMessage.value = ''
  busy.value = true
  const payload = {
    ...draft,
    keywords: draft.keywords.split(',').map(value => value.trim()).filter(Boolean),
    category_id: draft.category_id || null,
    meta_title: draft.meta_title || null,
    meta_description: draft.meta_description || null,
    canonical_url: draft.canonical_url || null
  }
  try {
    await request(draft.id ? `/admin/tools/${draft.id}` : '/admin/tools', {
      method: draft.id ? 'PUT' : 'POST',
      body: payload
    })
    successMessage.value = draft.id ? 'Tool updated.' : 'Tool created.'
    resetDraft()
    await Promise.all([loadTools(), loadDashboard()])
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  } finally {
    busy.value = false
  }
}

const deactivateTool = async (tool: AdminTool) => {
  if (!window.confirm(`Deactivate ${tool.name}? It will no longer appear publicly.`)) return
  try {
    await request(`/admin/tools/${tool.id}`, { method: 'DELETE' })
    successMessage.value = 'Tool deactivated.'
    await loadTools()
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  }
}

const saveCategory = async () => {
  pageError.value = ''
  try {
    await request('/admin/categories', { method: 'POST', body: { ...newCategory } })
    Object.assign(newCategory, { name: '', slug: '', description: '', is_active: true, sort_order: 0 })
    successMessage.value = 'Category created.'
    await loadCategories()
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  }
}

const toggleCategory = async (category: AdminCategory) => {
  try {
    await request(`/admin/categories/${category.id}`, {
      method: 'PUT',
      body: { ...category, is_active: !category.is_active }
    })
    successMessage.value = 'Category updated.'
    await loadCategories()
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  }
}

const saveSettings = async () => {
  try {
    await request('/admin/settings', { method: 'PUT', body: { settings: { ...siteSettings } } })
    successMessage.value = 'Settings saved.'
  } catch (caught) {
    pageError.value = getErrorMessage(caught)
  }
}

watch(activeTab, () => {
  successMessage.value = ''
  void loadTab()
})

onMounted(() => {
  token.value = sessionStorage.getItem('bestone-admin-token') ?? ''
  if (token.value) void loadTab()
})
</script>

<template>
  <div class="container py-4 py-lg-5">
    <div class="d-flex justify-content-between align-items-center gap-3 mb-4">
      <div>
        <div class="eyebrow mb-2">BestOne platform</div>
        <h1 class="page-title mb-0">Admin dashboard</h1>
      </div>
      <button v-if="token" class="btn btn-outline-brand" type="button" @click="signOut">Sign out</button>
    </div>

    <section v-if="!token" class="content-card p-4 p-lg-5 mx-auto" style="max-width:460px">
      <h2 class="h4 mb-2">Administrator sign in</h2>
      <p class="text-secondary small mb-4">Sign in with an authorized BestOne administrator account.</p>
      <form @submit.prevent="signIn">
        <label for="admin-email" class="form-label">Email</label>
        <input id="admin-email" v-model="email" class="form-control mb-3" type="email" autocomplete="username" required>
        <label for="admin-password" class="form-label">Password</label>
        <input id="admin-password" v-model="password" class="form-control mb-3" type="password" autocomplete="current-password" required>
        <div v-if="loginError" class="notice notice-error mb-3" role="alert">{{ loginError }}</div>
        <button class="btn btn-brand w-100" type="submit" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      </form>
    </section>

    <template v-else>
      <div class="d-flex flex-wrap gap-2 mb-4">
        <button v-for="tab in tabs" :key="tab.key" class="category-pill" :class="{ active: activeTab === tab.key }" type="button" @click="activeTab = tab.key">{{ tab.label }}</button>
      </div>
      <div v-if="pageError" class="notice notice-error mb-3" role="alert">{{ pageError }}</div>
      <div v-if="successMessage" class="notice mb-3" role="status">{{ successMessage }}</div>

      <template v-if="activeTab === 'overview'">
        <div class="row g-3 mb-4">
          <div class="col-6 col-lg-3"><div class="content-card p-3"><div class="text-secondary small">All tools</div><div class="h2 mb-0 mt-2">{{ dashboard?.tool_count ?? '—' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="content-card p-3"><div class="text-secondary small">Active tools</div><div class="h2 mb-0 mt-2">{{ dashboard?.active_tool_count ?? '—' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="content-card p-3"><div class="text-secondary small">Categories</div><div class="h2 mb-0 mt-2">{{ dashboard?.category_count ?? '—' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="content-card p-3"><div class="text-secondary small">Events, last 30 days</div><div class="h2 mb-0 mt-2">{{ dashboard?.events_30_days ?? '—' }}</div></div></div>
        </div>
        <section class="content-card p-4">
          <h2 class="h5">Most-used tools · last 30 days</h2>
          <div v-if="dashboard?.popular_tools.length" class="table-responsive">
            <table class="table align-middle mb-0">
              <thead><tr><th>Tool</th><th class="text-end">Events</th></tr></thead>
              <tbody><tr v-for="(item, index) in dashboard.popular_tools" :key="index"><td>{{ item.tool?.name ?? 'Unknown tool' }}</td><td class="text-end">{{ item.event_count }}</td></tr></tbody>
            </table>
          </div>
          <p v-else class="text-secondary small mb-0">No usage events have been recorded yet.</p>
        </section>
      </template>

      <template v-else-if="activeTab === 'tools'">
        <div class="row g-4">
          <div class="col-lg-5">
            <form class="content-card p-4" @submit.prevent="saveTool">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="h5 mb-0">{{ draft.id ? 'Edit tool' : 'Add a tool' }}</h2>
                <button class="subtle-btn" type="button" @click="resetDraft">New</button>
              </div>
              <label class="form-label" for="tool-name">Name</label>
              <input id="tool-name" v-model="draft.name" class="form-control mb-3" maxlength="120" required>
              <label class="form-label" for="tool-slug">URL slug</label>
              <input id="tool-slug" v-model="draft.slug" class="form-control mb-3" pattern="[A-Za-z0-9_-]+" required>
              <label class="form-label" for="tool-description">Description</label>
              <textarea id="tool-description" v-model="draft.description" class="form-control mb-3" maxlength="500" rows="2" required />
              <div class="row g-3 mb-3">
                <div class="col-8"><label class="form-label" for="tool-category">Category</label><select id="tool-category" v-model.number="draft.category_id" class="form-select"><option :value="null">No category</option><option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option></select></div>
                <div class="col-4"><label class="form-label" for="tool-icon">Icon</label><input id="tool-icon" v-model="draft.icon" class="form-control" maxlength="20"></div>
              </div>
              <label class="form-label" for="tool-keywords">Keywords, comma-separated</label>
              <input id="tool-keywords" v-model="draft.keywords" class="form-control mb-3">
              <label class="form-label" for="tool-meta-title">SEO title</label>
              <input id="tool-meta-title" v-model="draft.meta_title" class="form-control mb-3" maxlength="255">
              <label class="form-label" for="tool-meta-description">SEO description</label>
              <textarea id="tool-meta-description" v-model="draft.meta_description" class="form-control mb-3" maxlength="320" rows="2" />
              <label class="form-label" for="tool-canonical">Canonical URL</label>
              <input id="tool-canonical" v-model="draft.canonical_url" class="form-control mb-3" type="url">
              <div class="row g-3 mb-3">
                <div class="col-6"><label class="form-label" for="tool-processing">Processing</label><select id="tool-processing" v-model="draft.processing_type" class="form-select"><option value="browser">Browser</option><option value="server">Server</option></select></div>
                <div class="col-6"><label class="form-label" for="tool-order">Sort order</label><input id="tool-order" v-model.number="draft.sort_order" class="form-control" type="number" min="0"></div>
              </div>
              <div class="d-flex flex-wrap gap-3 mb-3">
                <label class="small"><input v-model="draft.is_active" class="form-check-input me-1" type="checkbox"> Active</label>
                <label class="small"><input v-model="draft.is_featured" class="form-check-input me-1" type="checkbox"> Featured</label>
              </div>
              <button class="btn btn-brand" type="submit" :disabled="busy">{{ busy ? 'Saving…' : draft.id ? 'Save changes' : 'Create tool' }}</button>
            </form>
          </div>
          <div class="col-lg-7">
            <div class="content-card p-3 p-lg-4">
              <h2 class="h5 mb-3">Tools</h2>
              <div class="table-responsive">
                <table class="table align-middle">
                  <thead><tr><th>Name</th><th>Category</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
                  <tbody>
                    <tr v-for="item in toolList" :key="item.id">
                      <td><strong>{{ item.name }}</strong><div class="small text-secondary">/{{ item.slug }}</div></td>
                      <td class="small">{{ item.category?.name ?? '—' }}</td>
                      <td><span class="badge" :class="item.is_active ? 'text-bg-success' : 'text-bg-secondary'">{{ item.is_active ? 'Active' : 'Inactive' }}</span><span v-if="item.is_featured" class="badge text-bg-light ms-1">Featured</span></td>
                      <td class="text-end text-nowrap"><button class="subtle-btn me-2" type="button" @click="editTool(item)">Edit</button><button v-if="item.is_active" class="subtle-btn text-danger" type="button" @click="deactivateTool(item)">Disable</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </template>

      <template v-else-if="activeTab === 'categories'">
        <div class="row g-4">
          <div class="col-lg-4">
            <form class="content-card p-4" @submit.prevent="saveCategory">
              <h2 class="h5 mb-3">Add category</h2>
              <label class="form-label" for="category-name">Name</label><input id="category-name" v-model="newCategory.name" class="form-control mb-3" required>
              <label class="form-label" for="category-slug">Slug</label><input id="category-slug" v-model="newCategory.slug" class="form-control mb-3" pattern="[A-Za-z0-9_-]+" required>
              <label class="form-label" for="category-description">Description</label><textarea id="category-description" v-model="newCategory.description" class="form-control mb-3" rows="2" />
              <label class="form-label" for="category-order">Sort order</label><input id="category-order" v-model.number="newCategory.sort_order" class="form-control mb-3" type="number" min="0">
              <label class="small mb-3"><input v-model="newCategory.is_active" class="form-check-input me-1" type="checkbox"> Active</label>
              <button class="btn btn-brand d-block" type="submit">Create category</button>
            </form>
          </div>
          <div class="col-lg-8">
            <div class="content-card p-3 p-lg-4 table-responsive">
              <h2 class="h5">Categories</h2>
              <table class="table align-middle mb-0">
                <thead><tr><th>Name</th><th>Slug</th><th>Tools</th><th>Status</th><th /></tr></thead>
                <tbody><tr v-for="category in categories" :key="category.id"><td>{{ category.name }}</td><td class="small">{{ category.slug }}</td><td>{{ category.tools_count ?? 0 }}</td><td>{{ category.is_active ? 'Active' : 'Inactive' }}</td><td class="text-end"><button class="subtle-btn" type="button" @click="toggleCategory(category)">{{ category.is_active ? 'Deactivate' : 'Activate' }}</button></td></tr></tbody>
              </table>
            </div>
          </div>
        </div>
      </template>

      <template v-else-if="activeTab === 'usage'">
        <section class="content-card p-3 p-lg-4">
          <h2 class="h5">Recent usage events <span class="text-secondary fw-normal small">(up to 1,000 in the last 30 days)</span></h2>
          <div class="table-responsive mt-3">
            <table class="table align-middle mb-0">
              <thead><tr><th>Tool</th><th>Event</th><th>Country</th><th>Device</th><th>Date</th></tr></thead>
              <tbody><tr v-for="(event, index) in usageEvents" :key="index"><td>{{ usageToolName(event) }}</td><td>{{ event.event_type }}</td><td>{{ event.country_code ?? '—' }}</td><td>{{ event.device_category ?? '—' }}</td><td>{{ event.occurred_at }}</td></tr></tbody>
            </table>
          </div>
          <p v-if="!usageEvents.length" class="text-secondary small mb-0">No usage events have been recorded yet.</p>
        </section>
      </template>

      <template v-else>
        <form class="content-card p-4" style="max-width:640px" @submit.prevent="saveSettings">
          <h2 class="h5 mb-3">Public site settings</h2>
          <label class="form-label" for="setting-site-name">Site name</label><input id="setting-site-name" v-model="siteSettings.site_name" class="form-control mb-3">
          <label class="form-label" for="setting-contact-url">Contact URL</label><input id="setting-contact-url" v-model="siteSettings.contact_url" class="form-control mb-3" type="url">
          <label class="form-label" for="setting-analytics">Analytics enabled</label><select id="setting-analytics" v-model="siteSettings.analytics_enabled" class="form-select mb-3"><option :value="false">No</option><option :value="true">Yes</option></select>
          <p class="notice">Tool inputs and outputs must never be collected by analytics. Analytics settings do not automatically install a tracking script.</p>
          <button class="btn btn-brand" type="submit">Save settings</button>
        </form>
      </template>
    </template>
  </div>
</template>
