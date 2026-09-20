<script setup>
import { computed, ref } from 'vue'
import { MAX_OPTIONS, getPalette } from '../constants'

const props = defineProps({
  templateName: { type: String, default: '' },
  stats: { type: Array, required: true },
  canAdd: { type: Boolean, default: true },
})

const emit = defineEmits(['add', 'add-bulk', 'reset-counts', 'clear-options', 'edit', 'remove', 'close'])

const draft = ref('')
const bulkMode = ref(false)
const bulkDraft = ref('')

const totalCount = computed(() => props.stats.reduce((sum, item) => sum + item.count, 0))

const placeholder = computed(() =>
  props.canAdd ? '添加新选项，回车即可' : `每个模板最多 ${MAX_OPTIONS} 个选项`,
)

function submit() {
  const text = draft.value.trim()
  if (!text) return
  emit('add', text)
  draft.value = ''
}

function submitBulk() {
  const text = bulkDraft.value.trim()
  if (!text) return
  emit('add-bulk', text)
  bulkDraft.value = ''
  bulkMode.value = false
}

function rankStyle(index) {
  const [light, dark] = getPalette(index)
  return { background: `linear-gradient(140deg, ${light}, ${dark})` }
}

function barStyle(index) {
  const [light, dark] = getPalette(index)
  return { background: `linear-gradient(90deg, ${light}, ${dark})` }
}
</script>

<template>
  <section class="stats ui-panel">
    <header class="stats-head">
      <div class="stats-title">
        <span class="stats-name">{{ templateName || '统计' }}</span>
        <span class="stats-meta">
          {{ stats.length }} 个选项 · 已抽 {{ totalCount }} 次
        </span>
      </div>
      <div class="stats-head-actions">
        <button class="ui-btn ui-btn--ghost stats-mini" @click="emit('reset-counts')">
          🔄 重置次数
        </button>
        <button
          class="ui-btn ui-btn--danger stats-mini"
          :disabled="!stats.length"
          @click="emit('clear-options')"
        >
          清空选项
        </button>
        <button class="ui-icon-btn stats-close" title="收起面板" @click="emit('close')">✕</button>
      </div>
    </header>

    <p class="stats-tips">
      单击铅笔可编辑文字与权重 · 权重越高被抽中的概率越大 · 概率列即真实命中率
    </p>

    <div v-if="stats.length" class="stats-list">
      <div v-for="item in stats" :key="item.id || item.index" class="stats-row">
        <span class="stats-rank" :style="rankStyle(item.index)">{{ item.index + 1 }}</span>

        <button class="stats-label" :title="item.text" @click="emit('edit', item.index)">
          {{ item.text }}
        </button>

        <span v-if="item.weight > 1" class="stats-weight" :title="`权重 ${item.weight}`">
          ×{{ item.weight }}
        </span>

        <span class="stats-track">
          <span class="stats-fill" :style="{ ...barStyle(item.index), width: `${item.probability * 100}%` }"></span>
        </span>

        <span class="stats-prob" :title="`命中概率 ${(item.probability * 100).toFixed(1)}%`">
          {{ (item.probability * 100).toFixed(0) }}%
        </span>

        <span class="stats-count" :title="`被抽中 ${item.count} 次`">{{ item.count }}</span>

        <button class="stats-icon" title="编辑" @click="emit('edit', item.index)">✏️</button>
        <button class="stats-icon stats-icon--danger" title="删除" @click="emit('remove', item.index)">
          🗑
        </button>
      </div>
    </div>

    <p v-else class="stats-empty">还没有选项，在下面添加吧～</p>

    <div class="stats-add">
      <template v-if="!bulkMode">
        <input
          v-model="draft"
          class="ui-field"
          :placeholder="placeholder"
          :disabled="!canAdd"
          @keyup.enter="submit"
        />
        <button class="ui-btn ui-btn--primary" :disabled="!canAdd || !draft.trim()" @click="submit">
          添加
        </button>
        <button class="ui-btn ui-btn--ghost" :disabled="!canAdd" title="批量粘贴" @click="bulkMode = true">
          批量
        </button>
      </template>
      <template v-else>
        <textarea
          v-model="bulkDraft"
          class="ui-field stats-textarea"
          rows="3"
          placeholder="每行一个选项，也支持用逗号、顿号分隔"
        ></textarea>
        <div class="stats-add-col">
          <button class="ui-btn ui-btn--primary" :disabled="!bulkDraft.trim()" @click="submitBulk">
            导入
          </button>
          <button class="ui-btn ui-btn--ghost" @click="bulkMode = false">取消</button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.stats {
  margin: 0 18px 12px;
  padding: 14px 16px;
  animation: ui-fade-up var(--dur-slow) var(--ease-out);
}

.stats-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.stats-title {
  min-width: 0;
}

.stats-name {
  display: block;
  font-size: 14px;
  font-weight: 800;
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-meta {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--c-text-3);
  font-variant-numeric: tabular-nums;
}

.stats-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.stats-mini {
  padding: 5px 11px;
  font-size: 11px;
  font-weight: 600;
}

.stats-close {
  width: 28px;
  height: 28px;
  font-size: 12px;
}

.stats-tips {
  margin: 10px 0 8px;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--c-text-3);
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-height: 268px;
  overflow-y: auto;
  padding-right: 2px;
}

.stats-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 5px;
  border-radius: var(--r-xs);
  transition: background var(--dur-fast) var(--ease-out);
}

.stats-row:hover {
  background: var(--c-surface-2);
}

.stats-rank {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  flex-shrink: 0;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 800;
  color: #fff;
  box-shadow: var(--shadow-xs);
}

.stats-label {
  flex: 0 0 84px;
  max-width: 84px;
  text-align: left;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--dur-fast) var(--ease-out);
}

.stats-label:hover {
  color: var(--c-primary-ink);
}

.stats-weight {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: var(--r-pill);
  font-size: 9.5px;
  font-weight: 800;
  color: var(--c-violet);
  background: rgba(139, 92, 246, 0.12);
}

.stats-track {
  flex: 1;
  min-width: 28px;
  height: 6px;
  border-radius: var(--r-pill);
  background: var(--c-surface-3);
  overflow: hidden;
}

.stats-fill {
  display: block;
  height: 100%;
  border-radius: var(--r-pill);
  transition: width var(--dur-slow) var(--ease-out);
}

.stats-prob {
  flex: 0 0 32px;
  text-align: right;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--c-primary-ink);
  font-variant-numeric: tabular-nums;
}

.stats-count {
  flex: 0 0 26px;
  text-align: right;
  font-size: 11px;
  color: var(--c-text-2);
  font-variant-numeric: tabular-nums;
}

.stats-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  font-size: 11px;
  opacity: 0.55;
  transition: all var(--dur-fast) var(--ease-out);
}

.stats-icon:hover {
  opacity: 1;
  background: var(--c-primary-soft);
}

.stats-icon--danger:hover {
  background: var(--c-danger-soft);
}

.stats-empty {
  margin: 16px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-text-3);
}

.stats-add {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-top: 12px;
}

.stats-add .ui-btn {
  padding: 9px 15px;
  flex-shrink: 0;
}

.stats-textarea {
  resize: vertical;
  line-height: 1.5;
}

.stats-add-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}
</style>
