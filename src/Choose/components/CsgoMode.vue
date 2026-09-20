<script setup>
import { computed, onMounted, watch } from 'vue'
import SpinButton from './SpinButton.vue'
import { MODE_MAP } from '../constants'
import { useCsgo } from '../composables/useCsgo'
import { useSound } from '../composables/useSound'

const props = defineProps({
  options: { type: Array, required: true },
})

const emit = defineEmits(['finish', 'update:busy'])

/* 每个选项固定一个符号，截图/复现时外观稳定 */
const GLYPHS = ['✦', '◆', '★', '❖', '▲', '●', '✚', '⬢', '◈', '✸']

function glyphFor(text) {
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0
  return GLYPHS[Math.abs(hash) % GLYPHS.length]
}

const sound = useSound()
const csgo = useCsgo({
  getOptions: () => props.options,
  onFinish: (index, rarity, extra) =>
    emit('finish', index, { rarity, slidePast: extra?.slidePast === true }),
  sound,
})

const {
  viewportRef,
  stripRef,
  strip,
  phase,
  winnerGlobal,
  winnerRarity,
  slideIndex,
  open,
  preview,
  cardWidth,
  cardGap,
} = csgo

/* 粒子位置确定性生成，避免在渲染函数里调用 Math.random */
const PARTICLES = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2
  const distance = 76 + ((i * 41) % 96)
  return {
    key: i,
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance,
    delay: (i % 7) * 0.05,
    size: 4 + (i % 4) * 2.5,
  }
})

const spinner = computed(() => phase.value === 'spinning')

const hint = computed(() =>
  props.options.length < 2
    ? '至少需要 2 个选项'
    : `共 ${props.options.length} 个选项，稀有度只是气氛`,
)

/* 胶卷总宽 = n 张卡 + (n-1) 个间距，必须与 useCsgo 的 STEP 口径一致 */
const stripStyle = computed(() => ({
  gap: `${cardGap}px`,
  width: `${Math.max(0, strip.value.length * cardWidth + (strip.value.length - 1) * cardGap)}px`,
}))

function cardStyle(card) {
  return {
    width: `${cardWidth}px`,
    '--c-grad': card.rarity.bg,
    '--c-key': card.rarity.color,
    '--c-ink': card.rarity.text,
  }
}

function cardClass(card) {
  if (phase.value !== 'result') return null
  if (card.globalIndex === winnerGlobal.value) return 'is-winner'
  /* 滑过去的那张假金不压暗，否则这个彩蛋就白做了 */
  if (card.globalIndex === slideIndex.value) return 'is-slide-past'
  return 'is-faded'
}

watch(spinner, (value) => emit('update:busy', value), { immediate: true })

/* 待机状态下增删选项，实时刷新预览胶卷 */
watch(
  () => props.options.length,
  () => {
    if (phase.value === 'idle') preview()
  },
)

onMounted(preview)

defineExpose({ trigger: open, reset: preview })
</script>

<template>
  <section class="csgo-mode">
    <div class="csgo-stage">
      <div ref="viewportRef" class="csgo-viewport">
        <div ref="stripRef" class="csgo-strip" :style="stripStyle">
          <div
            v-for="card in strip"
            :key="card.key"
            class="csgo-card"
            :class="cardClass(card)"
            :style="cardStyle(card)"
          >
            <span class="csgo-glyph">{{ glyphFor(card.text) }}</span>
            <span class="csgo-rarity">{{ card.rarity.label }}</span>
            <span class="csgo-name">{{ card.text }}</span>
            <span class="csgo-band"></span>
            <span class="csgo-gloss" aria-hidden="true"></span>

            <!-- 就差一点：金从指针前滑走了 -->
            <span
              v-if="phase === 'result' && card.globalIndex === slideIndex"
              class="csgo-tease"
            >
              就差一点
            </span>
          </div>
        </div>

        <!-- 中心指针：上下三角 + 竖线，和真实开箱的取景标一致 -->
        <span class="csgo-marker" aria-hidden="true">
          <i class="csgo-triangle csgo-triangle--top"></i>
          <i class="csgo-line"></i>
          <i class="csgo-triangle csgo-triangle--bottom"></i>
        </span>

        <span class="csgo-edge csgo-edge--left" aria-hidden="true"></span>
        <span class="csgo-edge csgo-edge--right" aria-hidden="true"></span>

        <p v-if="!strip.length" class="csgo-empty">还没有选项，先去添加几个吧</p>
      </div>

      <Transition name="badge">
        <div
          v-if="phase === 'result' && winnerRarity"
          class="csgo-badge"
          :style="{ '--badge-color': winnerRarity.color }"
        >
          <span class="csgo-badge-dot"></span>
          开出 <strong>{{ winnerRarity.label }}</strong>
        </div>
      </Transition>

      <div v-if="phase === 'result' && winnerRarity" class="csgo-particles" aria-hidden="true">
        <span
          v-for="particle in PARTICLES"
          :key="particle.key"
          class="csgo-particle"
          :style="{
            '--p-x': `${particle.dx}px`,
            '--p-y': `${particle.dy}px`,
            '--p-delay': `${particle.delay}s`,
            '--p-size': `${particle.size}px`,
            '--p-color': winnerRarity.color,
          }"
        ></span>
      </div>
    </div>

    <SpinButton
      :label="spinner ? '开箱中…' : MODE_MAP.csgo.action"
      :icon="MODE_MAP.csgo.actionIcon"
      :busy="spinner"
      :disabled="options.length < 2"
      :hint="hint"
      @click="open"
    />
  </section>
