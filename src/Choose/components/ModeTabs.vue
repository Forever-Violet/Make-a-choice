<script setup>
import { computed } from 'vue'
import { MODES } from '../constants'

const props = defineProps({
  active: { type: String, required: true },
  disabled: { type: Boolean, default: false },
})

defineEmits(['update:active'])

const activeMode = computed(() => MODES.find((mode) => mode.key === props.active) || MODES[0])
</script>

<template>
  <div class="mode-bar">
    <nav class="mode-tabs" role="tablist">
      <button
        v-for="(mode, index) in MODES"
        :key="mode.key"
        class="mode-tab"
        :class="{ 'is-active': active === mode.key }"
        role="tab"
        :aria-selected="active === mode.key"
        :disabled="disabled"
        @click="$emit('update:active', mode.key)"
      >
        <span class="mode-tab-index">{{ index + 1 }}</span>
        <span class="mode-tab-icon">{{ mode.icon }}</span>
        <span class="mode-tab-label">{{ mode.label }}</span>
      </button>
    </nav>
    <p class="mode-desc">{{ activeMode.desc }}</p>
  </div>
</template>

<style scoped>
.mode-bar {
  padding: 0 18px 12px;
}

.mode-tabs {
  display: flex;
  gap: 6px;
  padding: 5px;
  border-radius: var(--r-pill);
  background: var(--c-surface-3);
  border: 1px solid var(--c-border);
  overflow-x: auto;
  scrollbar-width: none;
}

.mode-tabs::-webkit-scrollbar {
  display: none;
}

.mode-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 15px;
  border-radius: var(--r-pill);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text-2);
  white-space: nowrap;
  flex: 1 0 auto;
  justify-content: center;
  transition: all var(--dur) var(--ease-out);
}

.mode-tab-index {
  display: grid;
  place-items: center;
  width: 15px;
  height: 15px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
  background: var(--c-surface);
  color: var(--c-text-3);
  transition: all var(--dur) var(--ease-out);
}

.mode-tab-icon {
  font-size: 15px;
  line-height: 1;
}

.mode-tab:hover:not(.is-active):not(:disabled) {
  color: var(--c-text);
  background: var(--c-glass);
}

.mode-tab.is-active {
  color: #fff;
  background: var(--grad-primary);
  box-shadow: var(--shadow-glow);
}

.mode-tab.is-active .mode-tab-index {
  background: rgba(255, 255, 255, 0.28);
  color: #fff;
}

.mode-tab:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.mode-desc {
  margin: 9px 4px 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--c-text-3);
  animation: ui-fade-up var(--dur-slow) var(--ease-out);
}
</style>
