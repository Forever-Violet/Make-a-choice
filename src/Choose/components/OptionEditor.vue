<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { MAX_WEIGHT, MIN_WEIGHT } from '../constants'

const props = defineProps({
  option: { type: Object, default: null },
  totalWeight: { type: Number, default: 1 },
})

const emit = defineEmits(['save', 'close'])

const text = ref('')
const weight = ref(1)
const inputRef = ref(null)

const visible = computed(() => !!props.option)

const probability = computed(() => {
  const others = Math.max(0, props.totalWeight - (props.option?.weight || 0))
  const total = others + weight.value
  return total > 0 ? weight.value / total : 0
})

watch(
  () => props.option,
  async (value) => {
    if (!value) return
    text.value = value.text
    weight.value = value.weight || 1
    await nextTick()
    inputRef.value?.focus()
    inputRef.value?.select()
  },
)

function save() {
  const trimmed = text.value.trim()
  if (!trimmed) return
  emit('save', { text: trimmed, weight: weight.value })
}

function step(delta) {
  weight.value = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, weight.value + delta))
}
</script>

<template>
  <Transition name="modal">
    <div v-if="visible" class="overlay" @click.self="emit('close')">
      <div class="editor">
        <h3 class="editor-title">编辑选项</h3>

        <label class="editor-label">名称</label>
        <input ref="inputRef" v-model="text" class="ui-field" maxlength="30" @keyup.enter="save" @keyup.escape="emit('close')" />

        <div class="editor-label-row">
          <label class="editor-label">权重</label>
          <span class="editor-prob">命中概率约 {{ (probability * 100).toFixed(1) }}%</span>
        </div>

        <div class="editor-weight">
          <button class="weight-step" :disabled="weight <= MIN_WEIGHT" @click="step(-1)">−</button>
          <input
            v-model.number="weight"
            class="weight-slider"
            type="range"
            :min="MIN_WEIGHT"
            :max="MAX_WEIGHT"
            step="1"
          />
          <button class="weight-step" :disabled="weight >= MAX_WEIGHT" @click="step(1)">＋</button>
          <span class="weight-value">×{{ weight }}</span>
        </div>

        <p class="editor-tip">
          权重只影响被抽中的概率，不影响展示顺序。默认全部为 1，即等概率。
        </p>

        <div class="editor-actions">
          <button class="ui-btn ui-btn--ghost" @click="emit('close')">取消</button>
          <button class="ui-btn ui-btn--primary" :disabled="!text.trim()" @click="save">保存</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 220;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(3px);
}

.editor {
  width: 100%;
  max-width: 340px;
  padding: 20px;
  border-radius: var(--r-lg);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
}

.editor-title {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 800;
  color: var(--c-text);
}

.editor-label {
  display: block;
  margin-bottom: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-text-3);
}

.editor-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 14px;
}

.editor-label-row .editor-label {
  margin-bottom: 6px;
}

.editor-prob {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-primary-ink);
  font-variant-numeric: tabular-nums;
}

.editor-weight {
  display: flex;
  align-items: center;
  gap: 8px;
}

.weight-step {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border-radius: 50%;
  font-size: 15px;
  font-weight: 700;
  color: var(--c-primary-ink);
  background: var(--c-primary-soft);
  transition: all var(--dur-fast) var(--ease-out);
}

.weight-step:hover:not(:disabled) {
  background: var(--c-primary);
  color: #fff;
}

.weight-step:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.weight-slider {
  flex: 1;
  height: 5px;
  appearance: none;
  border-radius: var(--r-pill);
  background: var(--c-surface-3);
  outline: none;
}

.weight-slider::-webkit-slider-thumb {
  appearance: none;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: var(--grad-primary);
  border: 2px solid #fff;
  box-shadow: var(--shadow-sm);
  cursor: pointer;
}

.weight-value {
  flex: 0 0 34px;
  text-align: right;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--c-text);
  font-variant-numeric: tabular-nums;
}

.editor-tip {
  margin: 14px 0 0;
  font-size: 10.5px;
  line-height: 1.55;
  color: var(--c-text-3);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity var(--dur) var(--ease-out);
}

.modal-enter-active .editor,
.modal-leave-active .editor {
  transition: transform var(--dur-slow) var(--ease-spring);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .editor,
.modal-leave-to .editor {
  transform: scale(0.92) translateY(8px);
}
</style>