</template>

<style scoped>
.csgo-mode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
}

.csgo-stage {
  position: relative;
  width: 100%;
  max-width: 440px;
  flex: none;
}

.csgo-viewport {
  position: relative;
  height: 186px;
  overflow: hidden;
  border-radius: var(--r-lg);
  border: 1px solid var(--c-border);
  background:
    radial-gradient(circle at 18% 12%, var(--halo-a), transparent 46%),
    radial-gradient(circle at 84% 88%, var(--halo-b), transparent 46%),
    linear-gradient(180deg, var(--c-surface-3) 0%, var(--c-surface) 52%, var(--c-surface-3) 100%);
  box-shadow: inset 0 2px 18px rgba(23, 58, 108, 0.07), var(--shadow-md);
}

/* 四角取景框，强化"箱子"的边界感 */
.csgo-viewport::before,
.csgo-viewport::after {
  content: '';
  position: absolute;
  width: 16px;
  height: 16px;
  border: 2px solid var(--c-primary);
  opacity: 0.45;
  pointer-events: none;
  z-index: 5;
}

.csgo-viewport::before {
  top: 7px;
  left: 7px;
  border-right: none;
  border-bottom: none;
  border-radius: 6px 0 0 0;
}

.csgo-viewport::after {
  bottom: 7px;
  right: 7px;
  border-left: none;
  border-top: none;
  border-radius: 0 0 6px 0;
}

.csgo-strip {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  padding: 18px 0;
  will-change: transform;
}

/* ---------------- 卡片 ---------------- */

