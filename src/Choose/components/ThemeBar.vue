<script setup>
import { THEMES } from '../constants'

defineProps({
  active: { type: String, required: true },
})

defineEmits(['select', 'close'])
</script>

<template>
  <section class="theme-bar ui-panel">
    <header class="theme-head">
      <div>
        <span class="theme-title">界面风格</span>
        <span class="theme-sub">点一下就换，选择会被记住</span>
      </div>
      <button class="ui-icon-btn theme-close" title="收起" @click="$emit('close')">✕</button>
    </header>

    <div class="theme-track">
      <button
        v-for="theme in THEMES"
        :key="theme.key"
        class="theme-card"
        :class="{ 'is-active': active === theme.key }"
        @click="$emit('select', theme.key)"
      >
        <span class="theme-swatch" :style="{ background: theme.swatch }">
          <span
            v-for="dot in theme.dots"
            :key="dot"
            class="theme-dot"
            :style="{ background: dot }"
          ></span>
        </span>
        <span class="theme-name">{{ theme.label }}</span>
        <span class="theme-desc">{{ theme.desc }}</span>
        <span v-if="active === theme.key" class="theme-check">✓</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.theme-bar {
  margin: 0 18px 12px;
  padding: 14px 16px;
  animation: ui-fade-up var(--dur-slow) var(--ease-out);
}

.theme-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 11px;
}

.theme-title {
  display: block;
  font-size: 14px;
  font-weight: 800;
  color: var(--c-text);
}

.theme-sub {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--c-text-3);
}

.theme-close {
  width: 28px;
  height: 28px;
  font-size: 12px;
  flex-shrink: 0;
}

.theme-track {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 3px;
  scrollbar-width: none;
}

.theme-track::-webkit-scrollbar {
  display: none;
}

.theme-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  flex: 1 0 92px;
  padding: 9px;
  border-radius: var(--r-sm);
  border: 1.5px solid var(--c-border);
  background: var(--c-surface-2);
  transition: all var(--dur) var(--ease-out);
}

.theme-card:hover {
  transform: translateY(-2px);
  border-color: var(--c-primary);
  box-shadow: var(--shadow-sm);
}

.theme-card.is-active {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
  box-shadow: 0 0 0 3px var(--c-primary-soft);
}

.theme-swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 100%;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--c-border);
}

.theme-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.18);
}

.theme-name {
  font-size: 12px;
  font-weight: 800;
  color: var(--c-text);
}

.theme-desc {
  font-size: 10px;
  color: var(--c-text-3);
}

.theme-check {
  position: absolute;
  top: 6px;
  right: 7px;
  display: grid;
  place-items: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  font-size: 9px;
  font-weight: 800;
  color: #fff;
  background: var(--c-primary);
}
</style>
