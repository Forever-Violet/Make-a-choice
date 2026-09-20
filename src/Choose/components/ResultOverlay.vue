<script setup>
import { computed } from 'vue'
import { PALETTE, getMode } from '../constants'

const props = defineProps({
  result: { type: Object, default: null },
})

const emit = defineEmits(['close', 'copy', 'retry'])

/* 彩带位置确定性生成，避免每次渲染抖动 */
const CONFETTI = Array.from({ length: 26 }, (_, i) => {
  const palette = PALETTE[i % PALETTE.length]
  return {
    key: i,
    left: (i * 37) % 100,
    delay: (i % 9) * 0.12,
    duration: 2.1 + ((i * 13) % 14) / 10,
    rotate: (i * 47) % 360,
    color: palette[1],
    width: 6 + (i % 3) * 3,
    height: 9 + (i % 4) * 4,
  }
})

const mode = computed(() => getMode(props.result?.modeKey))
const accent = computed(() => props.result?.rarity?.color || 'var(--c-primary)')

/** 开箱专属的两个彩蛋：金滑走了 / 稳稳停在金上 */
const tease = computed(() => {
  if (!props.result) return null
  if (props.result.slidePast) {
    return { type: 'slide', icon: '💨', title: '大地球滑步', note: '金从眼前滑走了，就差一点' }
  }
  if (props.result.rarity?.key === 'legendary') {
    return { type: 'stop', icon: '🎯', title: '大地球急停', note: '稳稳停在金上，这就是最稳的急停' }
  }
  return null
})
</script>

<template>
  <Transition name="result">
    <div v-if="result" class="result-layer" @click.self="emit('close')">
      <div class="confetti" aria-hidden="true">
        <span
          v-for="piece in CONFETTI"
          :key="piece.key"
          class="confetti-piece"
          :style="{
            left: `${piece.left}%`,
            background: piece.color,
            width: `${piece.width}px`,
            height: `${piece.height}px`,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
            '--spin': `${piece.rotate}deg`,
          }"
        ></span>
      </div>

      <div class="result-card" :style="{ '--accent': accent }">
        <div class="result-halo"></div>

        <button class="result-close" title="关闭" aria-label="关闭" @click="emit('close')">✕</button>

        <span class="result-mode">{{ mode.icon }} {{ mode.label }}</span>
        <span class="result-emoji">🎉</span>

        <p class="result-label">选中的是</p>
        <p class="result-text">{{ result.text }}</p>

        <p class="result-meta">
          <span v-if="result.templateName">来自「{{ result.templateName }}」</span>
          <span class="result-dot">·</span>
          <span>这是第 {{ result.count }} 次被选中</span>
          <template v-if="result.rarity">
            <span class="result-dot">·</span>
            <span :style="{ color: result.rarity.color }">{{ result.rarity.label }}</span>
          </template>
        </p>

        <p v-if="tease" class="result-tease" :class="`result-tease--${tease.type}`">
          <span class="result-tease-icon">{{ tease.icon }}</span>
          <span class="result-tease-body">
            <strong>{{ tease.title }}</strong>
            <span>{{ tease.note }}</span>
          </span>
        </p>

        <div class="result-actions">
          <button class="ui-btn ui-btn--ghost" @click="emit('copy')">复制</button>
          <button class="ui-btn ui-btn--primary" @click="emit('retry')">再来一次</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.result-layer {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(4px);
  overflow: hidden;
}

.result-card {
  position: relative;
  width: 100%;
  max-width: 340px;
  padding: 26px 24px 20px;
  text-align: center;
  border-radius: var(--r-xl);
  background: var(--grad-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.result-halo {
  position: absolute;
  top: -70px;
  left: 50%;
  width: 200px;
  height: 200px;
  margin-left: -100px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--accent), transparent 68%);
  opacity: 0.22;
  filter: blur(8px);
  pointer-events: none;
}