.csgo-card {
  position: relative;
  flex: 0 0 auto;
  height: 150px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 8px 26px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--c-grad, linear-gradient(150deg, #e2e8f0, #b6c2d2));
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 5px 14px rgba(15, 23, 42, 0.18);
  transition:
    transform var(--dur-slow) var(--ease-out),
    opacity var(--dur-slow) var(--ease-out),
    filter var(--dur-slow) var(--ease-out),
    box-shadow var(--dur-slow) var(--ease-out);
}

/* 顶部高光，模拟金属卡面的反光 */
.csgo-gloss {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(168deg, rgba(255, 255, 255, 0.42), rgba(255, 255, 255, 0) 46%);
  pointer-events: none;
}

.csgo-glyph {
  position: relative;
  z-index: 1;
  font-size: 34px;
  line-height: 1;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 2px 8px rgba(15, 23, 42, 0.3);
}

.csgo-rarity {
  position: relative;
  z-index: 1;
  padding: 1px 8px;
  border-radius: var(--r-pill);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 1.1px;
  color: #fff;
  background: var(--c-key, #94a3b8);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

/* 底部深色名条，是 CS:GO 物品卡最标志性的一处 */
.csgo-name {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 4px;
  z-index: 1;
  padding: 4px 6px;
  font-size: 10.5px;
  font-weight: 700;
  text-align: center;
  line-height: 1.25;
  color: #fff;
  background: rgba(10, 15, 28, 0.72);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 底边的稀有度色条 */
.csgo-band {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  background: var(--c-key, #94a3b8);
  box-shadow: 0 0 10px var(--c-key, #94a3b8);
}

.csgo-card.is-faded {
  opacity: 0.3;
  filter: grayscale(0.5) blur(0.4px);
}

/* 从指针前滑过去的那张金：保持明亮，只留一圈金光 */
.csgo-card.is-slide-past {
  opacity: 1;
  filter: none;
  animation: slideGlow 1.7s var(--ease-out) infinite;
}

/* 只呼吸光晕、不做位移，避免和卡片的 transform 过渡打架 */
@keyframes slideGlow {
  0%,
  100% {
    box-shadow: 0 0 0 2px var(--c-surface), 0 0 14px var(--c-key);
  }
  50% {
    box-shadow: 0 0 0 2px var(--c-surface), 0 0 32px var(--c-key), 0 8px 22px rgba(15, 23, 42, 0.28);
  }
}

/* 顶部小标签，卡片上方本就留白，不会挡住内容 */
.csgo-tease {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  height: 15px;
  line-height: 15px;
  text-align: center;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: #3b2200;
  background: #f59e0b;
}

.csgo-card.is-winner {
  transform: scale(1.12) translateY(-2px);
  z-index: 6;
  box-shadow: 0 0 0 2px var(--c-surface), 0 0 26px var(--c-key), 0 14px 34px rgba(15, 23, 42, 0.3);
  animation: winnerPulse 0.95s var(--ease-out) infinite alternate;
}

@keyframes winnerPulse {
  from {
    box-shadow: 0 0 0 2px var(--c-surface), 0 0 16px var(--c-key);
  }
  to {
    box-shadow: 0 0 0 2px var(--c-surface), 0 0 38px var(--c-key), 0 0 70px var(--c-key);
  }
}

/* ---------------- 中心指针 ---------------- */

.csgo-marker {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 0;
  margin-left: -1px;
  z-index: 4;
  pointer-events: none;
}

.csgo-line {
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 0;
  width: 2px;
  background: linear-gradient(
    180deg,
    transparent,
    var(--c-primary) 12%,
    var(--c-primary) 88%,
    transparent
  );
  opacity: 0.7;
}

.csgo-triangle {
  position: absolute;
  left: 50%;
  width: 0;
  height: 0;
  border-left: 7px solid transparent;
  border-right: 7px solid transparent;
  margin-left: -7px;
  filter: drop-shadow(0 0 6px var(--c-primary));
}

.csgo-triangle--top {
  top: 4px;
  border-top: 10px solid var(--c-primary);
}

.csgo-triangle--bottom {
  bottom: 4px;
  border-bottom: 10px solid var(--c-primary);
}

/* 两侧渐隐，强化"向深处滚去"的纵深 */
.csgo-edge {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 56px;
  z-index: 3;
  pointer-events: none;
}

.csgo-edge--left {
  left: 0;
  background: linear-gradient(90deg, var(--c-surface-2) 14%, transparent);
}

.csgo-edge--right {
  right: 0;
  background: linear-gradient(270deg, var(--c-surface-2) 14%, transparent);
}

.csgo-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  font-size: 12.5px;
  color: var(--c-text-3);
}

/* ---------------- 结果 ---------------- */

.csgo-badge {
  position: absolute;
  left: 50%;
  bottom: -15px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 17px;
  border-radius: var(--r-pill);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text);
  background: var(--c-surface);
  border: 1.5px solid var(--badge-color, var(--c-primary));
  box-shadow: 0 8px 22px rgba(23, 58, 108, 0.16);
  white-space: nowrap;
  z-index: 7;
}

.csgo-badge strong {
  color: var(--badge-color, var(--c-primary));
  font-weight: 800;
}

.csgo-badge-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--badge-color, var(--c-primary));
  box-shadow: 0 0 10px var(--badge-color, var(--c-primary));
}

.badge-enter-active {
  transition: all var(--dur-slow) var(--ease-spring);
}

.badge-leave-active {
  transition: all var(--dur) var(--ease-out);
}

.badge-enter-from,
.badge-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(10px) scale(0.9);
}

.csgo-particles {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 8;
  pointer-events: none;
}

.csgo-particle {
  position: absolute;
  width: var(--p-size, 6px);
  height: var(--p-size, 6px);
  border-radius: 50%;
  background: var(--p-color, #f59e0b);
  box-shadow: 0 0 8px var(--p-color, #f59e0b);
  opacity: 0;
  animation: particleBurst 1.2s var(--p-delay, 0s) var(--ease-out) forwards;
}

@keyframes particleBurst {
  0% {
    transform: translate(0, 0) scale(0.5);
    opacity: 1;
  }
  70% {
    opacity: 0.9;
  }
  100% {
    transform: translate(var(--p-x, 80px), var(--p-y, -100px)) scale(0);
    opacity: 0;
  }
}
</style>
