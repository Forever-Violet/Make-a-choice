<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import './styles/tokens.css'
import './styles/themes.css'

import AppHeader from './components/AppHeader.vue'
import TemplateBar from './components/TemplateBar.vue'
import ModeTabs from './components/ModeTabs.vue'
import WheelMode from './components/WheelMode.vue'
import BlocksMode from './components/BlocksMode.vue'
import CsgoMode from './components/CsgoMode.vue'
import TarotMode from './components/TarotMode.vue'
import StatsPanel from './components/StatsPanel.vue'
import HistoryPanel from './components/HistoryPanel.vue'
import ThemeBar from './components/ThemeBar.vue'
import ResultOverlay from './components/ResultOverlay.vue'
import ToastLayer from './components/ToastLayer.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import OptionEditor from './components/OptionEditor.vue'
import NameDialog from './components/NameDialog.vue'
import IntroDialog from './components/IntroDialog.vue'

import { DURATION, MAX_OPTIONS, MAX_TEMPLATES, MODE_MAP, MODES, RARITY_TIERS, THEMES } from './constants'
import { useTemplates } from './composables/useTemplates'
import { useHistory } from './composables/useHistory'
import { useSound } from './composables/useSound'
import { useKeyboard } from './composables/useKeyboard'
import { settings } from './composables/useSettings'
import { useToast } from './composables/useToast'
import { copyText } from './utils/storage'

/* ==================== 数据层 ==================== */

const {
  templates,
  currentTemplateId,
  currentTemplate,
  options,
  canChoose,
  optionStats,
  totalWeight,
  loadTemplates,
  selectTemplate,
  findTemplate,
  createTemplate,
  renameTemplate,
  removeTemplate,
  moveTemplate,
  setDefaultMode,
  addOption,
  addOptionsBulk,
  updateOption,
  removeOption,
  restoreOption,
  clearOptions,
  replaceOptions,
  resetCounts,
  recordPick,
} = useTemplates()

const { entries, pushHistory, clearHistory, removeHistory } = useHistory()
const sound = useSound()
const { toast, confirmState, showToast, dismissToast, runToastAction, askConfirm, settleConfirm } =
  useToast()

/* ==================== 界面状态 ==================== */

const activeMode = ref('wheel')
const busy = ref(false)
const showStats = ref(false)
const showHistory = ref(false)
const showTheme = ref(false)
const introVisible = ref(false)
const result = ref(null)
const editorIndex = ref(-1)
const nameDialog = ref(null)

const wheelRef = ref(null)
const blocksRef = ref(null)
const csgoRef = ref(null)
const tarotRef = ref(null)

const MODE_REFS = { wheel: wheelRef, blocks: blocksRef, csgo: csgoRef, tarot: tarotRef }

const activeInstance = computed(() => MODE_REFS[activeMode.value]?.value ?? null)

const editorOption = computed(() =>
  editorIndex.value >= 0 ? optionStats.value[editorIndex.value] ?? null : null,
)

const canCreate = computed(() => templates.value.length < MAX_TEMPLATES)

const subtitle = computed(() => MODE_MAP[activeMode.value]?.label ?? '')

let resultTimer = 0

/* ==================== 抽取流程 ==================== */

/** 三个面板互斥，避免同时展开把小窗口挤满 */
function togglePanel(name) {
  const map = { stats: showStats, history: showHistory, theme: showTheme }
  const target = map[name]
  if (!target) return
  const next = !target.value
  Object.values(map).forEach((item) => {
    item.value = false
  })
  target.value = next
}

function openStats() {
  showStats.value = true
  showHistory.value = false
  showTheme.value = false
}

function handleSelectTheme(key) {
  if (THEMES.some((item) => item.key === key)) settings.value.theme = key
}

function trigger() {
  if (busy.value) return

  if (!canChoose.value) {
    openStats()
    showToast(options.value.length === 0 ? '先加两个选项吧' : '再加一个就能开始了', { tone: 'warn' })
    return
  }

  sound.warmup()
  activeInstance.value?.trigger()
}

function handleFinish(index, meta = {}) {
  const template = currentTemplate.value
  if (!template) return

  const option = recordPick(index, template.id)
  if (!option) return

  pushHistory({
    templateId: template.id,
    templateName: template.name,
    text: option.text,
    mode: activeMode.value,
    rarity: meta.rarity?.label,
  })

  /* 稀有度越高，揭晓音越长越亮；其他玩法用中档 */
  sound.fanfare(meta.rarity ? RARITY_TIERS.findIndex((tier) => tier.key === meta.rarity.key) : 2)
  showResult(option, meta)
}

