<script setup lang="ts">
useHead({
  title: 'All Developer Tools',
  meta: [{ name: 'description', content: 'Browse all free BestOne developer tools for JSON validation, regex testing, encoding, SQL, XML, timestamps, passwords, and text.' }],
  link: [{ rel: 'canonical', href: 'https://tools.bestonetechnologies.com/tools' }]
})

const route = useRoute()
const activeCategory = ref('All tools')
const searchTerm = ref(typeof route.query.q === 'string' ? route.query.q : '')
const { publicTools, publicCategories } = usePublicTools()
const visibleTools = computed(() => {
  let list = activeCategory.value === 'All tools' ? publicTools.value : publicTools.value.filter(tool => tool.category === activeCategory.value)
  const term = searchTerm.value.trim().toLowerCase()
  if (term) list = list.filter(tool => `${tool.name} ${tool.description} ${tool.category} ${tool.keywords.join(' ')}`.toLowerCase().includes(term))
  return list
})

watch(() => route.query.q, value => {
  searchTerm.value = typeof value === 'string' ? value : ''
})
</script>

<template>
  <div class="container py-5">
    <div class="mb-4">
      <div class="eyebrow mb-2">The toolbox</div>
      <h1 class="page-title mb-2">All developer tools</h1>
      <p class="section-subtitle mb-0">Useful, browser-based utilities for your everyday work.</p>
    </div>
    <div class="row g-2 align-items-center mb-3">
      <div class="col-md-5">
        <input v-model="searchTerm" class="form-control py-2" type="search" placeholder="Search by name, category, or keyword" aria-label="Filter tools">
      </div>
      <div class="col-md-auto text-secondary small">{{ visibleTools.length }} {{ visibleTools.length === 1 ? 'tool' : 'tools' }}</div>
    </div>
    <div class="d-flex flex-wrap gap-2 mb-4">
      <button v-for="category in publicCategories" :key="category" class="category-pill" :class="{ active: category === activeCategory }" type="button" @click="activeCategory = category">{{ category }}</button>
    </div>
    <div v-if="visibleTools.length" class="row g-3">
      <div v-for="tool in visibleTools" :key="tool.slug" class="col-sm-6 col-lg-4">
        <ToolCard :tool="tool" />
      </div>
    </div>
    <div v-else class="feature-panel p-4 text-center text-secondary">No tools match your search. Try a different keyword or category.</div>
  </div>
</template>
