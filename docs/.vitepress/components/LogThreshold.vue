<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LIBRARIES, isPrinted } from './log-threshold'

const id = ref('python')
const library = computed(() => LIBRARIES.find((l) => l.id === id.value)!)
const threshold = ref(library.value.start)
watch(library, (l) => { threshold.value = l.start })
const rows = computed(() =>
  library.value.levels.map((l) => ({ ...l, on: isPrinted(library.value, l.name, threshold.value) }))
)
const code = computed(() => library.value.code(threshold.value))
</script>

<template>
  <div class="lt">
    <div class="lt-pick">
      <label>Logger
        <select v-model="id"><option v-for="l in LIBRARIES" :key="l.id" :value="l.id">{{ l.label }}</option></select>
      </label>
      <label>Level you set
        <select v-model="threshold">
          <option v-for="l in library.levels" :key="l.name" :value="l.name">{{ l.name }}{{ l.name === library.start ? ' (default)' : '' }}</option>
        </select>
      </label>
    </div>
    <ul aria-live="polite">
      <li v-for="r in rows" :key="r.name" :class="{ off: !r.on }">
        <code>{{ r.name }}</code><span>{{ r.value }}</span><b>{{ r.on ? 'printed' : 'dropped' }}</b>
      </li>
    </ul>
    <p>{{ library.note }} Here a {{ library.up ? 'higher' : 'lower' }} number is more severe.</p>
    <p class="lt-lang">{{ library.lang }}</p>
    <pre><code>{{ code }}</code></pre>
  </div>
</template>

<style scoped>
.lt { margin: 24px 0; padding: 20px; border: 1px solid var(--vp-c-divider); border-radius: 12px; }
.lt-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lt label { min-width: 0; font-size: 14px; font-weight: 600; }
.lt select { display: block; width: 100%; min-height: 44px; margin-top: 6px; padding: 0 10px; border: 1px solid var(--vp-c-border); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-1); font-size: 16px; font-weight: 400; appearance: auto; }
.lt select:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.lt ul { margin: 18px 0 0; padding: 0; list-style: none; }
.lt li { display: grid; grid-template-columns: 1fr 56px 72px; align-items: center; margin: 0; padding: 7px 0; border-bottom: 1px solid var(--vp-c-divider); font-size: 15px; }
.lt li code { padding: 0; background: none; color: var(--vp-c-text-1); font-size: 14px; }
.lt li span { color: var(--vp-c-text-2); font-variant-numeric: tabular-nums; }
.lt li b { color: var(--vp-c-brand-1); font-weight: 600; text-align: right; }
.lt li.off code { color: var(--vp-c-text-2); text-decoration: line-through; }
.lt li.off b { color: var(--vp-c-text-2); font-weight: 400; }
.lt p { margin: 14px 0 0; font-size: 15px; line-height: 1.6; }
.lt .lt-lang { font-size: 13px; color: var(--vp-c-text-2); }
.lt pre { margin: 6px 0 0; padding: 14px 16px; overflow-x: auto; border-radius: 8px; background: var(--vp-code-block-bg); font-size: 13px; line-height: 1.6; }
.lt pre code { padding: 0; background: none; }
@media (max-width: 480px) { .lt { padding: 14px; } .lt-pick { grid-template-columns: 1fr; } }
</style>