function showResult(option, meta) {
  result.value = {
    text: option.text,
    modeKey: activeMode.value,
    rarity: meta?.rarity ?? null,
    slidePast: meta?.slidePast === true,
    count: option.count,
    templateName: currentTemplate.value?.name ?? '',
  }

  clearTimeout(resultTimer)
  resultTimer = setTimeout(closeResult, DURATION.resultAutoClose)
}

function closeResult() {
  clearTimeout(resultTimer)
  result.value = null
}

function retry() {
  closeResult()
  nextTick(trigger)
}

async function copyResult() {
  const text = result.value?.text
  if (!text) return
  const ok = await copyText(text)
  showToast(ok ? `已复制「${text}」` : '复制失败，请手动复制', { tone: ok ? 'success' : 'warn' })
}

/* ==================== 模式与模板 ==================== */

function selectMode(key) {
  if (busy.value) {
    showToast('动画进行中，稍等一下', { tone: 'warn' })
    return
  }
  if (MODE_MAP[key]) activeMode.value = key
}

function handleSelectTemplate(id) {
  if (id === currentTemplateId.value) return
  closeResult()
  busy.value = false
  selectTemplate(id)
  const template = findTemplate(id)
  if (template) activeMode.value = template.defaultMode
}

function handleCreateTemplate() {
  if (!canCreate.value) {
    showToast(`最多创建 ${MAX_TEMPLATES} 个模板`, { tone: 'warn' })
    return
  }
  nameDialog.value = {
    mode: 'create',
    title: '新建模板',
    placeholder: '模板名称，如：今晚吃什么',
    confirmText: '创建',
    initial: '',
  }
}

function handleRenameTemplate(template) {
  nameDialog.value = {
    mode: 'rename',
    id: template.id,
    title: '重命名模板',
    placeholder: '',
    confirmText: '保存',
    initial: template.name,
  }
}

function handleNameSave(name) {
  const dialog = nameDialog.value
  nameDialog.value = null
  if (!dialog) return

  if (dialog.mode === 'create') {
    const res = createTemplate(name)
    showToast(res.ok ? `已创建「${name}」` : '模板数量已达上限', {
      tone: res.ok ? 'success' : 'warn',
    })
    return
  }
  if (renameTemplate(dialog.id, name)) showToast('已重命名', { tone: 'success' })
}

async function handleRemoveTemplate(id) {
  if (templates.value.length <= 1) {
    showToast('至少保留一个模板', { tone: 'warn' })
    return
  }
  const template = findTemplate(id)
  if (!template) return

  const ok = await askConfirm({
    title: `删除模板「${template.name}」？`,
    message: '该模板下的选项与统计记录会一起删除，且无法撤销。',
    confirmText: '删除',
    tone: 'danger',
  })
  if (!ok) return

  removeTemplate(id)
  closeResult()
  showToast(`已删除「${template.name}」`, { tone: 'success' })
}

function handleSetDefaultMode(id, mode) {
  if (!setDefaultMode(id, mode)) return
  showToast(`默认模式已设为「${MODE_MAP[mode].label}」`, { tone: 'success' })
}

function handleReorder(from, to) {
  if (moveTemplate(from, to)) closeResult()
}

/* ==================== 选项管理 ==================== */

function handleAddOption(text) {
  const res = addOption(text)
  if (res.ok) return
  showToast(res.reason === 'limit' ? `每个模板最多 ${MAX_OPTIONS} 个选项` : '请输入内容', {
    tone: 'warn',
  })
}

function handleAddBulk(text) {
  const { added, limitHit } = addOptionsBulk(text)
  if (!added) {
    showToast('没有可导入的内容', { tone: 'warn' })
    return
  }
  showToast(
    limitHit ? `已导入 ${added} 个，已达 ${MAX_OPTIONS} 个上限` : `已导入 ${added} 个选项`,
    { tone: limitHit ? 'warn' : 'success' },
  )
}

function handleRemoveOption(index) {
  const removed = removeOption(index)
  if (!removed) return
  showToast(`已删除「${removed.option.text}」`, {
    actionText: '撤销',
    duration: 5000,
    onAction: () => {
      restoreOption(removed.index, removed.option)
      showToast('已恢复', { tone: 'success' })
    },
  })
}

async function handleClearOptions() {
  if (!options.value.length) return
  const ok = await askConfirm({
    title: '清空全部选项？',
    message: `「${currentTemplate.value?.name}」下的 ${options.value.length} 个选项及统计都会被移除。`,
    confirmText: '清空',
    tone: 'danger',
  })
  if (!ok) return

  const snapshot = clearOptions()
  showToast('已清空选项', {
    actionText: '撤销',
    duration: 5000,
    onAction: () => {
      replaceOptions(snapshot)
      showToast('已恢复', { tone: 'success' })
    },
  })
}

