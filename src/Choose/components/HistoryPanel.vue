<script setup>
import { computed } from 'vue'
import { getMode } from '../constants'

const props = defineProps({
  entries: { type: Array, required: true },
})

const emit = defineEmits(['close', 'clear', 'remove', 'copy'])

function dayLabel(timestamp) {
  const date = new Date(timestamp)
  const today = new Date()
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const diff = startOfToday - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

  if (diff === 0) return '今天'
  if (diff === 86400000) return '昨天'
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

function timeLabel(timestamp) {
  const date = new Date(timestamp)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 按天分组，保留后端时间倒序 */
const groups = computed(() => {
  const map = new Map()
  for (const entry of props.entries) {
    const label = dayLabel(entry.at)
    if (!map.has(label)) map.set(label, [])
    map.get(label).push(entry)
  }
  return [...map.entries()].map(([label, items]) => ({ label, items }))
})
</script>

<template>
  <section class="history ui-panel">
    <header class="history-head">
      <div>
        <span class="history-title">抽取历史</span>
        <span class="history-meta">共 {{ entries.length }} 条，点条目可复制</span>
      </div>
      <div class="history-actions">
        <button class="ui-btn ui-btn--danger history-mini" :disabled="!entries.length" @click="emit('clear')">
          清空
        </button>
        <button class="ui-icon-btn history-close" title="收起" @click="emit('close')">✕</button>
      </div>
    </header>

    <div v-if="entries.length" class="history-body">
      <div v-for="group in groups" :key="group.label" class="history-group">
        <p class="history-day">{{ group.label }}</p>
        <button
          v-for="entry in group.items"
          :key="entry.id"
          class="history-item"
          :title="`${entry.templateName} · 点击复制`"
          @click="emit('copy', entry)"
        >
          <span class="history-icon">{{ getMode(entry.mode).icon }}</span>
          <span class="history-text">{{ entry.text }}</span>
          <span v-if="entry.rarity" class="history-rarity">{{ entry.rarity }}</span>
          <span class="history-template">{{ entry.templateName }}</span>
          <span class="history-time">{{ timeLabel(entry.at) }}</span>
          <span class="history-remove" title="删除这条" @click.stop="emit('remove', entry.id)">✕</span>
        </button>
      </div>
    </div>

    <p v-else class="history-empty">还没有抽取记录，随便转一次就有了</p>
  </section>
</template>

<style scoped>
.history {
  margin: 0 18px 12px;
  padding: 14px 16px;
  animation: ui-fade-up var(--dur-slow) var(--ease-out);
}

.history-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.history-title {
  display: block;
  font-size: 14px;
  font-weight: 800;
  color: var(--c-text);
}

.history-meta {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--c-text-3);
}

.history-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.history-mini {
  padding: 5px 11px;
  font-size: 11px;
  font-weight: 600;
}

.history-close {
  width: 28px;
  height: 28px;
  font-size: 12px;
}

.history-body {
  max-height: 258px;
  margin-top: 10px;
  overflow-y: auto;
  padding-right: 2px;
}

.history-day {
  margin: 10px 0 4px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
  color: var(--c-text-3);
}

.history-group:first-child .history-day {
  margin-top: 0;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 7px 8px;
  border-radius: var(--r-xs);
  text-align: left;
  transition: background var(--dur-fast) var(--ease-out);
}

.history-item:hover {
  background: var(--c-surface-2);
}

.history-icon {
  flex-shrink: 0;
  font-size: 13px;
}

.history-text {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-rarity {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: var(--r-pill);
  font-size: 9.5px;
  font-weight: 700;
  color: var(--c-violet);
  background: rgba(139, 92, 246, 0.12);
}

.history-template {
  flex-shrink: 0;
  max-width: 76px;
  font-size: 10.5px;
  color: var(--c-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-time {
  flex-shrink: 0;
  font-size: 10.5px;
  color: var(--c-text-3);
  font-variant-numeric: tabular-nums;
}

.history-remove {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  font-size: 9px;
  color: var(--c-text-3);
  opacity: 0;
  transition: all var(--dur-fast) var(--ease-out);
}

.history-item:hover .history-remove {
  opacity: 1;
}

.history-remove:hover {
  background: var(--c-danger);
  color: #fff;
}

.history-empty {
  margin: 18px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-text-3);
}
</style>
