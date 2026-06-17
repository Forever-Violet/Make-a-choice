<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'

// ==================== 常量 ====================
const DB_KEY = 'choose_templates'
const MAX_TEMPLATES = 10
const MAX_OPTIONS = 50
const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  '#F8C471', '#82E0AA', '#F1948A', '#AED6F1', '#D7BDE2',
  '#A3E4D7', '#FAD7A0', '#ABEBC6', '#F9E79F', '#A9CCE3'
]

// ==================== 数据模型 ====================
const templates = ref([])
const currentTemplateId = ref(null)
const editingOptionIndex = ref(-1)
const toastMsg = ref('')

// 模板表单
const newTemplateName = ref('')
const newOptionText = ref('')
const showTemplateForm = ref(false)
const editOptionText = ref('')
const editTemplateTarget = ref(null)

// 模式
const activeMode = ref('wheel')
const modes = [
  { key: 'wheel', label: '幸运转盘', icon: '🎡' },
  { key: 'blocks', label: '随机方块', icon: '🎲' },
  { key: 'dice', label: '点数骰子', icon: '🎯' },
]

// 动画 & 结果状态
const spinning = ref(false)
const result = ref(null)
const resultVisible = ref(false)
const blockHighlight = ref(-1)
const diceValue = ref(null)
const diceRolling = ref(false)
const wheelRotation = ref(0)

// Canvas 引用
const wheelCanvas = ref(null)

// 统计面板
const showStats = ref(false)

// ==================== 持久化（localStorage + uTools dbStorage） ====================
function flashToast(msg) {
  toastMsg.value = msg
  setTimeout(() => { toastMsg.value = '' }, 2000)
}

function saveTemplates() {
  const json = JSON.stringify(templates.value)
  localStorage.setItem(DB_KEY, json)
  console.log('[save] localStorage ✔')
  // 写入 uTools dbStorage
  if (window.utools && window.utools.dbStorage) {
    try {
      // JSON 序列化脱去 Vue 响应式 Proxy，否则 structured clone 报错
      window.utools.dbStorage.setItem(DB_KEY, JSON.parse(JSON.stringify(templates.value)))
      // 回读验证
      const verify = window.utools.dbStorage.getItem(DB_KEY)
      console.log('[save] dbStorage ✔, verify:', verify ? `got ${verify.length} templates` : 'null')
    } catch (e) {
      console.error('[save] dbStorage ✘ error:', e.message || e)
    }
  } else {
    console.warn('[save] dbStorage ✘ not available. utools:', !!window.utools, 'utools.dbStorage:', !!window.utools?.dbStorage)
  }
}

function loadTemplates() {
  let data = null
  let source = 'none'
  // 优先从 uTools dbStorage 加载（个人数据面板可见）
  if (window.utools && window.utools.dbStorage) {
    try {
      data = window.utools.dbStorage.getItem(DB_KEY)
      console.log('[load] dbStorage:', data ? `got ${data.length} templates` : 'null')
      if (data) source = 'dbStorage'
    } catch (e) {
      console.error('[load] dbStorage error:', e.message || e)
    }
  } else {
    console.warn('[load] dbStorage not available. utools:', !!window.utools, 'utools.dbStorage:', !!window.utools?.dbStorage)
  }
  // 没拿到则用 localStorage
  if (!data) {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      try { data = JSON.parse(raw) } catch (e) { data = null }
    }
    console.log('[load] localStorage:', data ? `got ${data.length} templates` : 'null')
    if (data) source = 'localStorage'
  }
  // 如果 dbStorage 有数据但 localStorage 没有，同步一下
  if (data && !localStorage.getItem(DB_KEY)) {
    localStorage.setItem(DB_KEY, JSON.stringify(data))
    console.log('[load] synced dbStorage → localStorage')
  }
  console.log('[load] final source:', source, '| total templates:', data?.length || 0)
  templates.value = Array.isArray(data) && data.length > 0 ? data : []
  if (templates.value.length === 0) {
    templates.value = [{
      id: 'default',
      name: '午餐吃什么',
      options: [
        { text: '麻辣烫', count: 0 }, { text: '黄焖鸡', count: 0 },
        { text: '炸鸡汉堡', count: 0 }, { text: '兰州拉面', count: 0 },
        { text: '沙县小吃', count: 0 }, { text: '麻辣香锅', count: 0 },
      ]
    }]
    saveTemplates()
  }
  if (!currentTemplateId.value) {
    currentTemplateId.value = templates.value[0]?.id || null
  }
}