function handleResetCounts() {
  if (resetCounts()) showToast('统计次数已重置', { tone: 'success' })
}

function openEditor(index) {
  editorIndex.value = index
}

function handleEditorSave(patch) {
  const saved = updateOption(editorIndex.value, patch)
  editorIndex.value = -1
  showToast(saved ? '已保存' : '名称不能为空', { tone: saved ? 'success' : 'warn' })
}

/* ==================== 历史记录 ==================== */

async function handleClearHistory() {
  if (!entries.value.length) return
  const ok = await askConfirm({
    title: '清空抽取历史？',
    message: '只删除历史列表，已有的统计次数不受影响。',
    confirmText: '清空',
    tone: 'danger',
  })
  if (!ok) return
  clearHistory()
  showToast('历史已清空', { tone: 'success' })
}

async function handleCopyHistory(entry) {
  const ok = await copyText(entry.text)
  showToast(ok ? `已复制「${entry.text}」` : '复制失败', { tone: ok ? 'success' : 'warn' })
}

/* ==================== 音效与引导 ==================== */

function toggleSound() {
  settings.value.sound = !settings.value.sound
  if (settings.value.sound) {
    sound.warmup()
    sound.tick(0)
    showToast('音效已开启', { tone: 'success' })
  } else {
    showToast('音效已关闭')
  }
}

function closeIntro() {
  introVisible.value = false
  settings.value.introSeen = true
}

/* ==================== 快捷键 ==================== */

function handleEscape() {
  if (result.value) return closeResult()
  if (nameDialog.value) return void (nameDialog.value = null)
  if (editorIndex.value >= 0) return void (editorIndex.value = -1)
  if (confirmState.value) return settleConfirm(false)
  if (introVisible.value) return closeIntro()
  if (showTheme.value) return void (showTheme.value = false)
  if (showHistory.value) return void (showHistory.value = false)
  if (showStats.value) showStats.value = false
}

useKeyboard({
  onTrigger: trigger,
  onSelectMode: (index) => {
    const mode = MODES[index]
    if (mode) selectMode(mode.key)
  },
  onEscape: handleEscape,
})

/* ==================== 生命周期 ==================== */

onMounted(() => {
  loadTemplates()
  const template = currentTemplate.value
  if (template) activeMode.value = template.defaultMode
  if (!settings.value.introSeen) introVisible.value = true
})

onBeforeUnmount(() => clearTimeout(resultTimer))

/* 切换模板时重置动画状态，避免上一次的旋转/滚动残留 */
watch(currentTemplateId, () => {
  busy.value = false
})
</script>

