<script setup>
defineProps({
  toast: { type: Object, default: null },
})

defineEmits(['action', 'close'])
</script>

<template>
  <Transition name="toast">
    <div v-if="toast" :key="toast.id" class="toast" :class="`toast--${toast.tone}`">
      <span class="toast-message">{{ toast.message }}</span>
      <button v-if="toast.actionText" class="toast-action" @click="$emit('action')">
        {{ toast.actionText }}
      </button>
      <button class="toast-close" title="关闭" @click="$emit('close')">✕</button>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: 22px;
  z-index: 260;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 32px);
  padding: 10px 12px 10px 18px;
  border-radius: var(--r-pill);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text-inverse);
  background: rgba(15, 23, 42, 0.92);
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(8px);
}

.toast--success {
  background: rgba(16, 185, 129, 0.95);
}

.toast--warn {
  background: rgba(245, 158, 11, 0.95);
}

.toast-message {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.toast-action {
  flex-shrink: 0;
  padding: 3px 11px;
  border-radius: var(--r-pill);
  font-size: 11.5px;
  font-weight: 700;
  color: rgba(15, 23, 42, 0.95);
  background: #fff;
  transition: transform var(--dur-fast) var(--ease-out);
}

.toast-action:hover {
  transform: scale(1.05);
}

.toast-close {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  font-size: 10px;
  opacity: 0.65;
  color: currentColor;
  transition: opacity var(--dur-fast) var(--ease-out);
}

.toast-close:hover {
  opacity: 1;
}

.toast-enter-active {
  transition: all var(--dur-slow) var(--ease-spring);
}

.toast-leave-active {
  transition: all var(--dur) var(--ease-out);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(16px) scale(0.94);
}

.toast-enter-to,
.toast-leave-from {
  transform: translateX(-50%) translateY(0) scale(1);
}
</style>