// ==================== 模板管理 ====================
function selectTemplate(id) {
  currentTemplateId.value = id
  clearResult()
}

function openCreateTemplate() {
  if (templates.value.length >= MAX_TEMPLATES) {
    flashToast(`最多创建 ${MAX_TEMPLATES} 个模板`)
    return
  }
  newTemplateName.value = ''
  editTemplateTarget.value = null
  showTemplateForm.value = true
}

function openRenameTemplate(template) {
  newTemplateName.value = template.name
  editTemplateTarget.value = template
  showTemplateForm.value = true
}

function confirmTemplate() {
  const name = newTemplateName.value.trim()
  if (!name) return

  if (editTemplateTarget.value) {
    // 重命名
    editTemplateTarget.value.name = name
    editTemplateTarget.value = null
  } else {
    // 新建
    if (templates.value.length >= MAX_TEMPLATES) {
      flashToast(`最多创建 ${MAX_TEMPLATES} 个模板`)
      return
    }
    const id = Date.now().toString()
    templates.value.push({ id, name, options: [] })
    currentTemplateId.value = id
  }
  newTemplateName.value = ''
  showTemplateForm.value = false
  saveTemplates()
}

function deleteTemplate(id) {
  if (templates.value.length <= 1) return
  templates.value = templates.value.filter(t => t.id !== id)
  if (currentTemplateId.value === id) {
    currentTemplateId.value = templates.value[0]?.id || null
  }
  saveTemplates()
}

// ==================== 选项管理 ====================
function addOption() {
  const text = newOptionText.value.trim()
  if (!text || !currentTemplate.value) return
  if (currentTemplate.value.options.length >= MAX_OPTIONS) {
    flashToast(`每个模板最多 ${MAX_OPTIONS} 个选项`)
    return
  }
  currentTemplate.value.options.push({ text, count: 0 })
  newOptionText.value = ''
  saveTemplates()
}

function removeOption(index) {
  if (!currentTemplate.value) return
  currentTemplate.value.options.splice(index, 1)
  editingOptionIndex.value = -1
  saveTemplates()
}

function startEditOption(index) {
  editingOptionIndex.value = index
  editOptionText.value = currentTemplate.value.options[index].text
}

function saveEditOption(index) {
  const text = editOptionText.value.trim()
  if (!text) return
  currentTemplate.value.options[index].text = text
  editingOptionIndex.value = -1
  editOptionText.value = ''
  saveTemplates()
}

function cancelEditOption() {
  editingOptionIndex.value = -1
  editOptionText.value = ''
}

function resetStats() {
  if (!currentTemplate.value) return
  currentTemplate.value.options.forEach(o => o.count = 0)
  saveTemplates()
  flashToast('统计数据已重置')
}

// ==================== 计算属性 ====================
const currentTemplate = computed(() => {
  return templates.value.find(t => t.id === currentTemplateId.value) || null
})

const options = computed(() => {
  return currentTemplate.value?.options || []
})

const hasOptions = computed(() => options.value.length >= 2)

// ==================== 结果记录 ====================
function recordResult(optionIndex) {
  if (!currentTemplate.value || optionIndex < 0) return
  currentTemplate.value.options[optionIndex].count++
  result.value = currentTemplate.value.options[optionIndex].text
  resultVisible.value = true
  saveTemplates()
  setTimeout(() => { resultVisible.value = false }, 4000)
}

function clearResult() {
  result.value = null; resultVisible.value = false
  blockHighlight.value = -1
  diceValue.value = null; diceRolling.value = false
}

// ==================== 模式1: 转盘（修复坐标BUG + 停住指针） ====================
function drawWheel() {
  const canvas = wheelCanvas.value
  if (!canvas) return
  // 选项不足时清空画布，避免残留上一个模板的转盘
  if (options.value.length < 2) {
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    return
  }
  const ctx = canvas.getContext('2d')
  const dpr = window.devicePixelRatio || 1
  const size = 320
  canvas.width = size * dpr
  canvas.height = size * dpr
  canvas.style.width = size + 'px'
  canvas.style.height = size + 'px'
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, size, size)
  // 应用累计旋转角度（保证指针停在选中项）
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.rotate(wheelRotation.value)
  drawWheelSegments(ctx, size)
  ctx.restore()
  // 固定指针（始终在顶部）
  drawPointer(ctx, size)
}

