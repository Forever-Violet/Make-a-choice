<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SpinButton from './SpinButton.vue'
import { MODE_MAP } from '../constants'
import { useWheel } from '../composables/useWheel'
import { useSound } from '../composables/useSound'

const props = defineProps({
  options: { type: Array, required: true },
})

const emit = defineEmits(['finish', 'update:busy'])

/* 转盘边长跟随窗口，小窗口也不会被裁切或压扁 */
const stageSize = ref(300)

function measure() {
  const byWidth = window.innerWidth - 96
  const byHeight = window.innerHeight - 348
  stageSize.value = Math.max(212, Math.min(320, Math.round(Math.min(byWidth, byHeight))))
}

const sound = useSound()
const { canvasRef, spinning, spin, reset, render } = useWheel({
  getOptions: () => props.options,
  onFinish: (index) => emit('finish', index),
  sound,
  size: stageSize,
})

const stageStyle = computed(() => ({
  width: `${stageSize.value}px`,
  height: `${stageSize.value}px`,
  '--hub-size': `${Math.round(stageSize.value * 0.247)}px`,
  '--hub-font': `${(stageSize.value * 0.057).toFixed(1)}px`,
  '--pointer-w': `${Math.round(stageSize.value * 0.1)}px`,
  '--pointer-h': `${Math.round(stageSize.value * 0.1)}px`,
  '--ring-gap': `${Math.round(stageSize.value * 0.027)}px`,
}))

const hint = computed(() =>
  props.options.length < 2
    ? '至少需要 2 个选项'
    : `共 ${props.options.length} 个选项，扇区面积就是命中概率`,
)

watch(spinning, (value) => emit('update:busy', value), { immediate: true })
watch(() => props.options, () => render(), { deep: true })
watch(stageSize, () => render())

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
  render()
})

onBeforeUnmount(() => window.removeEventListener('resize', measure))

defineExpose({ trigger: spin, reset })
</script>

<template>
  <section class="wheel-mode">
    <div class="wheel-stage" :style="stageStyle">
      <span class="wheel-halo" aria-hidden="true"></span>

      <div class="wheel-ring">
        <canvas ref="canvasRef" class="wheel-canvas"></canvas>
      </div>

      <span class="wheel-pointer" :class="{ 'is-spinning': spinning }" aria-hidden="true"></span>

      <button
        class="wheel-hub"
        :class="{ 'is-spinning': spinning }"
        :disabled="spinning || options.length < 2"
        title="开始转动"
        @click="spin"
      >
        {{ spinning ? '…' : 'GO' }}
      </button>
    </div>

    <SpinButton
      :label="spinning ? '转动中…' : MODE_MAP.wheel.action"
      :icon="MODE_MAP.wheel.actionIcon"
      :busy="spinning"
      :disabled="options.length < 2"
      :hint="hint"
      @click="spin"
    />
  </section>
</template>

<style scoped>
.wheel-mode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
}

/* flex: none 是关键：绝不允许布局把自己压扁 */
.wheel-stage {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  aspect-ratio: 1 / 1;
}

.wheel-halo {
  position: absolute;
  inset: -7%;
  border-radius: 50%;
  background: radial-gradient(circle, var(--halo-a), transparent 68%);
  filter: blur(14px);
  animation: ui-breathe 4s var(--ease-out) infinite;
}

.wheel-ring {
  position: relative;
  width: 100%;
  height: 100%;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    var(--c-border),
    var(--c-surface),
    var(--c-bg-tint),
    var(--c-surface),
    var(--c-border)
  );
  box-shadow:
    0 0 0 var(--ring-gap) var(--c-surface),
    0 0 0 calc(var(--ring-gap) + 1px) var(--c-border),
    var(--shadow-lg);
}

.wheel-canvas {
  display: block;
  border-radius: 50%;
}

/* 固定在正上方的指针 */
.wheel-pointer {
  position: absolute;
  top: calc(var(--ring-gap) * -0.6);
  left: 50%;
  width: 0;
  height: 0;
  margin-left: calc(var(--pointer-w) / -2);
  border-left: calc(var(--pointer-w) / 2) solid transparent;
  border-right: calc(var(--pointer-w) / 2) solid transparent;
  border-top: var(--pointer-h) solid #f43f5e;
  filter: drop-shadow(0 4px 8px rgba(244, 63, 94, 0.4));
  transform-origin: 50% 12%;
  z-index: 3;
}

.wheel-pointer.is-spinning {
  animation: pointerTick 0.11s var(--ease-out) infinite;
}

@keyframes pointerTick {
  0%,
  100% {
    transform: rotate(0deg);
  }
  50% {
    transform: rotate(-11deg);
  }
}

.wheel-hub {
  position: absolute;
  inset: 0;
  margin: auto;
  z-index: 4;
  display: grid;
  place-items: center;
  width: var(--hub-size);
  height: var(--hub-size);
  flex: none;
  border-radius: 50%;
  font-size: var(--hub-font);
  font-weight: 800;
  letter-spacing: 0.6px;
  color: var(--c-primary-ink);
  background: var(--c-surface);
  box-shadow:
    0 0 0 calc(var(--ring-gap) * 0.8) var(--c-surface-3),
    0 8px 20px rgba(23, 58, 108, 0.18);
  transition: all var(--dur) var(--ease-out);
}

.wheel-hub:hover:not(:disabled) {
  transform: scale(1.07);
  color: #fff;
  background: var(--grad-primary);
  box-shadow:
    0 0 0 calc(var(--ring-gap) * 0.8) var(--c-primary-soft),
    var(--shadow-glow);
}

.wheel-hub:disabled {
  cursor: not-allowed;
  color: var(--c-text-3);
}

.wheel-hub.is-spinning {
  animation: ui-breathe 0.9s linear infinite;
}
</style>
