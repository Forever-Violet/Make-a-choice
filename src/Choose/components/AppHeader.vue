<script setup>
import { ref } from 'vue'
import { THEMES } from '../constants'

defineProps({
  soundOn: { type: Boolean, default: true },
  canCreate: { type: Boolean, default: true },
  theme: { type: String, default: 'aurora' },
  subtitle: { type: String, default: '' },
})

defineEmits(['toggle-sound', 'open-theme', 'open-history', 'open-stats', 'create-template'])

/* 插件图标加载失败时退回到内置渐变标记，避免出现裂图 */
const logoReady = ref(true)

/*
 * 用运行时路径而不是静态 src：静态字符串会被打包器当成模块去解析，
 * 而 logo.png 位于 public 目录，应保持原样交给运行环境。
 */
const logoUrl = `${import.meta.env.BASE_URL}logo.png`
</script>

<template>
  <header class="app-header">
    <div class="brand">
      <img
        v-if="logoReady"
        class="brand-logo"
        :src="logoUrl"
        alt=""
        @error="logoReady = false"
      />
      <span v-else class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22">
          <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="2.6" />
          <circle cx="16" cy="16" r="3.4" fill="currentColor" />
          <path d="M16 2.6 L20 7 L12 7 Z" fill="currentColor" />
        </svg>
      </span>

      <div class="brand-text">
        <h1 class="brand-title">帮你选择</h1>
        <p class="brand-sub">{{ subtitle || '纠结的时候，让随机替你拍板' }}</p>
      </div>
    </div>

    <div class="header-actions">
      <button
        class="ui-icon-btn"
        :class="{ 'is-on': soundOn }"
        :title="soundOn ? '关闭音效' : '开启音效'"
        @click="$emit('toggle-sound')"
      >
        {{ soundOn ? '🔊' : '🔇' }}
      </button>
      <button
        class="ui-icon-btn"
        :title="`界面风格：${THEMES.find((item) => item.key === theme)?.label || '奶油'}`"
        @click="$emit('open-theme')"
      >
        🎨
      </button>
      <button class="ui-icon-btn" title="抽取历史" @click="$emit('open-history')">🕘</button>
      <button class="ui-icon-btn" title="选项与统计" @click="$emit('open-stats')">📋</button>
      <button
        class="ui-icon-btn ui-icon-btn--accent"
        :disabled="!canCreate"
        :title="canCreate ? '新建模板' : '模板数量已达上限'"
        @click="$emit('create-template')"
      >
        ＋
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  background: var(--c-glass);
  backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--c-border);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

/* 直接复用插件图标，风格与图标天然一致（图标自带圆角，无需再裁切） */
.brand-logo {
  display: block;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  object-fit: contain;
  filter: drop-shadow(0 4px 10px rgba(244, 114, 182, 0.28));
  animation: ui-float 4.5s var(--ease-out) infinite;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 12px;
  color: #fff;
  background: var(--grad-primary);
  box-shadow: var(--shadow-glow);
  animation: ui-float 4.5s var(--ease-out) infinite;
}

.brand-text {
  min-width: 0;
}

.brand-title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.4px;
  background: var(--grad-brand);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.brand-sub {
  margin: 1px 0 0;
  font-size: 11px;
  color: var(--c-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ui-icon-btn--accent {
  background: var(--grad-primary);
  border-color: transparent;
  color: #fff;
  box-shadow: var(--shadow-glow);
}

.ui-icon-btn--accent:hover:not(:disabled) {
  background: var(--grad-primary);
  color: #fff;
  transform: translateY(-1px) scale(1.06);
}
</style>