function drawWheelSegments(ctx, size) {
  // 以(0,0)为中心画转盘，适配旋转变换
  const r = size / 2 - 8, n = options.value.length
  const angle = (2 * Math.PI) / n
  options.value.forEach((opt, i) => {
    const startAngle = i * angle - Math.PI / 2
    const endAngle = startAngle + angle
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, r, startAngle, endAngle)
    ctx.closePath()
    ctx.fillStyle = COLORS[i % COLORS.length]
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2
    ctx.stroke()
    // 文字
    ctx.save()
    ctx.rotate(startAngle + angle / 2)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#fff'
    ctx.font = `bold ${Math.max(12, Math.min(16, Math.floor(200 / n)))}px "PingFang SC","Microsoft YaHei",sans-serif`
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 2
    const text = opt.text.length > 4 ? opt.text.slice(0, 4) + '..' : opt.text
    ctx.fillText(text, r - 16, 5)
    ctx.restore()
  })
  // 中心圆
  ctx.beginPath()
  ctx.arc(0, 0, 22, 0, 2 * Math.PI)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.fillStyle = '#333'
  ctx.font = 'bold 14px "PingFang SC","Microsoft YaHei",sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('GO', 0, 0)
}

function drawPointer(ctx, size) {
  const cx = size / 2
  ctx.beginPath()
  ctx.moveTo(cx, 8)
  ctx.lineTo(cx - 14, 0)
  ctx.lineTo(cx + 14, 0)
  ctx.closePath()
  ctx.fillStyle = '#FF4757'
  ctx.fill()
}

