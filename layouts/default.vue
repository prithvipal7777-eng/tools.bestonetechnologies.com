<script setup lang="ts">
const route = useRoute()
const isToolPage = computed(() => Boolean(route.params.slug))
</script>

<template>
  <div class="d-flex flex-column min-vh-100" :class="{ 'tool-layout': isToolPage }">
    <SiteHeader />
    <main class="page-shell flex-grow-1" :class="{ 'tool-page-shell': isToolPage }">
      <slot />
    </main>
    <template v-if="!isToolPage">
      <AdSenseUnit slot="9615604290" />
      <SiteFooter />
    </template>
  </div>
</template>
