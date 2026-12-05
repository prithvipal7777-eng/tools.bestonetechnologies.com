<script setup lang="ts">
useHead({
  title: 'Free Online Developer Tools',
  meta: [
    { name: 'description', content: 'Free online developer tools: JSON formatter and validator, regex tester, JWT decoder, Base64, SQL, XML, timestamps, UUIDs, passwords, and text diffs. Fast, private, and browser-based.' },
    { property: 'og:title', content: 'BestOne Developer Tools' },
    { property: 'og:description', content: 'Free developer utilities that run privately in your browser.' }
  ],
  link: [{ rel: 'canonical', href: 'https://tools.bestonetechnologies.com/' }],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'BestOne Developer Tools',
      url: 'https://tools.bestonetechnologies.com/',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://tools.bestonetechnologies.com/tools?q={search_term_string}',
        'query-input': 'required name=search_term_string'
      }
    })
  }]
})

const searchTerm = ref('')
const activeCategory = ref('All tools')
const { publicTools, publicCategories } = usePublicTools()
const popularTools = computed(() => {
  const featured = publicTools.value.filter(tool => tool.isFeatured)
  return featured.length ? featured : publicTools.value.filter(tool => ['json-formatter', 'json-validator', 'regex-tester', 'jwt-decoder', 'base64-encoder-decoder', 'sql-formatter'].includes(tool.slug))
})
const visibleTools = computed(() => {
  let list = activeCategory.value === 'All tools' ? popularTools.value : publicTools.value.filter(tool => tool.category === activeCategory.value)
  const term = searchTerm.value.trim().toLowerCase()
  if (term) list = publicTools.value.filter(tool => `${tool.name} ${tool.description} ${tool.category} ${tool.keywords.join(' ')}`.toLowerCase().includes(term))
  return list
})
</script>

<template>
  <div class="container py-4 py-lg-5">
    <section class="hero p-4 p-md-5">
      <div class="hero-inner py-3 py-lg-4">
        <div class="eyebrow mb-3">A better toolkit for your workflow</div>
        <h1 class="mb-3">Small tools.<br>Big momentum.</h1>
        <p class="mb-4">The everyday developer utilities you need — fast, thoughtfully made, and private by default.</p>
        <form class="hero-search mb-4" role="search" @submit.prevent="$router.push(searchTerm.trim() ? { path: '/tools', query: { q: searchTerm.trim() } } : '/tools')">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input v-model="searchTerm" class="form-control" type="search" placeholder="What are you looking for?" aria-label="Search all tools">
          <button type="submit" class="btn btn-brand px-3">Find a tool</button>
        </form>
        <div class="d-flex flex-wrap gap-2">
          <span class="trust-chip">✓ Free to use</span>
          <span class="trust-chip">⌁ Runs in your browser</span>
          <span class="trust-chip">⚡ No sign-up needed</span>
        </div>
      </div>
    </section>

    <section class="py-5">
      <div class="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-3">
        <div>
          <h2 class="section-title mb-1">Tools for your day-to-day</h2>
          <p class="section-subtitle mb-0">Quick answers to common developer tasks, without leaving your browser.</p>
        </div>
        <NuxtLink to="/tools" class="arrow-link">Browse all {{ publicTools.length }} tools <span aria-hidden="true">→</span></NuxtLink>
      </div>
      <div class="d-flex flex-wrap gap-2 mb-4">
        <button
          v-for="category in publicCategories"
          :key="category"
          type="button"
          class="category-pill"
          :class="{ active: activeCategory === category }"
          @click="activeCategory = category"
        >{{ category }}</button>
      </div>
      <div v-if="visibleTools.length" class="row g-3">
        <div v-for="tool in visibleTools" :key="tool.slug" class="col-sm-6 col-lg-4">
          <ToolCard :tool="tool" />
        </div>
      </div>
      <div v-else class="feature-panel p-4 text-center text-secondary">No tools match that search. Try another keyword.</div>
    </section>

    <section id="popular-tools" class="feature-panel p-4 p-lg-5">
      <div class="row align-items-center g-4">
        <div class="col-lg-7">
          <div class="eyebrow mb-2">Private by default</div>
          <h2 class="section-title mb-2">Your work stays yours.</h2>
          <p class="section-subtitle mb-0" style="max-width:600px;line-height:1.8">These utilities process your input right in your browser. We don’t upload your JSON, tokens, passwords, SQL, or other tool content to our servers.</p>
        </div>
        <div class="col-lg-5">
          <div class="row g-3">
            <div class="col-6"><div class="d-flex gap-2"><span class="feature-icon">◉</span><div><strong class="small d-block">Local processing</strong><span class="text-secondary small">Your data stays on device</span></div></div></div>
            <div class="col-6"><div class="d-flex gap-2"><span class="feature-icon">⌁</span><div><strong class="small d-block">No account needed</strong><span class="text-secondary small">Open a tool and get to work</span></div></div></div>
            <div class="col-6"><div class="d-flex gap-2"><span class="feature-icon">⚡</span><div><strong class="small d-block">Instant results</strong><span class="text-secondary small">No unnecessary round trips</span></div></div></div>
            <div class="col-6"><div class="d-flex gap-2"><span class="feature-icon">⌕</span><div><strong class="small d-block">Made for developers</strong><span class="text-secondary small">Clear, simple, useful</span></div></div></div>
          </div>
        </div>
      </div>
    </section>

    <section class="py-5">
      <div class="row g-4">
        <div class="col-md-4"><div class="content-card p-4 h-100"><div class="feature-icon mb-3">01</div><h2 class="h5">Pick a tool</h2><p class="mb-0">Find an everyday utility by name or browse by what you’re working on.</p></div></div>
        <div class="col-md-4"><div class="content-card p-4 h-100"><div class="feature-icon mb-3">02</div><h2 class="h5">Add your input</h2><p class="mb-0">Paste or type locally. Your data is processed right in your browser.</p></div></div>
        <div class="col-md-4"><div class="content-card p-4 h-100"><div class="feature-icon mb-3">03</div><h2 class="h5">Copy and continue</h2><p class="mb-0">Get a clear result, copy it in one click, and get back to building.</p></div></div>
      </div>
    </section>
  </div>
</template>