function spinWheel() {
  if (spinning.value || options.value.length < 2) return
  spinning.value = true
  clearResult()

  const canvas = wheelCanvas.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const dpr = window.devicePixelRatio || 1
  const size = 320, cx = size / 2, cy = size / 2

  const targetIndex = Math.floor(Math.random() * options.value.length)
  const anglePerOption = (2 * Math.PI) / options.value.length
  const extraRounds = 5 + Math.floor(Math.random() * 5)
  // 目标扇区圆心角
  const targetMidAngle = targetIndex * anglePerOption + anglePerOption / 2
  // 将目标扇区转到指针(-π/2)处：需补偿当前已累计的角度
  // targetMidAngle + wheelRotation + delta = 0 (mod 2π) → delta = -targetMidAngle - wheelRotation
  let rawAngle = (-(targetMidAngle + wheelRotation.value)) % (2 * Math.PI)
  if (rawAngle < 0) rawAngle += 2 * Math.PI
  const spinDelta = extraRounds * 2 * Math.PI + rawAngle

  const startRotation = wheelRotation.value
  const endRotation = startRotation + spinDelta

  const duration = 3000 + Math.random() * 1000
  const startTime = performance.now()

  function animate(now) {
    const elapsed = now - startTime
    const progress = Math.min(elapsed / duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    const currentRotation = startRotation + spinDelta * eased

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(currentRotation)
    drawWheelSegments(ctx, size)
    ctx.restore()
    drawPointer(ctx, size)

    if (progress < 1) {
      requestAnimationFrame(animate)
    } else {
      wheelRotation.value = endRotation // 保持角度，指针停在选中的扇区
      spinning.value = false
      recordResult(targetIndex)
    }
  }

  requestAnimationFrame(animate)
}

// ==================== 模式2: 随机方块 ====================
function shuffleBlocks() {
  if (spinning.value || options.value.length < 2) return
  spinning.value = true
  clearResult()

  const totalHops = 20 + Math.floor(Math.random() * 15)
  const targetIndex = Math.floor(Math.random() * options.value.length)
  let count = 0

  const timer = setInterval(() => {
    let next
    do { next = Math.floor(Math.random() * options.value.length) }
    while (next === blockHighlight.value && options.value.length > 1)
    blockHighlight.value = next
    count++
    if (count >= totalHops) {
      clearInterval(timer)
      blockHighlight.value = targetIndex
      setTimeout(() => {
        spinning.value = false
        recordResult(targetIndex)
      }, 500)
    }
  }, 80)
}

// ==================== 模式4: 骰子 ====================
function rollDice() {
  if (spinning.value || options.value.length < 2) return
  spinning.value = true
  clearResult()
  diceRolling.value = true

  const targetIndex = Math.floor(Math.random() * options.value.length)
  const totalRolls = 12 + Math.floor(Math.random() * 8)
  let count = 0

  const timer = setInterval(() => {
    diceValue.value = Math.floor(Math.random() * options.value.length)
    count++
    if (count >= totalRolls) {
      clearInterval(timer)
      diceValue.value = targetIndex
      diceRolling.value = false
      setTimeout(() => {
        spinning.value = false
        recordResult(targetIndex)
      }, 400)
    }
  }, 100)
}

// ==================== 生命周期 ====================
onMounted(() => {
  console.log('[init] ===== 帮你选择 启动 =====')
  console.log('[init] window.utools:', typeof window.utools !== 'undefined')
  console.log('[init] utools.dbStorage:', typeof window.utools?.dbStorage !== 'undefined')
  console.log('[init] utools.db:', typeof window.utools?.db !== 'undefined')
  console.log('[init] localStorage key:', localStorage.getItem(DB_KEY) ? 'exists' : 'none')
  loadTemplates()
  nextTick(() => {
    if (activeMode.value === 'wheel') drawWheel()
  })
})

watch(options, () => {
  nextTick(() => { if (activeMode.value === 'wheel') drawWheel() })
}, { deep: true })

watch(activeMode, () => {
  clearResult()
  spinning.value = false
  blockHighlight.value = -1
  diceValue.value = null; diceRolling.value = false
  nextTick(() => { if (activeMode.value === 'wheel') drawWheel() })
})

const getOptionColor = (i) => COLORS[i % COLORS.length]

// 计算最多抽中次数（进度条基准）
const maxCount = computed(() => {
  if (!currentTemplate.value) return 1
  const counts = currentTemplate.value.options.map(o => o.count)
  return Math.max(...counts, 1)
})
</script>

<template>
  <div class="choose-app">
    <!-- 顶部导航栏 -->
    <header class="choose-header">
      <div class="header-left">
        <h1 class="app-title">帮你选择</h1>
      </div>
      <div class="header-right">
        <button class="btn-icon" @click="showStats = !showStats" title="统计与管理">
          <span class="icon">📊</span>
        </button>
        <button class="btn-icon" @click="openCreateTemplate()" title="新建模板">
          <span class="icon">＋</span>
        </button>
      </div>
    </header>

    <!-- 模板选择器 -->
    <div class="template-bar">
      <div class="template-list">
        <div
          v-for="t in templates"
          :key="t.id"
          class="template-chip"
          :class="{ active: t.id === currentTemplateId }"
          @click="selectTemplate(t.id)"
          @dblclick="openRenameTemplate(t)"
        >
          <span class="template-name">{{ t.name }}</span>
          <span v-if="templates.length > 1" class="template-del" @click.stop="deleteTemplate(t.id)">×</span>
        </div>
      </div>
    </div>

    <!-- 新建/重命名模板弹窗 -->
    <div v-if="showTemplateForm" class="modal-overlay" @click.self="showTemplateForm = false">
      <div class="modal-content">
        <h3>{{ editTemplateTarget ? '重命名模板' : '新建模板' }}</h3>
        <input
          ref="templateNameInput"
          v-model="newTemplateName"
          class="input"
          :placeholder="editTemplateTarget ? '' : '模板名称，如：今晚吃什么'"
          @keyup.enter="confirmTemplate"
        />
        <div class="modal-actions">
          <button @click="showTemplateForm = false" class="btn-secondary">取消</button>
          <button @click="confirmTemplate" class="btn-primary">确定</button>
        </div>
      </div>
    </div>

    <!-- 统计与管理面板 -->
    <div v-if="showStats" class="stats-panel">
      <h3>
        <span v-if="currentTemplate">{{ currentTemplate.name }}</span>
        <span v-else>统计</span>
        <span class="stats-hint">(双击列表项可编辑，模板双击标题可重命名)</span>
        <button class="btn-reset" @click="resetStats" title="重置所有统计次数">🔄 重置</button>
      </h3>
      <div v-if="currentTemplate && currentTemplate.options.length > 0" class="stats-list">
        <div v-for="(opt, i) in currentTemplate.options" :key="i" class="stats-item">
          <span class="stats-rank" :style="{ background: getOptionColor(i) }">{{ i + 1 }}</span>
          <span v-if="editingOptionIndex === i" class="stats-edit-wrap">
            <input
              v-model="editOptionText"
              class="input-sm"
              @keyup.enter="saveEditOption(i)"
              @keyup.escape="cancelEditOption"
              autofocus
            />
            <button class="btn-xs btn-primary" style="margin-left:2px" @click="saveEditOption(i)">✓</button>
          </span>
          <span v-else class="stats-name" @dblclick="startEditOption(i)">{{ opt.text }}</span>
          <span class="stats-bar-wrap">
            <span class="stats-bar" :style="{ width: (opt.count / maxCount * 100) + '%', background: getOptionColor(i) }"></span>
          </span>
          <span class="stats-count-num">{{ opt.count }} 次</span>
          <button class="btn-xs btn-danger" @click="removeOption(i)" title="删除">×</button>
        </div>
      </div>
      <div v-else class="stats-empty">暂无选项，在下方添加吧～</div>
      <!-- 添加选项行 -->
      <div class="add-option-row">
        <input
          v-model="newOptionText"
          class="input flex-1"
          :placeholder="currentTemplate && currentTemplate.options.length >= MAX_OPTIONS ? `每个模板最多${MAX_OPTIONS}个选项` : '添加新选项...'"
          @keyup.enter="addOption"
        />
        <button @click="addOption" class="btn-primary btn-sm" :disabled="currentTemplate && currentTemplate.options.length >= MAX_OPTIONS">添加</button>
      </div>
    </div>

    <!-- 模式切换标签 -->
    <nav class="mode-tabs">
      <button
        v-for="mode in modes"
        :key="mode.key"
        class="mode-tab"
        :class="{ active: activeMode === mode.key }"
        @click="activeMode = mode.key"
        :disabled="spinning"
      >
        <span class="mode-icon">{{ mode.icon }}</span>
        <span class="mode-label">{{ mode.label }}</span>
      </button>
    </nav>

    <!-- Toast 提示 -->
    <Transition name="fade">
      <div v-if="toastMsg" class="toast-top">{{ toastMsg }}</div>
    </Transition>

    <!-- 模式内容区 -->
    <main class="mode-content">
      <!-- 转盘 -->
      <div v-if="activeMode === 'wheel'" class="wheel-mode">
        <div class="wheel-container">
          <canvas ref="wheelCanvas" class="wheel-canvas"></canvas>
        </div>
        <button class="btn-action" :disabled="!hasOptions || spinning" @click="spinWheel">
          {{ spinning ? '转动中...' : '🎡 开始转动' }}
        </button>
      </div>

      <!-- 随机方块 -->
      <div v-if="activeMode === 'blocks'" class="blocks-mode">
        <div class="blocks-scroll">
          <div class="blocks-grid" :style="{ gridTemplateColumns: `repeat(${Math.min(options.length, 5)}, 1fr)` }">
            <div
              v-for="(opt, i) in options" :key="i"
              class="block" :class="{ highlight: blockHighlight === i }"
              :style="{ '--block-color': getOptionColor(i) }"
            >
              <span class="block-text">{{ opt.text }}</span>
              <span class="block-emoji">{{ ['🎉','✨','🌟','💫','🔥','🎯','💎','🍀'][i % 8] }}</span>
            </div>
          </div>
        </div>
        <button class="btn-action" :disabled="!hasOptions || spinning" @click="shuffleBlocks">
          {{ spinning ? '随机中...' : '🎲 随机选择' }}
        </button>
      </div>

      <!-- 骰子 -->
      <div v-if="activeMode === 'dice'" class="dice-mode">
        <div class="dice-table">
          <div class="dice-area">
            <div class="dice" :class="{ rolling: diceRolling }">
              <span v-if="diceValue !== null" class="dice-result">{{ options[diceValue]?.text || '?' }}</span>
              <span v-else class="dice-placeholder">🎯</span>
            </div>
          </div>
          <div class="dice-options">
            <div
              v-for="(opt, i) in options" :key="i"
              class="dice-option" :class="{ active: diceValue === i && !diceRolling }"
              :style="{ '--opt-color': getOptionColor(i) }"
            >
              <span class="dice-opt-index">{{ i + 1 }}</span>
              <span class="dice-opt-text">{{ opt.text }}</span>
            </div>
          </div>
        </div>
        <button class="btn-action" :disabled="!hasOptions || spinning" @click="rollDice">
          {{ spinning ? '掷骰中...' : '🎯 掷出骰子' }}
        </button>
      </div>
    </main>

    <!-- 结果弹窗 -->
    <Transition name="result-fade">
      <div v-if="resultVisible && result" class="result-toast">
        <div class="result-content">
          <span class="result-emoji">🎉</span>
          <span class="result-text">选中了：<strong>{{ result }}</strong></span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style>
/* ==================== 全局变量 ==================== */
.choose-app {
  --bg: #f8fafc; --bg-card: #ffffff; --text: #1e293b; --text-secondary: #64748b;
  --border: #e2e8f0; --shadow: 0 1px 3px rgba(0,0,0,0.08);
  --shadow-lg: 0 10px 25px rgba(0,0,0,0.1);
  --primary: #6366f1; --primary-hover: #4f46e5;
  --danger: #ef4444; --danger-hover: #dc2626;
  --radius: 12px; --radius-sm: 8px; --transition: 0.2s ease;
  font-family: "PingFang SC","Microsoft YaHei","Helvetica Neue",sans-serif;
  color: var(--text); background: var(--bg); min-height: 100vh;
  display: flex; flex-direction: column;
  padding-bottom: 20px; user-select: none; -webkit-user-select: none;
}
@media (prefers-color-scheme: dark) {
  .choose-app {
    --bg: #0f172a; --bg-card: #1e293b; --text: #e2e8f0;
    --text-secondary: #94a3b8; --border: #334155;
    --shadow: 0 1px 3px rgba(0,0,0,0.3); --shadow-lg: 0 10px 25px rgba(0,0,0,0.4);
  }
}

/* ==================== Header ==================== */
.choose-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; background: var(--bg-card); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
.app-title { font-size: 17px; font-weight: 700; background: linear-gradient(135deg,#6366f1,#8b5cf6,#ec4899); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; margin:0; }
.header-right { display: flex; gap: 6px; }
.btn-icon { width: 34px; height: 34px; border-radius: 50%; background: var(--bg); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all var(--transition); color: var(--text); padding: 0; line-height: 1; font-size: 18px; font-weight: 700; }
.btn-icon:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
.btn-icon .icon { font-size: 15px; }

/* ==================== Toast ==================== */
.toast-top { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 999; padding: 8px 20px; background: var(--text); color: var(--bg); border-radius: 20px; font-size: 13px; font-weight: 500; box-shadow: var(--shadow-lg); pointer-events: none; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* ==================== Template Bar ==================== */
.template-bar { padding: 8px 16px 0; overflow-x: auto; }
.template-list { display: flex; gap: 6px; }
.template-chip { display: inline-flex; align-items: center; gap: 4px; padding: 5px 12px; border-radius: 18px; background: var(--bg-card); border: 1.5px solid var(--border); cursor: pointer; font-size: 12px; white-space: nowrap; transition: all var(--transition); flex-shrink: 0; }
.template-chip.active { background: var(--primary); border-color: var(--primary); color: #fff; }
.template-chip:hover { box-shadow: var(--shadow); }
.template-del { font-size: 15px; font-weight: 700; opacity: 0.4; margin-left: 2px; }
.template-chip.active .template-del { opacity: 0.8; }
.template-del:hover { opacity: 1; color: #fff; }

/* ==================== Modal ==================== */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 200; }
.modal-content { background: var(--bg-card); border-radius: var(--radius); padding: 24px; min-width: 280px; max-width: 90vw; box-shadow: var(--shadow-lg); }
.modal-content h3 { margin: 0 0 14px; font-size: 15px; }
.modal-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }

/* ==================== Stats Panel ==================== */
.stats-panel { margin: 10px 16px; padding: 14px 16px; background: var(--bg-card); border-radius: var(--radius); box-shadow: var(--shadow); border: 1px solid var(--border); }
.stats-panel h3 { margin: 0 0 10px; font-size: 14px; display: flex; align-items: center; gap: 8px; }
.stats-hint { font-size: 11px; color: var(--text-secondary); font-weight: 400; }
.btn-reset { margin-left: auto; padding: 3px 10px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg); color: var(--text-secondary); cursor: pointer; font-size: 11px; transition: all var(--transition); line-height: 1.5; }
.btn-reset:hover { border-color: var(--danger); color: var(--danger); background: var(--bg-card); }
.stats-list { display: flex; flex-direction: column; gap: 5px; max-height: 260px; overflow-y: auto; }
.stats-item { display: flex; align-items: center; gap: 6px; padding: 3px 0; }
.stats-rank { width: 20px; height: 20px; border-radius: 5px; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: #fff; flex-shrink: 0; }
.stats-name { width: 80px; flex-shrink: 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.stats-edit-wrap { width: 80px; flex-shrink: 0; display: flex; align-items: center; }
.input-sm { width: 100%; padding: 1px 4px; border: 1px solid var(--primary); border-radius: 3px; font-size: 11px; outline: none; background: var(--bg); color: var(--text); }
.stats-bar-wrap { flex: 1; height: 6px; background: var(--bg); border-radius: 3px; overflow: hidden; }
.stats-bar { display: block; height: 100%; border-radius: 3px; transition: width 0.5s ease; min-width: 2px; }
.stats-count-num { font-size: 11px; color: var(--text-secondary); width: 30px; text-align: right; flex-shrink: 0; }
.stats-empty { color: var(--text-secondary); font-size: 12px; text-align: center; padding: 16px; }
.add-option-row { display: flex; gap: 6px; margin-top: 10px; }

/* ==================== Mode Tabs ==================== */
.mode-tabs { display: flex; gap: 5px; padding: 10px 16px; overflow-x: auto; }
.mode-tab { display: flex; align-items: center; gap: 3px; padding: 6px 14px; border-radius: 18px; border: 1.5px solid var(--border); background: var(--bg-card); cursor: pointer; font-size: 12px; color: var(--text-secondary); transition: all var(--transition); white-space: nowrap; flex-shrink: 0; line-height: 1.4; }
.mode-tab.active { background: var(--primary); border-color: var(--primary); color: #fff; box-shadow: 0 4px 12px rgba(99,102,241,0.3); }
.mode-tab:hover:not(.active):not(:disabled) { border-color: var(--primary); color: var(--text); }
.mode-tab:disabled { cursor: not-allowed; opacity: 0.5; }
.mode-icon { font-size: 15px; }
.mode-label { font-size: 12px; font-weight: 500; }

/* ==================== Mode Content ==================== */
.mode-content {
  padding: 0 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-height: 0;
}

/* --- Wheel --- */
.wheel-mode { display: flex; flex-direction: column; align-items: center; gap: 16px; }
.wheel-container { position: relative; width: 300px; height: 300px; border-radius: 50%; box-shadow: 0 6px 24px rgba(0,0,0,0.1); }
.wheel-canvas { display: block; width: 300px; height: 300px; }

/* --- Blocks --- */
.blocks-mode { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
.blocks-scroll { max-height: 360px; overflow-y: auto; width: 100%; max-width: 420px; padding: 2px; }
.blocks-grid { display: grid; gap: 8px; width: 100%; }
.block { background: var(--block-color,#6366f1); border-radius: var(--radius); padding: 12px 6px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; transition: all 0.12s ease; min-height: 80px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
.block-text { font-size: 12px; font-weight: 600; color: #fff; text-align: center; word-break: break-all; line-height: 1.2; }
.block-emoji { font-size: 16px; }
.block.highlight { transform: scale(1.15); box-shadow: 0 0 0 4px #fff, 0 0 20px var(--block-color), 0 6px 16px rgba(0,0,0,0.2); z-index: 10; animation: blockPulse 0.3s ease-in-out; }
@keyframes blockPulse { 0%,100%{transform:scale(1.15)} 50%{transform:scale(1.22)} }

/* --- Dice --- */
.dice-mode { display: flex; flex-direction: column; align-items: center; gap: 16px; }
.dice-table { width: 100%; max-width: 380px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.dice-area { perspective: 400px; }
.dice { width: 120px; height: 120px; background: linear-gradient(145deg,#fff,#f1f5f9); border-radius: 18px; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 20px rgba(0,0,0,0.1), inset 0 2px 4px rgba(255,255,255,0.6); border: 2px solid #e2e8f0; }
.dice.rolling { animation: diceShake 0.12s ease-in-out infinite; }
@keyframes diceShake { 0%,100%{transform:rotate(0)scale(1)} 25%{transform:rotate(8deg)scale(1.06)} 75%{transform:rotate(-8deg)scale(1.06)} }
.dice-result { font-size: 18px; font-weight: 800; color: #1e293b; text-align: center; padding: 6px; word-break: break-all; }
.dice-placeholder { font-size: 42px; }
.dice-options { width: 100%; display: flex; flex-direction: column; gap: 4px; max-height: 320px; overflow-y: auto; }
.dice-option { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: var(--radius-sm); background: var(--bg-card); border: 2px solid transparent; transition: all var(--transition); }
.dice-option.active { border-color: var(--opt-color,var(--primary)); position: relative; }
.dice-option.active::before { content:''; position: absolute; inset: 0; border-radius: var(--radius-sm); background: var(--opt-color,var(--primary)); opacity: 0.08; pointer-events: none; }
.dice-opt-index { width: 22px; height: 22px; border-radius: 5px; background: var(--opt-color,#6366f1); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink: 0; }
.dice-opt-text { font-size: 12px; font-weight: 500; }

/* ==================== Action Button ==================== */
.btn-action { padding: 10px 36px; font-size: 15px; font-weight: 700; border-radius: 36px; background: linear-gradient(135deg,#6366f1,#8b5cf6); color: #fff; border: none; cursor: pointer; transition: all 0.2s ease; box-shadow: 0 4px 14px rgba(99,102,241,0.35); line-height: 1.5; }
.btn-action:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(99,102,241,0.45); }
.btn-action:active:not(:disabled) { transform: translateY(0); }
.btn-action:disabled { background: #94a3b8; box-shadow: none; cursor: not-allowed; }

/* ==================== Common Buttons ==================== */
.btn-primary { padding: 7px 18px; border-radius: 18px; background: var(--primary); color: #fff; border: none; cursor: pointer; font-size: 12px; font-weight: 600; transition: all var(--transition); line-height: 1.5; }
.btn-primary:hover { background: var(--primary-hover); }
.btn-secondary { padding: 7px 18px; border-radius: 18px; background: var(--bg); color: var(--text); border: 1px solid var(--border); cursor: pointer; font-size: 12px; font-weight: 500; transition: all var(--transition); line-height: 1.5; }
.btn-secondary:hover { background: var(--border); }
.btn-sm { padding: 5px 14px; font-size: 11px; }
.btn-danger { background: var(--danger); }
.btn-danger:hover { background: var(--danger-hover); }
.btn-xs { padding: 1px 6px; border-radius: 3px; font-size: 13px; font-weight: 700; cursor: pointer; border: none; color: #fff; transition: all var(--transition); line-height: 1.4; }

/* ==================== Input ==================== */
.input { padding: 7px 12px; border: 1.5px solid var(--border); border-radius: var(--radius-sm); font-size: 13px; outline: none; transition: all var(--transition); background: var(--bg); color: var(--text); width: 100%; box-sizing: border-box; }
.input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(99,102,241,0.1); }
.flex-1 { flex: 1; }

/* ==================== Result Toast ==================== */
.result-toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 300; pointer-events: none; }
.result-content { display: flex; align-items: center; gap: 8px; padding: 12px 24px; background: var(--bg-card); border-radius: 36px; box-shadow: 0 6px 24px rgba(0,0,0,0.18); border: 1.5px solid var(--border); font-size: 14px; }
.result-emoji { font-size: 22px; animation: bounceEmoji 0.5s ease-in-out; }
@keyframes bounceEmoji { 0%,100%{transform:scale(1)} 50%{transform:scale(1.3)} }
.result-text strong { color: var(--primary); font-size: 15px; }

/* ==================== Transitions ==================== */
.result-fade-enter-active { transition: all 0.4s cubic-bezier(0.34,1.56,0.64,1); }
.result-fade-leave-active { transition: all 0.3s ease; }
.result-fade-enter-from { opacity: 0; transform: translateX(-50%) translateY(16px) scale(0.8); }
.result-fade-leave-to { opacity: 0; transform: translateX(-50%) translateY(8px) scale(0.9); }

/* ==================== Scrollbar ==================== */
.choose-app ::-webkit-scrollbar { height: 3px; width: 3px; }
.choose-app ::-webkit-scrollbar-track { background: transparent; }
.choose-app ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
</style>
