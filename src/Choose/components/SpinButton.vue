<script setup>
defineProps({
  label: { type: String, required: true },
  icon: { type: String, default: '🎯' },
  busy: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  hint: { type: String, default: '' },
})

defineEmits(['click'])
</script>

<template>
  <div class="spin-action">
    <button
      class="spin-btn"
      :class="{ 'is-busy': busy }"
      :disabled="disabled || busy"
      @click="$emit('click')"
    >
      <span class="spin-btn-icon">{{ busy ? '⏳' : icon }}</span>
      <span class="spin-btn-label">{{ label }}</span>
      <span class="spin-btn-sheen" aria-hidden="true"></span>
    </button>
    <p v-if="hint" class="spin-hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.spin-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}

.spin-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 13px 46px;
  border-radius: var(--r-pill);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.3px;
  color: #fff;
  background: var(--grad-primary);
  box-shadow: var(--shadow-glow);
  overflow: hidden;
  transition:
    transform var(--dur) var(--ease-out),
    box-shadow var(--dur) var(--ease-out),
    filter var(--dur) var(--ease-out);
}

.spin-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 14px 34px rgba(59, 130, 246, 0.42);
}

.spin-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.97);
}

.spin-btn:disabled {
  cursor: not-allowed;
  filter: grayscale(0.75);
  opacity: 0.7;
  box-shadow: none;
}

.spin-btn.is-busy {
  cursor: progress;
}

.spin-btn-icon {
  font-size: 17px;
  line-height: 1;
}

.spin-btn-label {
  position: relative;
  z-index: 1;
}

/* 掠过的高光，让按钮在待机时也显得"活的" */
.spin-btn-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.42) 50%, transparent 70%);
  transform: translateX(-120%);
  animation: sheen 3.6s var(--ease-out) infinite;
}

.spin-btn:disabled .spin-btn-sheen {
  animation: none;
}

@keyframes sheen {
  0% {
    transform: translateX(-120%);
  }
  55%,
  100% {
    transform: translateX(120%);
  }
}

.spin-hint {
  margin: 0;
  font-size: 11px;
  color: var(--c-text-3);
  font-variant-numeric: tabular-nums;
}
</style>
