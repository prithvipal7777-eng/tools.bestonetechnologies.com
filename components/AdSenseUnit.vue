<script setup lang="ts">
import { onMounted } from 'vue'

defineProps<{
  slot: string
}>()

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[]
  }
}

onMounted(() => {
  window.adsbygoogle = window.adsbygoogle || []
  window.adsbygoogle.push({})
})
</script>

<template>
  <aside class="adsense-placement" aria-label="Advertisement">
    <ins
      class="adsbygoogle"
      style="display:inline-block;width:320px;height:100px"
      data-ad-client="ca-pub-1111585210271810"
      :data-ad-slot="slot"
    />
  </aside>
</template>
