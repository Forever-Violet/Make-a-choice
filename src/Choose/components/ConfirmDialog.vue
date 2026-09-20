<script setup>
defineProps({
  state: { type: Object, default: null },
})

defineEmits(['confirm', 'cancel'])
</script>

<template>
  <Transition name="confirm">
    <div v-if="state" class="overlay" @click.self="$emit('cancel')">
      <div class="dialog" :class="`dialog--${state.tone}`">
        <span class="dialog-icon">{{ state.tone === 'danger' ? '⚠️' : '❓' }}</span>
        <h3 class="dialog-title">{{ state.title }}</h3>
        <p v-if="state.message" class="dialog-message">{{ state.message }}</p>
        <div class="dialog-actions">
          <button class="ui-btn ui-btn--ghost" @click="$emit('cancel')">{{ state.cancelText }}</button>
          <button
            class="ui-btn"
            :class="state.tone === 'danger' ? 'ui-btn--danger-solid' : 'ui-btn--primary'"
            @click="$emit('confirm')"
          >
            {{ state.confirmText }}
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
  z-index: 240;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(3px);
}

.dialog {
  width: 100%;
  max-width: 320px;
  padding: 22px 20px 18px;
  text-align: center;
  border-radius: var(--r-lg);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
}

.dialog-icon {
  display: block;
  font-size: 30px;
  line-height: 1;
  animation: ui-pop-in 0.4s var(--ease-spring);
}

.dialog-title {
  margin: 12px 0 0;
  font-size: 15px;
  font-weight: 800;
  color: var(--c-text);
}

.dialog-message {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--c-text-2);
}

.dialog-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 18px;
}

.ui-btn--danger-solid {
  background: var(--c-danger);
  color: #fff;
  box-shadow: 0 8px 22px rgba(244, 63, 94, 0.32);
}

.ui-btn--danger-solid:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.confirm-enter-active,
.confirm-leave-active {
  transition: opacity var(--dur) var(--ease-out);
}

.confirm-enter-active .dialog {
  transition: transform var(--dur-slow) var(--ease-spring);
}

.confirm-enter-from,
.confirm-leave-to {
  opacity: 0;
}

.confirm-enter-from .dialog {
  transform: scale(0.92) translateY(8px);
}
</style>