<template>
  <div class="choose-app" :data-theme="settings.theme">
    <AppHeader
      :sound-on="settings.sound"
      :can-create="canCreate"
      :theme="settings.theme"
      :subtitle="subtitle"
      @toggle-sound="toggleSound"
      @open-theme="togglePanel('theme')"
      @open-history="togglePanel('history')"
      @open-stats="togglePanel('stats')"
      @create-template="handleCreateTemplate"
    />

    <TemplateBar
      :templates="templates"
      :current-id="currentTemplateId"
      :can-create="canCreate"
      @select="handleSelectTemplate"
      @rename="handleRenameTemplate"
      @remove="handleRemoveTemplate"
      @set-mode="handleSetDefaultMode"
      @reorder="handleReorder"
      @create="handleCreateTemplate"
    />

    <ModeTabs :active="activeMode" :disabled="busy" @update:active="selectMode" />

    <Transition name="panel">
      <StatsPanel
        v-if="showStats"
        :template-name="currentTemplate?.name"
        :stats="optionStats"
        :can-add="(currentTemplate?.options.length ?? 0) < MAX_OPTIONS"
        @add="handleAddOption"
        @add-bulk="handleAddBulk"
        @reset-counts="handleResetCounts"
        @clear-options="handleClearOptions"
        @edit="openEditor"
        @remove="handleRemoveOption"
        @close="showStats = false"
      />
    </Transition>

    <Transition name="panel">
      <HistoryPanel
        v-if="showHistory"
        :entries="entries"
        @close="showHistory = false"
        @clear="handleClearHistory"
        @remove="removeHistory"
        @copy="handleCopyHistory"
      />
    </Transition>

    <Transition name="panel">
      <ThemeBar
        v-if="showTheme"
        :active="settings.theme"
        @select="handleSelectTheme"
        @close="showTheme = false"
      />
    </Transition>

    <Transition name="panel">
      <div v-if="!canChoose" class="empty-hint">
        <span class="empty-hint-icon">📝</span>
        <div class="empty-hint-body">
          <strong>{{ currentTemplate?.name || '当前模板' }}</strong>
          <span>{{ options.length === 0 ? '还是空的' : '只有 1 个选项' }}，至少 2 个才能开始</span>
        </div>
        <button class="ui-btn ui-btn--primary" @click="openStats">去添加</button>
      </div>
    </Transition>

    <main class="mode-stage">
      <WheelMode
        v-if="activeMode === 'wheel'"
        :key="`wheel-${currentTemplateId}`"
        ref="wheelRef"
        :options="options"
        @finish="handleFinish"
        @update:busy="busy = $event"
      />
      <BlocksMode
        v-else-if="activeMode === 'blocks'"
        :key="`blocks-${currentTemplateId}`"
        ref="blocksRef"
        :options="options"
        @finish="handleFinish"
        @update:busy="busy = $event"
      />
      <CsgoMode
        v-else-if="activeMode === 'csgo'"
        :key="`csgo-${currentTemplateId}`"
        ref="csgoRef"
        :options="options"
        @finish="handleFinish"
        @update:busy="busy = $event"
      />
      <TarotMode
        v-else
        :key="`tarot-${currentTemplateId}`"
        ref="tarotRef"
        :options="options"
        @finish="handleFinish"
        @update:busy="busy = $event"
      />
    </main>

    <footer class="app-foot">
      <span><kbd>空格</kbd> 开始</span>
      <span class="app-foot-sep">·</span>
      <span><kbd>1</kbd>–<kbd>4</kbd> 切换模式</span>
      <span class="app-foot-sep">·</span>
      <button class="app-foot-link" @click="introVisible = true">查看玩法说明</button>
    </footer>

    <ResultOverlay
      :result="result"
      @close="closeResult"
      @copy="copyResult"
      @retry="retry"
    />

    <OptionEditor
      :option="editorOption"
      :total-weight="totalWeight"
      @save="handleEditorSave"
      @close="editorIndex = -1"
    />

    <NameDialog :state="nameDialog" @save="handleNameSave" @close="nameDialog = null" />

    <ConfirmDialog
      :state="confirmState"
      @confirm="settleConfirm(true)"
      @cancel="settleConfirm(false)"
    />

    <IntroDialog :visible="introVisible" @close="closeIntro" />

    <ToastLayer :toast="toast" @action="runToastAction" @close="dismissToast" />
  </div>
</template>

<style scoped>
.choose-app {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: 56px;
  color: var(--c-text);
  font-family: var(--font-sans);
  background-color: var(--c-bg);
  background-image:
    radial-gradient(circle at 12% 0%, var(--halo-a), transparent 42%),
    radial-gradient(circle at 88% 8%, var(--halo-b), transparent 40%),
    radial-gradient(circle at 50% 100%, var(--halo-c), transparent 46%);
  user-select: none;
  -webkit-user-select: none;
  transition: background-color var(--dur-slow) var(--ease-out);
}

.mode-stage {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  flex: 1;
  min-height: 0;
  padding: 6px 18px 24px;
  /* 窗口很矮时允许整体滚动，绝不让玩法区域被压扁 */
  overflow-y: auto;
}

/* 空状态提示 */
.empty-hint {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 0 18px 12px;
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: var(--c-primary-soft);
  border: 1px dashed var(--c-primary);
}

.empty-hint-icon {
  font-size: 20px;
}

.empty-hint-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.empty-hint-body strong {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--c-text);
}

.empty-hint-body span {
  font-size: 11px;
  color: var(--c-text-2);
}

.empty-hint .ui-btn {
  padding: 7px 15px;
  font-size: 12px;
}

/* 底部快捷键提示 */
.app-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 18px;
  font-size: 10.5px;
  color: var(--c-text-3);
}

.app-foot kbd {
  padding: 1px 6px;
  border-radius: 5px;
  font-family: inherit;
  font-size: 10px;
  font-weight: 700;
  color: var(--c-text-2);
  background: var(--c-surface-3);
  border: 1px solid var(--c-border);
}

.app-foot-sep {
  opacity: 0.5;
}

.app-foot-link {
  font-size: 10.5px;
  color: var(--c-primary-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 面板展开/收起 */
.panel-enter-active,
.panel-leave-active {
  transition:
    opacity var(--dur) var(--ease-out),
    transform var(--dur) var(--ease-out);
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
