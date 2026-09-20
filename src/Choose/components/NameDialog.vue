<script setup>
import { nextTick, ref, watch } from 'vue'

const props = defineProps({
  state: { type: Object, default: null },
})

const emit = defineEmits(['save', 'close'])

const draft = ref('')
const inputRef = ref(null)

watch(
  () => props.state,
  async (value) => {
    if (!value) return
    draft.value = value.initial || ''
    await nextTick()
    inputRef.value?.focus()
    inputRef.value?.select()
  },
)

function save() {
  const name = draft.value.trim()
  if (!name) return
  emit('save', name)
}
</script>

<template>
  <Transition name="dialog">
    <div v-if="state" class="overlay" @click.self="emit('close')">
      <div class="dialog">
        <h3 class="dialog-title">{{ state.title }}</h3>
        <input
          ref="inputRef"
          v-model="draft"
          class="ui-field"
          maxlength="20"
          :placeholder="state.placeholder"
          @keyup.enter="save"
          @keyup.escape="emit('close')"
        />
        <div class="dialog-actions">
          <button class="ui-btn ui-btn--ghost" @click="emit('close')">取消</button>
          <button class="ui-btn ui-btn--primary" :disabled="!draft.trim()" @click="save">
            {{ state.confirmText || '确定' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 230;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(3px);
}

.dialog {
  width: 100%;
  max-width: 320px;
  padding: 20px;
  border-radius: var(--r-lg);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
}

.dialog-title {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 800;
  color: var(--c-text);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}

.dialog-enter-active,
.dialog-leave-active {
  transition: opacity var(--dur) var(--ease-out);
}

.dialog-enter-active .dialog {
  transition: transform var(--dur-slow) var(--ease-spring);
}

.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
}

.dialog-enter-from .dialog {
  transform: scale(0.92) translateY(8px);
}
</style>
