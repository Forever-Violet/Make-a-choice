<script setup>
import { MODES } from '../constants'

defineProps({
  visible: { type: Boolean, default: false },
})

defineEmits(['close'])

const TIPS = [
  '按场景建模板，各自指定默认玩法',
  '给选项设权重，随机也能有偏好',
  '每次结果自动记数，统计里能看命中率',
]

const SHORTCUTS = [
  { keys: '空格', text: '开始' },
  { keys: '1–4', text: '换玩法' },
  { keys: 'Esc', text: '关弹层' },
]
</script>

<template>
  <Transition name="intro">
    <div v-if="visible" class="overlay" @click.self="$emit('close')">
      <div class="intro">
        <span class="intro-glow" aria-hidden="true"></span>

        <button class="intro-close" title="关闭" aria-label="关闭" @click="$emit('close')">✕</button>

        <header class="intro-head">
          <h2 class="intro-title">帮你选择</h2>
          <p class="intro-sub">纠结的时候，让随机替你拍板</p>
        </header>

        <ul class="intro-modes">
          <li v-for="mode in MODES" :key="mode.key" class="intro-mode">
            <span class="intro-mode-icon">{{ mode.icon }}</span>
            <span class="intro-mode-body">
              <strong>{{ mode.label }}</strong>
              <span>{{ mode.desc }}</span>
            </span>
          </li>
        </ul>

        <ul class="intro-tips">
          <li v-for="tip in TIPS" :key="tip">{{ tip }}</li>
        </ul>

        <footer class="intro-foot">
          <span v-for="item in SHORTCUTS" :key="item.keys" class="intro-key">
            <kbd>{{ item.keys }}</kbd>{{ item.text }}
          </span>
        </footer>

        <button class="ui-btn ui-btn--primary intro-start" @click="$emit('close')">
          开始
        </button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 250;
  display: grid;
  place-items: center;
  padding: 14px;
  background: rgba(15, 23, 42, 0.48);
  backdrop-filter: blur(5px);
}

/* 高度自适应窗口，内容超出时内部滚动，永远不会被截断 */
.intro {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 358px;
  max-height: calc(100vh - 28px);
  padding: 18px;
  overflow-y: auto;
  border-radius: var(--r-lg);
  background: var(--grad-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
}

.intro-glow {
  position: absolute;
  top: -80px;
  right: -50px;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: var(--grad-brand);
  opacity: 0.16;
  filter: blur(28px);
  pointer-events: none;
}

.intro-close {
  position: absolute;
  top: 11px;
  right: 11px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 700;
  color: var(--c-text-2);
  background: var(--c-surface-3);
  border: 1px solid var(--c-border-strong);
  transition: all var(--dur) var(--ease-out);
}

.intro-close:hover {
  color: #fff;
  background: var(--c-danger);
  border-color: var(--c-danger);
  transform: rotate(90deg);
}

.intro-head {
  position: relative;
  padding-right: 32px;
}

.intro-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.4px;
  background: var(--grad-brand);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.intro-sub {
  margin: 3px 0 0;
  font-size: 11.5px;
  color: var(--c-text-3);
}

.intro-modes {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 13px 0 0;
  padding: 0;
  list-style: none;
}

.intro-mode {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 9px;
  border-radius: var(--r-sm);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

.intro-mode-icon {
  font-size: 15px;
  line-height: 1.25;
}

.intro-mode-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.intro-mode-body strong {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-text);
}

.intro-mode-body span {
  font-size: 10px;
  line-height: 1.45;
  color: var(--c-text-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.intro-tips {
  position: relative;
  margin: 10px 0 0;
  padding: 9px 12px;
  list-style: none;
  border-radius: var(--r-sm);
  background: var(--c-primary-soft);
}

.intro-tips li {
  position: relative;
  padding-left: 11px;
  font-size: 10.5px;
  line-height: 1.65;
  color: var(--c-text-2);
}

.intro-tips li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--c-primary);
}

.intro-foot {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 11px;
}

.intro-key {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  color: var(--c-text-3);
}

.intro-key kbd {
  padding: 1px 6px;
  border-radius: 5px;
  font-family: inherit;
  font-size: 9.5px;
  font-weight: 700;
  color: var(--c-text-2);
  background: var(--c-surface-3);
  border: 1px solid var(--c-border-strong);
}

.intro-start {
  position: relative;
  flex: none;
  width: 100%;
  margin-top: 13px;
  padding: 11px;
  font-size: 13.5px;
}

.intro-enter-active,
.intro-leave-active {
  transition: opacity var(--dur) var(--ease-out);
}

.intro-enter-active .intro {
  transition: transform var(--dur-slow) var(--ease-spring);
}

.intro-enter-from,
.intro-leave-to {
  opacity: 0;
}

.intro-enter-from .intro {
  transform: scale(0.94) translateY(10px);
}
</style>
