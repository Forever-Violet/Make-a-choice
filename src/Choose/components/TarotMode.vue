<script setup>
import { computed, onMounted, watch } from 'vue'
import SpinButton from './SpinButton.vue'
import { MODE_MAP } from '../constants'
import { useTarot } from '../composables/useTarot'
import { useSound } from '../composables/useSound'

const props = defineProps({
  options: { type: Array, required: true },
})

const emit = defineEmits(['finish', 'update:busy'])

const sound = useSound()
const { phase, cards, token, draw, buildIdle } = useTarot({
  getOptions: () => props.options,
  onFinish: (index) => emit('finish', index),
  sound,
})

const busy = computed(() => phase.value === 'shuffling' || phase.value === 'revealing')

const columns = computed(() => Math.max(2, Math.min(5, props.options.length || 2)))

const boardStyle = computed(() => ({
  maxWidth: `${Math.min(440, columns.value * 98)}px`,
  gridTemplateColumns: `repeat(${columns.value}, minmax(0, 1fr))`,
}))

const hint = computed(() => {
  if (props.options.length < 2) return '至少需要 2 个选项'
  return `共 ${props.options.length} 张牌，洗牌后只翻开一张`
})

function cardStyle(card) {
  return {
    '--dx': `${card.dx}px`,
    '--dy': `${card.dy}px`,
    '--rot': `${card.rot}deg`,
    '--delay': `${card.delay}ms`,
  }
}

watch(busy, (value) => emit('update:busy', value), { immediate: true })

/* 选项变化时重建待机牌面 */
watch(
  () => props.options.length,
  () => {
    if (phase.value === 'idle') buildIdle()
  },
)

onMounted(buildIdle)

defineExpose({ trigger: draw })
</script>

<template>
  <section class="tarot-mode">
    <div class="tarot-board" :class="{ 'is-shuffling': phase === 'shuffling' }" :style="boardStyle">
      <div
        v-for="card in cards"
        :key="`${token}-${card.id}`"
        class="tarot-card"
        :class="{ 'is-flipped': card.flipped, 'is-dim': card.dimmed }"
        :style="cardStyle(card)"
      >
        <div class="tarot-inner">
          <div class="tarot-face tarot-face--back">
            <span class="tarot-frame">
              <span class="tarot-sigil">✦</span>
            </span>
          </div>
          <div class="tarot-face tarot-face--front">
            <span class="tarot-text">{{ card.text }}</span>
          </div>
        </div>
      </div>

      <p v-if="!cards.length" class="tarot-empty">还没有选项，去「统计与选项」里添加吧</p>
    </div>

    <SpinButton
      :label="busy ? '揭示中…' : MODE_MAP.tarot.action"
      :icon="MODE_MAP.tarot.actionIcon"
      :busy="busy"
      :disabled="options.length < 2"
      :hint="hint"
      @click="draw"
    />
  </section>
</template>

<style scoped>
.tarot-mode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
}

.tarot-board {
  position: relative;
  display: grid;
  gap: 9px;
  width: 100%;
  padding: 16px;
  border-radius: var(--r-lg);
  background:
    radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.22), transparent 60%),
    linear-gradient(160deg, #1b1733 0%, #141330 45%, #0d0c1f 100%);
  border: 1px solid rgba(203, 166, 247, 0.28);
  box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.45), var(--shadow-md);
}

.tarot-board::before {
  content: '';
  position: absolute;
  inset: 5px;
  border-radius: calc(var(--r-lg) - 4px);
  border: 1px solid rgba(203, 166, 247, 0.16);
  pointer-events: none;
}

.tarot-card {
  aspect-ratio: 2.5 / 3.5;
  perspective: 900px;
  transform: translate3d(var(--dx, 0), var(--dy, 0), 0) rotate(var(--rot, 0deg));
  transition:
    transform 0.52s var(--ease-spring),
    opacity var(--dur-slow) var(--ease-out),
    filter var(--dur-slow) var(--ease-out);
}

.is-shuffling .tarot-card {
  animation: tarotWiggle 0.4s var(--delay, 0ms) var(--ease-out) infinite alternate;
}

@keyframes tarotWiggle {
  from {
    transform: translate3d(var(--dx, 0), var(--dy, 0), 0) rotate(var(--rot, 0deg));
  }
  to {
    transform: translate3d(calc(var(--dx, 0px) * -1), calc(var(--dy, 0px) * -1), 0)
      rotate(calc(var(--rot, 0deg) * -1));
  }
}

.tarot-card.is-dim {
  opacity: 0.42;
  filter: brightness(0.6) blur(1.2px);
}

.tarot-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.72s cubic-bezier(0.34, 1.3, 0.64, 1);
}

.tarot-card.is-flipped .tarot-inner {
  transform: rotateY(180deg);
}

.tarot-face {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-sm);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* 背面：深紫夜 + 鎏金纹样 */
.tarot-face--back {
  background: linear-gradient(150deg, #2a2347, #191430);
  border: 1.5px solid rgba(203, 166, 247, 0.5);
  box-shadow: inset 0 0 22px rgba(139, 92, 246, 0.18), 0 4px 12px rgba(0, 0, 0, 0.4);
}

.tarot-frame {
  display: grid;
  place-items: center;
  width: 66%;
  height: 76%;
  border-radius: 5px;
  border: 1.5px solid rgba(203, 166, 247, 0.42);
  background: repeating-conic-gradient(rgba(203, 166, 247, 0.09) 0% 5%, transparent 5% 10%);
  box-shadow: inset 0 0 14px rgba(139, 92, 246, 0.16);
}

.tarot-sigil {
  font-size: 19px;
  color: rgba(233, 213, 255, 0.78);
  text-shadow: 0 0 12px rgba(167, 139, 250, 0.7);
}

/* 正面：羊皮纸 */
.tarot-face--front {
  transform: rotateY(180deg);
  background: linear-gradient(150deg, #fdf7ea, #ecdcbe);
  border: 1.5px solid #c9a96e;
  box-shadow: inset 0 1px 5px rgba(255, 255, 255, 0.6), 0 4px 14px rgba(0, 0, 0, 0.28);
}

.tarot-text {
  padding: 5px;
  font-size: 12.5px;
  font-weight: 800;
  line-height: 1.3;
  text-align: center;
  word-break: break-word;
  color: #4a2f12;
}

/* 中奖牌加一层金光 */
.tarot-card.is-flipped {
  filter: drop-shadow(0 0 16px rgba(250, 204, 21, 0.6));
}

.tarot-empty {
  grid-column: 1 / -1;
  margin: 0;
  padding: 34px 0;
  text-align: center;
  font-size: 12.5px;
  color: rgba(233, 213, 255, 0.6);
}

.tarot-board.is-shuffling {
  animation: boardGlow 0.9s var(--ease-out) infinite alternate;
}

@keyframes boardGlow {
  from {
    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.45), 0 0 0 rgba(139, 92, 246, 0);
  }
  to {
    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.45), 0 0 34px rgba(139, 92, 246, 0.35);
  }
}
</style>
