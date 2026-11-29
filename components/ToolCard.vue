<script setup lang="ts">
import type { ToolInfo } from '~/data/tools'

defineProps<{ tool: ToolInfo }>()
</script>

<template>
  <NuxtLink :to="`/${tool.slug}`" class="tool-card d-block p-3 p-lg-4">
    <div class="d-flex justify-content-between align-items-start mb-3">
      <span class="tool-icon">{{ tool.icon }}</span>
      <span class="arrow-link" aria-hidden="true">↗</span>
    </div>
    <div class="tool-category mb-2">{{ tool.category }}</div>
    <h3 class="mb-2">{{ tool.shortName }}</h3>
    <p class="mb-3">{{ tool.description }}</p>
    <span class="arrow-link">Open tool <span aria-hidden="true">→</span></span>
  </NuxtLink>
</template>
