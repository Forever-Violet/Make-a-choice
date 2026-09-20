<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import SpinButton from './SpinButton.vue'
import { MODE_MAP, getPalette } from '../constants'
import { useBlocks } from '../composables/useBlocks'
import { useSound } from '../composables/useSound'

const props = defineProps({
  options: { type: Array, required: true },
})

const emit = defineEmits(['finish', 'update:busy'])

const viewportRef = ref(null)
const sound = useSound()
const { spinning, highlightIndex, run, reset } = useBlocks({
  getOptions: () => props.options,
  onFinish: (index) => emit('finish', index),
  sound,
})

const columns = computed(() => Math.max(2, Math.min(5, Math.ceil(Math.sqrt(props.options.length || 1)))))

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${columns.value}, minmax(0, 1fr))`,
}))

const hint = computed(() => {
  if (props.options.length < 2) return '至少需要 2 个选项'
  return `共 ${props.options.length} 个选项，权重高的更容易被点到`
})

function blockStyle(index) {
  const [light, dark] = getPalette(index)
  return { '--block-from': light, '--block-to': dark }
}

/** 只滚动方块容器自身，避免整页跳动（旧版 scrollIntoView 的副作用） */
async function centerHighlight() {
  await nextTick()
  const viewport = viewportRef.value
  const target = viewport?.querySelector('.block.is-hit')
  if (!viewport || !target) return

  const top = target.offsetTop - viewport.clientHeight / 2 + target.clientHeight / 2
  viewport.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
}

watch(highlightIndex, (value) => {
  if (value >= 0) centerHighlight()
})

watch(spinning, (value) => emit('update:busy', value), { immediate: true })

onMounted(centerHighlight)

defineExpose({ trigger: run, reset })
</script>

<template>
  <section class="blocks-mode">
    <div ref="viewportRef" class="blocks-viewport">
      <div class="blocks-grid" :style="gridStyle">
        <button
          v-for="(option, index) in options"
          :key="option.id || index"
          class="block"
          :class="{ 'is-hit': highlightIndex === index, 'is-dim': highlightIndex >= 0 && highlightIndex !== index }"
          :style="blockStyle(index)"
          :disabled="spinning"
          @click="run"
        >
          <span class="block-text">{{ option.text }}</span>
          <span v-if="option.weight > 1" class="block-weight">×{{ option.weight }}</span>
        </button>
      </div>

      <p v-if="!options.length" class="blocks-empty">还没有选项，去「统计与选项」里添加吧</p>
    </div>

    <SpinButton
      :label="spinning ? '随机中…' : MODE_MAP.blocks.action"
      :icon="MODE_MAP.blocks.actionIcon"
      :busy="spinning"
      :disabled="options.length < 2"
      :hint="hint"
      @click="run"
    />
  </section>
</template>

<style scoped>
.blocks-mode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
}

.blocks-viewport {
  position: relative;
  width: 100%;
  max-width: 440px;
  max-height: 46vh;
  min-height: 120px;
  padding: 4px;
  overflow-y: auto;
  scroll-behavior: smooth;
}

.blocks-grid {
  display: grid;
  gap: 9px;
}

.block {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 76px;
  padding: 12px 8px;
  border-radius: var(--r-md);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  text-align: center;
  word-break: break-word;
  line-height: 1.3;
  background: linear-gradient(150deg, var(--block-from), var(--block-to));
  box-shadow: var(--shadow-sm);
  transition:
    transform 0.14s var(--ease-out),
    opacity var(--dur) var(--ease-out),
    filter var(--dur) var(--ease-out),
    box-shadow var(--dur) var(--ease-out);
}

.block::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.22), transparent 60%);
  pointer-events: none;
}

.block-text {
  position: relative;
  z-index: 1;
}

.block-weight {
  position: relative;
  z-index: 1;
  padding: 0 6px;
  border-radius: var(--r-pill);
  font-size: 10px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.3);
}

.block.is-dim {
  opacity: 0.5;
  filter: saturate(0.6);
}

.block.is-hit {
  transform: scale(1.12);
  opacity: 1;
  filter: none;
  z-index: 5;
  box-shadow:
    0 0 0 3px var(--c-surface),
    0 0 0 5px var(--block-to),
    0 12px 28px rgba(23, 58, 108, 0.28);
  animation: blockPulse 0.24s var(--ease-spring);
}

@keyframes blockPulse {
  0% {
    transform: scale(1.02);
  }
  60% {
    transform: scale(1.16);
  }
  100% {
    transform: scale(1.12);
  }
}

.blocks-empty {
  margin: 34px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--c-text-3);
}
</style>