.result-mode {
  position: relative;
  display: inline-block;
  padding: 3px 11px;
  border-radius: var(--r-pill);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--c-primary-ink);
  background: var(--c-primary-soft);
}

.result-emoji {
  position: relative;
  display: block;
  margin: 12px 0 6px;
  font-size: 44px;
  line-height: 1;
  animation: ui-pop-in 0.6s var(--ease-spring);
}

.result-label {
  position: relative;
  margin: 0;
  font-size: 11.5px;
  letter-spacing: 2px;
  color: var(--c-text-3);
}

.result-text {
  position: relative;
  margin: 6px 0 0;
  font-size: 27px;
  font-weight: 800;
  line-height: 1.25;
  word-break: break-word;
  background: var(--grad-brand);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
  animation: ui-fade-up 0.5s 0.1s var(--ease-out) backwards;
}

.result-meta {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex-wrap: wrap;
  margin: 10px 0 0;
  font-size: 11px;
  color: var(--c-text-3);
}

.result-dot {
  opacity: 0.55;
}

/* 彩蛋提示：滑步是"可惜"，急停是"漂亮"，用不同色温区分 */
.result-tease {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 0;
  padding: 8px 11px;
  text-align: left;
  border-radius: var(--r-sm);
  border: 1px solid;
  animation: ui-fade-up 0.4s 0.22s var(--ease-out) backwards;
}

.result-tease--slide {
  color: #92400e;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.4);
}

.result-tease--stop {
  color: #92400e;
  background: rgba(250, 204, 21, 0.18);
  border-color: rgba(250, 204, 21, 0.55);
}

.result-tease-icon {
  font-size: 17px;
  line-height: 1;
  flex-shrink: 0;
}

.result-tease-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.result-tease-body strong {
  font-size: 11.5px;
  font-weight: 800;
}

.result-tease-body > span {
  font-size: 10.5px;
  line-height: 1.45;
  opacity: 0.8;
}

@media (prefers-color-scheme: dark) {
  .result-tease--slide,
  .result-tease--stop {
    color: #fcd34d;
  }
}

.result-actions {
  position: relative;
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 18px;
}

/* 关闭按钮做成"高对比圆形按钮"，一眼能看到、一点就中 */
.result-close {
  position: absolute;
  top: 11px;
  right: 11px;
  z-index: 3;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
  color: var(--c-text-2);
  background: var(--c-surface-3);
  border: 1.5px solid var(--c-border-strong);
  box-shadow: var(--shadow-xs);
  transition: all var(--dur) var(--ease-out);
}

.result-close:hover {
  color: #fff;
  background: var(--c-danger);
  border-color: var(--c-danger);
  transform: rotate(90deg) scale(1.06);
  box-shadow: 0 6px 18px rgba(244, 63, 94, 0.35);
}

.result-close:active {
  transform: rotate(90deg) scale(0.96);
}

/* 彩带 */
.confetti {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.confetti-piece {
  position: absolute;
  top: -16px;
  border-radius: 2px;
  opacity: 0;
  animation-name: confettiFall;
  animation-timing-function: linear;
  animation-iteration-count: 1;
  animation-fill-mode: forwards;
}

@keyframes confettiFall {
  0% {
    transform: translateY(0) rotate(0deg);
    opacity: 0;
  }
  10% {
    opacity: 1;
  }
  100% {
    transform: translateY(88vh) rotate(var(--spin, 360deg));
    opacity: 0;
  }
}

.result-enter-active {
  transition: opacity var(--dur) var(--ease-out);
}

.result-leave-active {
  transition: opacity var(--dur) var(--ease-out);
}

.result-enter-active .result-card {
  transition: transform var(--dur-slow) var(--ease-spring);
}

.result-enter-from,
.result-leave-to {
  opacity: 0;
}

.result-enter-from .result-card {
  transform: scale(0.88) translateY(14px);
}
</style>
