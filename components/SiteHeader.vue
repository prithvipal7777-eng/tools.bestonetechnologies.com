<script setup lang="ts">
import { tools } from '~/data/tools'

const route = useRoute()
const query = ref('')
const searchOpen = ref(false)
const theme = useState<'light' | 'dark'>('site-theme', () => 'light')
const matches = computed(() => {
  const term = query.value.trim().toLowerCase()
  return term ? tools.filter(tool => `${tool.name} ${tool.category} ${tool.keywords.join(' ')}`.toLowerCase().includes(term)).slice(0, 5) : []
})

const submitSearch = async () => {
  const value = query.value.trim()
  if (!value) {
    await navigateTo('/tools')
    return
  }
  const exact = matches.value[0]
  if (exact && exact.name.toLowerCase() === value.toLowerCase()) {
    await navigateTo(`/${exact.slug}`)
    return
  }
  await navigateTo({ path: '/tools', query: { q: value } })
  searchOpen.value = false
}

const toggleTheme = () => {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
}

watch(theme, (value) => {
  if (import.meta.client) {
    document.body.classList.toggle('theme-dark', value === 'dark')
    localStorage.setItem('bestone-theme', value)
  }
})

onMounted(() => {
  const saved = localStorage.getItem('bestone-theme')
  if (saved === 'dark' || saved === 'light') theme.value = saved
  document.body.classList.toggle('theme-dark', theme.value === 'dark')
})

watch(() => route.fullPath, () => {
  searchOpen.value = false
})
</script>

<template>
  <header class="site-header sticky-top">
    <nav class="container py-3 d-flex align-items-center gap-3 gap-lg-4" aria-label="Main navigation">
      <NuxtLink to="/" class="d-flex align-items-center gap-2 flex-shrink-0" aria-label="BestOne Technologies Developer Tools home">
        <img class="brand-logo" src="/images/bestone-technologies-logo.png" alt="" aria-hidden="true">
        <span class="brand-name d-none d-sm-inline">BestOne <span class="text-secondary fw-normal">Tools</span></span>
      </NuxtLink>
      <div class="d-none d-md-flex align-items-center gap-3 ms-2">
        <NuxtLink to="/" class="nav-link">Home</NuxtLink>
        <NuxtLink to="/tools" class="nav-link">All tools</NuxtLink>
      </div>
      <NuxtLink to="/tools" class="nav-link d-md-none">Tools</NuxtLink>
      <form class="header-search ms-auto" role="search" @submit.prevent="submitSearch">
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input
          v-model="query"
          class="form-control"
          type="search"
          placeholder="Search developer tools"
          aria-label="Search tools"
          @focus="searchOpen = true"
          @input="searchOpen = true"
          @keydown.escape="searchOpen = false"
        >
        <div v-if="searchOpen && matches.length" class="position-absolute bg-white border rounded-3 shadow-sm mt-2 w-100 overflow-hidden" style="z-index: 20">
          <NuxtLink
            v-for="tool in matches"
            :key="tool.slug"
            :to="`/${tool.slug}`"
            class="d-flex align-items-center gap-2 px-3 py-2 small text-decoration-none text-dark border-bottom"
            @click="searchOpen = false"
          >
            <span class="tool-icon flex-shrink-0" style="width:30px;height:30px;font-size:12px">{{ tool.icon }}</span>
            <span>{{ tool.name }}</span>
          </NuxtLink>
        </div>
      </form>
      <button class="btn btn-sm btn-outline-secondary rounded-3" type="button" :aria-label="theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'" @click="toggleTheme">
        <span aria-hidden="true">{{ theme === 'light' ? '◐' : '☼' }}</span>
      </button>
    </nav>
  </header>
</template>
