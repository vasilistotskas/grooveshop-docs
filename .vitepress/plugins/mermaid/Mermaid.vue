<script setup lang="ts">
import { onMounted, ref, useId, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps<{ code: string }>()

const { isDark } = useData()
const host = ref<HTMLElement | null>(null)
const baseId = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
let renderCount = 0

async function render() {
  if (!host.value) return
  const { default: mermaid } = await import('mermaid')
  // Mermaid 13 drops a `var()` fontFamily (THEME_VARIABLE_DROPPED) and measures labels with the
  // literal stack, so hand it the theme's resolved font.
  const fontFamily = getComputedStyle(host.value).getPropertyValue('--vp-font-family-base').trim()
  mermaid.initialize({
    startOnLoad: false,
    // v13's `dark` is a new indigo palette; `classic-dark` is v12's `dark`, as `neutral` keeps v12's look.
    theme: isDark.value ? 'classic-dark' : 'neutral',
    securityLevel: 'strict',
    fontFamily,
  })
  // Mermaid requires a fresh element id per render call.
  const { svg } = await mermaid.render(`${baseId}-${renderCount++}`, decodeURIComponent(props.code))
  host.value.innerHTML = svg
}

onMounted(render)
watch(isDark, render)
</script>

<template>
  <div ref="host" class="mermaid-diagram" role="img" />
</template>
