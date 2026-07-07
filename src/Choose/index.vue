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

// CSGO 开箱稀有度配置
const RARITY_TIERS = [
  { key: 'common',    label: '普通', color: '#9e9e9e', bg: 'linear-gradient(135deg, #cfd8dc, #b0bec5)', textColor: '#37474f', weight: 50 },
  { key: 'rare',      label: '稀有', color: '#42a5f5', bg: 'linear-gradient(135deg, #64b5f6, #1e88e5)', textColor: '#fff',    weight: 30 },
  { key: 'epic',      label: '史诗', color: '#ab47bc', bg: 'linear-gradient(135deg, #ce93d8, #8e24aa)', textColor: '#fff',    weight: 12 },
  { key: 'pink',      label: '隐秘', color: '#ec407a', bg: 'linear-gradient(135deg, #f06292, #d81b60)', textColor: '#fff',    weight: 6  },
  { key: 'legendary', label: '传说', color: '#ffb300', bg: 'linear-gradient(135deg, #ffe082, #ff8f00)', textColor: '#3e2723', weight: 2  },
]
const RARITY_TOTAL_WEIGHT = RARITY_TIERS.reduce((s, r) => s + r.weight, 0)

// ==================== 工具函数 ====================

// Mulberry32 伪随机数生成器 —— 可复现的"随机"
function mulberry32(seed) {
  let s = seed | 0
  return function () {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// 每次调用时基于时间戳生成短生命周期的种子随机引擎
function seededRng() {
  return mulberry32(Date.now() ^ (Math.random() * 0xffffffff))
}
function randomInt(rng, n) {
  return Math.floor(rng() * n)
}

// 根据权重分配稀有度
function assignRarity(rng) {
  let roll = rng() * RARITY_TOTAL_WEIGHT
  for (const tier of RARITY_TIERS) {
    roll -= tier.weight
    if (roll <= 0) return tier
  }
  return RARITY_TIERS[0]
}

// cubic-bezier(0.17, 0.67, 0.12, 0.99) 的近似多项式拟合 —— 转盘缓动
function easeWheelCubicBezier(t) {
  // 使用 Newton-Raphson 求解曲线 y(t) = f(x,t) 的数值逼近
  // 更高效：直接采样关键帧插值
  const samples = [0, 0.003, 0.013, 0.035, 0.07, 0.12, 0.19, 0.275, 0.38, 0.50, 0.63, 0.75, 0.85, 0.93, 0.975, 0.995, 1]
  const times   = [0, 0.05,  0.10,  0.15,  0.20, 0.25, 0.30, 0.35,  0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70,  0.75,  1]
  if (t <= 0) return 0
  if (t >= 1) return 1
  let i = 1
  while (i < times.length && times[i] < t) i++
  const t0 = times[i - 1], t1 = times[i]
  const y0 = samples[i - 1], y1 = samples[i]
  const frac = (t - t0) / (t1 - t0)
  return y0 + (y1 - y0) * frac
}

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
  { key: 'wheel',  label: '幸运转盘', icon: '🎡' },
  { key: 'blocks', label: '随机方块', icon: '🎲' },
  { key: 'csgo',   label: 'CS开箱',   icon: '🎰' },
  { key: 'tarot',  label: '塔罗牌',   icon: '🃏' },
]

// 动画 & 结果状态
const spinning = ref(false)
const result = ref(null)
const resultVisible = ref(false)
const blockHighlight = ref(-1)
const wheelRotation = ref(0)

// Canvas 引用
const wheelCanvas = ref(null)

// CSGO 状态
const csgoRarities = ref([])          // 每个选项分配的稀有度
const csgoScrollOffset = ref(0)       // 滚动偏移(px)
const csgoTargetIndex = ref(-1)       // 目标卡片索引
const csgoPhase = ref('idle')         // 'idle' | 'spinning' | 'result'
const csgoStripRef = ref(null)        // 滚动容器 DOM 引用

// 塔罗牌状态
const tarotPhase = ref('idle')        // 'idle' | 'shuffling' | 'revealing' | 'done'
const tarotCards = ref([])            // { text, flipped, dimmed }
const tarotResultIndex = ref(-1)

// 拖拽排序
const dragSrcIndex = ref(-1)

// 统计面板
const showStats = ref(false)

// ==================== 数据迁移 ====================
function migrateTemplates(data) {
  if (!Array.isArray(data)) return data
  return data.map((tpl, i) => {
    let mutated = false
    // sortOrder 缺失时按数组索引补全
    if (tpl.sortOrder == null) {
      tpl.sortOrder = i
      mutated = true
    }
    // defaultMode 缺失时默认 'wheel'
    if (!tpl.defaultMode) {
      tpl.defaultMode = 'wheel'
      mutated = true
    }
    if (mutated) {
      console.log('[migrate] template:', tpl.name, '→ sortOrder:', tpl.sortOrder, 'defaultMode:', tpl.defaultMode)
    }
    return tpl
  })
}

// ==================== 持久化（localStorage + uTools dbStorage） ====================
function flashToast(msg) {
  toastMsg.value = msg
  setTimeout(() => { toastMsg.value = '' }, 2000)
}

function saveTemplates() {
  const json = JSON.stringify(templates.value)
  localStorage.setItem(DB_KEY, json)
  // 写入 uTools dbStorage
  if (window.utools && window.utools.dbStorage) {
    try {
      window.utools.dbStorage.setItem(DB_KEY, JSON.parse(JSON.stringify(templates.value)))
    } catch (e) {
      console.error('[save] dbStorage error:', e.message || e)
    }
  }
}

function loadTemplates() {
  let data = null
  let source = 'none'
  // 优先从 uTools dbStorage 加载
  if (window.utools && window.utools.dbStorage) {
    try {
      data = window.utools.dbStorage.getItem(DB_KEY)
      if (data) source = 'dbStorage'
    } catch (e) {
      console.error('[load] dbStorage error:', e.message || e)
    }
  }
  // 回退到 localStorage
  if (!data) {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      try { data = JSON.parse(raw) } catch (e) { data = null }
    }
    if (data) source = 'localStorage'
  }
  // dbStorage → localStorage 同步
  if (data && !localStorage.getItem(DB_KEY)) {
    localStorage.setItem(DB_KEY, JSON.stringify(data))
  }
  console.log('[load] source:', source, '| templates:', data?.length || 0)

  // 数据迁移
  if (Array.isArray(data)) {
    data = migrateTemplates(data)
    // 按 sortOrder 排序
    data.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  }

  templates.value = Array.isArray(data) && data.length > 0 ? data : []
  if (templates.value.length === 0) {
    templates.value = [{
      id: 'default',
      name: '午餐吃什么',
      sortOrder: 0,
      defaultMode: 'wheel',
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
  // 切换到该模板的默认模式
  const tpl = templates.value.find(t => t.id === id)
  if (tpl && tpl.defaultMode && modes.some(m => m.key === tpl.defaultMode)) {
    activeMode.value = tpl.defaultMode
  }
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
    editTemplateTarget.value.name = name
    editTemplateTarget.value = null
  } else {
    if (templates.value.length >= MAX_TEMPLATES) {
      flashToast(`最多创建 ${MAX_TEMPLATES} 个模板`)
      return
    }
    const id = Date.now().toString()
    templates.value.push({
      id, name, options: [],
      sortOrder: templates.value.length,
      defaultMode: 'wheel'
    })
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

// ==================== 模板拖拽排序 ====================
function onDragStart(e, idx) {
  dragSrcIndex.value = idx
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', String(idx))
  // 让拖拽半透明
  e.target.style.opacity = '0.5'
}

function onDragOver(e, idx) {
  e.preventDefault()
  e.dataTransfer.dropEffect = 'move'
  if (dragSrcIndex.value === idx) return
  // 视觉反馈：目标位置加边框
  const el = e.currentTarget
  el.classList.add('drag-over')
}

function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over')
}

function onDrop(e, targetIdx) {
  e.preventDefault()
  e.currentTarget.classList.remove('drag-over')
  const srcIdx = dragSrcIndex.value
  if (srcIdx < 0 || srcIdx === targetIdx) return

  const arr = [...templates.value]
  const [moved] = arr.splice(srcIdx, 1)
  arr.splice(targetIdx, 0, moved)
  // 更新 sortOrder
  arr.forEach((tpl, i) => { tpl.sortOrder = i })
  templates.value = arr
  saveTemplates()
  dragSrcIndex.value = -1
}

function onDragEnd(e) {
  e.target.style.opacity = '1'
  dragSrcIndex.value = -1
  // 清除所有 drag-over
  document.querySelectorAll('.template-chip.drag-over').forEach(el => el.classList.remove('drag-over'))
}

// ==================== 模板默认模式 ====================
function setTemplateDefaultMode(templateId, mode) {
  const tpl = templates.value.find(t => t.id === templateId)
  if (!tpl) return
  tpl.defaultMode = mode
  saveTemplates()
  // 如果当前正在查看此模板，立即切换
  if (currentTemplateId.value === templateId) {
    activeMode.value = mode
  }
}

function getModeIcon(modeKey) {
  const m = modes.find(x => x.key === modeKey)
  return m ? m.icon : '🎡'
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

// CSGO 卡片条带（重复多次以支撑长距离滚动）
const CSGO_REPEAT = 12
const csgoStripCards = computed(() => {
  const n = options.value.length
  if (n === 0) return []
  const result = []
  for (let rep = 0; rep < CSGO_REPEAT; rep++) {
    options.value.forEach((opt, i) => {
      result.push({
        text: opt.text,
        count: opt.count,
        optionIndex: i,
        globalIndex: rep * n + i,
        rarity: csgoRarities.value[i] || RARITY_TIERS[0]
      })
    })
  }
  return result
})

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
  csgoScrollOffset.value = 0; csgoTargetIndex.value = -1; csgoPhase.value = 'idle'
  tarotPhase.value = 'idle'; tarotCards.value = []; tarotResultIndex.value = -1
}

// ==================== 模式1: 幸运转盘 ====================
function drawWheel() {
  const canvas = wheelCanvas.value
  if (!canvas) return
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
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.rotate(wheelRotation.value)
  drawWheelSegments(ctx, size)
  ctx.restore()
  drawPointer(ctx, size)
}

function drawWheelSegments(ctx, size) {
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

  const rng = seededRng()
  const targetIndex = randomInt(rng, options.value.length)
  const anglePerOption = (2 * Math.PI) / options.value.length
  const extraRounds = 6 + randomInt(rng, 4)
  const targetMidAngle = targetIndex * anglePerOption + anglePerOption / 2
  let rawAngle = (-(targetMidAngle + wheelRotation.value)) % (2 * Math.PI)
  if (rawAngle < 0) rawAngle += 2 * Math.PI
  const spinDelta = extraRounds * 2 * Math.PI + rawAngle

  const startRotation = wheelRotation.value
  const endRotation = startRotation + spinDelta
  const duration = 3200 + rng() * 1200
  const startTime = performance.now()

  function animate(now) {
    const elapsed = now - startTime
    const progress = Math.min(elapsed / duration, 1)
    // 使用 cubic-bezier(0.17, 0.67, 0.12, 0.99) 近似缓动
    const eased = easeWheelCubicBezier(progress)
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
      wheelRotation.value = endRotation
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

  const rng = seededRng()
  const totalHops = 22 + randomInt(rng, 14)
  const targetIndex = randomInt(rng, options.value.length)
  let count = 0

  const timer = setInterval(() => {
    let next
    do { next = randomInt(rng, options.value.length) }
    while (next === blockHighlight.value && options.value.length > 1)
    blockHighlight.value = next
    // 高亮方块居中
    nextTick(() => {
      const el = document.querySelector('.block.highlight')
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    count++
    if (count >= totalHops) {
      clearInterval(timer)
      blockHighlight.value = targetIndex
      nextTick(() => {
        const el = document.querySelector('.block.highlight')
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
      setTimeout(() => {
        spinning.value = false
        recordResult(targetIndex)
      }, 500)
    }
  }, 80)
}

// ==================== 模式3: CS 开箱 ====================
function csgoOpenCase() {
  if (spinning.value || options.value.length < 2) return
  spinning.value = true
  clearResult()
  csgoPhase.value = 'spinning'

  const rng = seededRng()
  csgoRarities.value = options.value.map(() => assignRarity(rng))
  const n = options.value.length
  const targetIndex = randomInt(rng, n)
  csgoTargetIndex.value = targetIndex

  const duration = 4000 + rng() * 2000
  const cardWidth = 140
  const startTime = performance.now()

  nextTick(() => {
    const strip = csgoStripRef.value
    if (!strip) { spinning.value = false; return }
    const containerWidth = strip.parentElement?.clientWidth || 360
    const halfContainer = containerWidth / 2
    const halfCard = cardWidth / 2

    // 选取中间组的卡片作为目标，保证前后有足够卡片支撑滚动
    const targetRepeat = 5
    const targetGlobal = targetRepeat * n + targetIndex
    const targetOffset = targetGlobal * cardWidth - halfContainer + halfCard

    // 额外整轮滚动（full revolutions），保证停止时卡片数学对齐
    const extraRounds = 3 + randomInt(rng, 3)
    const extraScroll = extraRounds * n * cardWidth
    const totalScroll = targetOffset + extraScroll

    function animate(now) {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // 单一幂次缓出曲线：前半程飞驰，后半程剧烈减速
      const eased = 1 - Math.pow(1 - progress, 4)
      csgoScrollOffset.value = totalScroll * eased

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        // totalScroll = targetOffset + K·n·cardWidth，所以最终偏移自然对齐目标卡片
        csgoScrollOffset.value = totalScroll
        csgoPhase.value = 'result'
        spinning.value = false
        recordResult(targetIndex)
      }
    }

    requestAnimationFrame(animate)
  })
}

// ==================== 模式5: 诡秘之主·塔罗牌 ====================
function initTarotCards() {
  tarotCards.value = options.value.map((opt, i) => ({
    text: opt.text,
    index: i,
    flipped: false,
    dimmed: false
  }))
}

function tarotDraw() {
  if (spinning.value || options.value.length < 2) return
  spinning.value = true
  clearResult()

  const rng = seededRng()
  const targetIndex = randomInt(rng, options.value.length)
  tarotResultIndex.value = targetIndex

  // 初始化卡牌：全部背面朝上
  initTarotCards()
  tarotPhase.value = 'shuffling'

  // 洗牌阶段：快速随机翻转 + 变更文字
  let shuffleCount = 0
  const totalShuffles = 18 + randomInt(rng, 10)
  const shuffleInterval = setInterval(() => {
    tarotCards.value = tarotCards.value.map((card) => ({
      ...card,
      text: options.value[randomInt(rng, options.value.length)].text,
      flipped: rng() > 0.5
    }))
    shuffleCount++
    if (shuffleCount >= totalShuffles) {
      clearInterval(shuffleInterval)
      // 洗牌结束：全部盖回背面
      tarotCards.value = tarotCards.value.map((card, i) => ({
        ...card,
        text: options.value[i].text,
        flipped: false
      }))
      tarotPhase.value = 'idle'

      // 短暂延迟后揭示结果
      setTimeout(() => {
        tarotPhase.value = 'revealing'
        tarotCards.value = tarotCards.value.map((card, i) => ({
          ...card,
          flipped: i === targetIndex,
          dimmed: i !== targetIndex
        }))
        tarotPhase.value = 'done'
        spinning.value = false
        recordResult(targetIndex)
      }, 600)
    }
  }, 85)
}

// ==================== 生命周期 ====================
onMounted(() => {
  console.log('[init] ===== 帮你选择 启动 =====')
  loadTemplates()
  nextTick(() => {
    if (activeMode.value === 'wheel') drawWheel()
  })
})

watch(options, () => {
  nextTick(() => { if (activeMode.value === 'wheel') drawWheel() })
}, { deep: true })

watch(activeMode, (newMode) => {
  clearResult()
  spinning.value = false
  blockHighlight.value = -1
  csgoScrollOffset.value = 0; csgoPhase.value = 'idle'; csgoTargetIndex.value = -1
  tarotPhase.value = 'idle'; tarotCards.value = []; tarotResultIndex.value = -1
  nextTick(() => { if (newMode === 'wheel') drawWheel() })
})

// 切换模板时更新 CSGO 稀有度 / 塔罗牌
watch(currentTemplateId, () => {
  csgoRarities.value = []
  tarotCards.value = []
})

const getOptionColor = (i) => COLORS[i % COLORS.length]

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

    <!-- 模板选择器（支持拖拽排序） -->
    <div class="template-bar">
      <div class="template-list">
        <div
          v-for="(t, idx) in templates"
          :key="t.id"
          class="template-chip"
          :class="{ active: t.id === currentTemplateId }"
          :draggable="true"
          @click="selectTemplate(t.id)"
          @dblclick="openRenameTemplate(t)"
          @dragstart="onDragStart($event, idx)"
          @dragover="onDragOver($event, idx)"
          @dragleave="onDragLeave"
          @drop="onDrop($event, idx)"
          @dragend="onDragEnd"
        >
          <span class="template-name">{{ t.name }}</span>
          <!-- 默认模式选择器 -->
          <span
            class="template-default-mode"
            :title="`默认模式：${modes.find(m => m.key === t.defaultMode)?.label || '转盘'}`"
            @click.stop="setTemplateDefaultMode(t.id, modes[(modes.findIndex(m => m.key === t.defaultMode) + 1) % modes.length].key)"
          >{{ getModeIcon(t.defaultMode) }}</span>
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
        <span class="stats-hint">(双击列表项可编辑，拖拽模板标签可排序，模板标签上 🎡 图标可切换默认模式)</span>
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
        <div class="blocks-scroll" ref="blocksScrollRef">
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

      <!-- CS 开箱 -->
      <div v-if="activeMode === 'csgo'" class="csgo-mode">
        <div class="csgo-viewport">
          <div class="csgo-strip" ref="csgoStripRef" :style="{ transform: `translateX(${-csgoScrollOffset}px)` }">
            <div
              v-for="card in csgoStripCards" :key="card.globalIndex"
              class="csgo-card"
              :class="{
                'csgo-target': csgoPhase === 'result' && card.optionIndex === csgoTargetIndex,
                'csgo-dimmed': csgoPhase === 'result' && card.optionIndex !== csgoTargetIndex
              }"
              :style="{
                '--rarity-bg': card.rarity.bg,
                '--rarity-color': card.rarity.color,
                '--rarity-text': card.rarity.textColor
              }"
            >
              <div class="csgo-card-inner">
                <div class="csgo-card-glow"></div>
                <span class="csgo-card-rarity">{{ card.rarity.label }}</span>
                <span class="csgo-card-text">{{ card.text }}</span>
              </div>
            </div>
          </div>
          <!-- 中心线指示器 -->
          <div class="csgo-indicator"></div>
        </div>
        <button class="btn-action" :disabled="!hasOptions || spinning" @click="csgoOpenCase">
          {{ spinning ? '开箱中...' : '🎰 开启箱子' }}
        </button>
        <!-- 粒子特效 -->
        <div v-if="csgoPhase === 'result'" class="csgo-particles">
          <span v-for="n in 20" :key="n" class="csgo-particle" :style="{
            '--px': (Math.random() * 200 - 100) + 'px',
            '--py': (Math.random() * -160 - 40) + 'px',
            '--pdelay': (Math.random() * 0.6) + 's',
            '--psize': (4 + Math.random() * 8) + 'px',
            '--pcolor': csgoRarities[csgoTargetIndex]?.color || '#ffb300'
          }"></span>
        </div>
      </div>

      <!-- 诡秘之主·塔罗牌 -->
      <div v-if="activeMode === 'tarot'" class="tarot-mode">
        <div class="tarot-grid" :class="{ 'tarot-revealed': tarotPhase === 'done' }">
          <div
            v-for="(card, ci) in (tarotCards.length ? tarotCards : options.map((o, idx) => ({ text: o.text, index: idx, flipped: false, dimmed: false })))"
            :key="ci"
            class="tarot-card"
            :class="{
              'tarot-flipped': card.flipped,
              'tarot-dimmed': card.dimmed,
              'tarot-shuffling': tarotPhase === 'shuffling'
            }"
            :style="{ '--card-index': i }"
          >
            <div class="tarot-card-inner">
              <!-- 正面 -->
              <div class="tarot-front">
                <span class="tarot-front-text">{{ card.text }}</span>
              </div>
              <!-- 背面 -->
              <div class="tarot-back">
                <div class="tarot-back-pattern">
                  <span class="tarot-back-star">✦</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <button class="btn-action" :disabled="!hasOptions || spinning" @click="tarotDraw">
          {{ spinning ? '揭示中...' : '🃏 抽取塔罗牌' }}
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
  --bg: #f5f9ff; --bg-card: #ffffff; --text: #1e293b; --text-secondary: #64748b;
  --border: #dbeafe; --shadow: 0 1px 3px rgba(0,0,0,0.04);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.06);
  --primary: #3b82f6; --primary-hover: #2563eb;
  --danger: #f87171; --danger-hover: #ef4444;
  --radius: 14px; --radius-sm: 10px; --transition: 0.25s ease;
  font-family: "PingFang SC","Microsoft YaHei","Helvetica Neue",sans-serif;
  color: var(--text); background: var(--bg); min-height: 100vh;
  display: flex; flex-direction: column;
  padding-bottom: 24px; user-select: none; -webkit-user-select: none;
}
@media (prefers-color-scheme: dark) {
  .choose-app {
    --bg: #0f1b3b; --bg-card: #1a2744; --text: #dbeafe;
    --text-secondary: #93bbfd; --border: #1e3a5f;
    --primary: #60a5fa; --primary-hover: #3b82f6;
    --shadow: 0 1px 3px rgba(0,0,0,0.3); --shadow-lg: 0 8px 24px rgba(0,0,0,0.4);
  }
}

/* ==================== Header ==================== */
.choose-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 18px; background: var(--bg-card); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
.app-title { font-size: 18px; font-weight: 700; background: linear-gradient(135deg, #2563eb 0%, #0ea5e9 50%, #06b6d4 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; margin:0; letter-spacing: -0.3px; }
.header-right { display: flex; gap: 8px; }
.btn-icon { width: 36px; height: 36px; border-radius: 50%; background: var(--bg); border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all var(--transition); color: var(--text-secondary); padding: 0; line-height: 1; font-size: 18px; }
.btn-icon:hover { background: var(--primary); color: #fff; border-color: var(--primary); transform: scale(1.05); }
.btn-icon .icon { font-size: 15px; }

/* ==================== Toast ==================== */
.toast-top { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 999; padding: 9px 22px; background: var(--text); color: var(--bg); border-radius: 22px; font-size: 13px; font-weight: 500; box-shadow: var(--shadow-lg); pointer-events: none; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* ==================== Template Bar ==================== */
.template-bar { padding: 10px 18px 0; overflow-x: auto; }
.template-list { display: flex; gap: 6px; }
.template-chip {
  display: inline-flex; align-items: center; gap: 5px; padding: 6px 14px;
  border-radius: 20px; background: var(--bg-card); border: 1.5px solid var(--border);
  cursor: grab; font-size: 12px; white-space: nowrap; transition: all var(--transition); flex-shrink: 0;
  color: var(--text-secondary);
}
.template-chip:active { cursor: grabbing; }
.template-chip.active { background: var(--primary); border-color: var(--primary); color: #fff; box-shadow: 0 2px 8px rgba(59,130,246,0.25); }
.template-chip:hover:not(.active) { border-color: var(--primary); color: var(--text); box-shadow: 0 1px 4px rgba(0,0,0,0.04); }
.template-chip.drag-over { border-color: var(--primary); border-style: dashed; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
.template-del { font-size: 15px; font-weight: 700; opacity: 0.35; margin-left: 2px; }
.template-chip.active .template-del { opacity: 0.7; }
.template-del:hover { opacity: 1; }
.template-chip:not(.active) .template-del:hover { color: var(--danger); }
/* 默认模式切换图标 */
.template-default-mode {
  font-size: 11px; opacity: 0.45; cursor: pointer; padding: 1px 4px;
  border-radius: 4px; transition: all var(--transition);
}
.template-default-mode:hover { opacity: 1; background: rgba(0,0,0,0.06); }
.template-chip.active .template-default-mode { opacity: 0.85; }
.template-chip.active .template-default-mode:hover { background: rgba(255,255,255,0.2); }

/* ==================== Modal ==================== */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.35); backdrop-filter: blur(2px); display: flex; align-items: center; justify-content: center; z-index: 200; }
.modal-content { background: var(--bg-card); border-radius: var(--radius); padding: 28px; min-width: 300px; max-width: 90vw; box-shadow: var(--shadow-lg); border: 1px solid var(--border); }
.modal-content h3 { margin: 0 0 16px; font-size: 16px; font-weight: 600; color: var(--text); }
.modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 18px; }

/* ==================== Stats Panel ==================== */
.stats-panel { margin: 10px 18px; padding: 16px 18px; background: var(--bg-card); border-radius: var(--radius); box-shadow: var(--shadow); border: 1px solid var(--border); }
.stats-panel h3 { margin: 0 0 12px; font-size: 14px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
.stats-hint { font-size: 11px; color: var(--text-secondary); font-weight: 400; }
.btn-reset { margin-left: auto; padding: 4px 12px; border-radius: 14px; border: 1.5px solid var(--border); background: var(--bg); color: var(--text-secondary); cursor: pointer; font-size: 11px; transition: all var(--transition); line-height: 1.5; }
.btn-reset:hover { border-color: var(--danger); color: var(--danger); background: rgba(248,113,113,0.04); }
.stats-list { display: flex; flex-direction: column; gap: 6px; max-height: 260px; overflow-y: auto; }
.stats-item { display: flex; align-items: center; gap: 8px; padding: 4px 0; }
.stats-rank { width: 22px; height: 22px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: #fff; flex-shrink: 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
.stats-name { width: 80px; flex-shrink: 0; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.stats-edit-wrap { width: 80px; flex-shrink: 0; display: flex; align-items: center; }
.input-sm { width: 100%; padding: 2px 6px; border: 1.5px solid var(--primary); border-radius: 5px; font-size: 12px; outline: none; background: var(--bg); color: var(--text); }
.stats-bar-wrap { flex: 1; height: 7px; background: var(--bg); border-radius: 4px; overflow: hidden; }
.stats-bar { display: block; height: 100%; border-radius: 4px; transition: width 0.5s ease; min-width: 3px; }
.stats-count-num { font-size: 11px; color: var(--text-secondary); width: 32px; text-align: right; flex-shrink: 0; font-variant-numeric: tabular-nums; }
.stats-empty { color: var(--text-secondary); font-size: 13px; text-align: center; padding: 20px; }
.add-option-row { display: flex; gap: 8px; margin-top: 12px; }

/* ==================== Mode Tabs ==================== */
.mode-tabs { display: flex; gap: 6px; padding: 12px 18px; overflow-x: auto; }
.mode-tab { display: flex; align-items: center; gap: 4px; padding: 7px 16px; border-radius: 20px; border: 1.5px solid var(--border); background: var(--bg-card); cursor: pointer; font-size: 13px; color: var(--text-secondary); transition: all var(--transition); white-space: nowrap; flex-shrink: 0; line-height: 1.4; }
.mode-tab.active { background: var(--primary); border-color: var(--primary); color: #fff; box-shadow: 0 4px 14px rgba(59,130,246,0.25); }
.mode-tab:hover:not(.active):not(:disabled) { border-color: var(--primary); color: var(--text); background: rgba(59,130,246,0.04); }
.mode-tab:disabled { cursor: not-allowed; opacity: 0.5; }
.mode-icon { font-size: 15px; }
.mode-label { font-size: 12px; font-weight: 500; }

/* ==================== Mode Content ==================== */
.mode-content {
  padding: 0 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  flex: 1;
  min-height: 0;
}

/* --- Wheel --- */
.wheel-mode { display: flex; flex-direction: column; align-items: center; gap: 18px; }
.wheel-container { position: relative; width: 300px; height: 300px; border-radius: 50%; box-shadow: 0 6px 30px rgba(0,0,0,0.08); }
.wheel-canvas { display: block; width: 300px; height: 300px; }

/* --- Blocks --- */
.blocks-mode { display: flex; flex-direction: column; align-items: center; gap: 18px; width: 100%; }
.blocks-scroll { max-height: 360px; overflow-y: auto; width: 100%; max-width: 420px; padding: 2px; scroll-behavior: smooth; }
.blocks-grid { display: grid; gap: 10px; width: 100%; }
.block { background: var(--block-color, var(--primary)); border-radius: var(--radius); padding: 14px 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; transition: all 0.12s ease; min-height: 84px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
.block-text { font-size: 13px; font-weight: 600; color: #fff; text-align: center; word-break: break-all; line-height: 1.3; }
.block-emoji { font-size: 18px; }
.block.highlight { transform: scale(1.15); box-shadow: 0 0 0 4px #fff, 0 0 24px var(--block-color), 0 6px 18px rgba(0,0,0,0.2); z-index: 10; animation: blockPulse 0.3s ease-in-out; }
@keyframes blockPulse { 0%,100%{transform:scale(1.15)} 50%{transform:scale(1.22)} }

/* ==================== CS 开箱 ==================== */
.csgo-mode {
  display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%;
  position: relative; overflow: hidden;
}
.csgo-viewport {
  width: 100%; max-width: 440px; height: 180px;
  position: relative; overflow: hidden;
  background: linear-gradient(180deg, #e0f2fe 0%, #bae6fd 30%, #7dd3fc 70%, #f0f9ff 100%);
  border-radius: var(--radius); box-shadow: inset 0 2px 20px rgba(59,130,246,0.08), var(--shadow-lg);
  border: 2px solid var(--border);
}
/* 云朵装饰 */
.csgo-viewport::before {
  content: ''; position: absolute; top: 15%; left: 10%;
  width: 80px; height: 30px; background: rgba(255,255,255,0.55);
  border-radius: 30px; z-index: 0;
  box-shadow:
    50px -10px 0 12px rgba(255,255,255,0.45),
    120px 5px 0 8px rgba(255,255,255,0.5),
    200px -15px 0 14px rgba(255,255,255,0.4),
    -30px 20px 0 6px rgba(255,255,255,0.35);
}
.csgo-viewport::after {
  content: ''; position: absolute; top: 50%; right: 15%;
  width: 60px; height: 22px; background: rgba(255,255,255,0.4);
  border-radius: 22px; z-index: 0;
  box-shadow:
    70px -8px 0 10px rgba(255,255,255,0.35),
    160px 10px 0 5px rgba(255,255,255,0.3);
}
.csgo-strip {
  display: flex; gap: 10px; padding: 14px 0;
  position: absolute; left: 0; top: 0; z-index: 1;
  will-change: transform;
}
.csgo-card {
  width: 130px; min-width: 130px; height: 148px;
  border-radius: var(--radius-sm);
  background: var(--rarity-bg, linear-gradient(135deg, #cfd8dc, #b0bec5));
  border: 2px solid var(--rarity-color, #9e9e9e);
  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  display: flex; align-items: center; justify-content: center;
  transition: all 0.3s ease;
  position: relative; overflow: hidden;
}
.csgo-card-inner {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  z-index: 1; padding: 8px;
}
.csgo-card-glow {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 50% 30%, rgba(255,255,255,0.15), transparent 70%);
  pointer-events: none;
}
.csgo-card-rarity {
  font-size: 10px; font-weight: 700; text-transform: uppercase;
  padding: 1px 8px; border-radius: 10px;
  background: var(--rarity-color, #9e9e9e);
  color: #fff;
  letter-spacing: 1px;
  text-shadow: 0 1px 2px rgba(0,0,0,0.3);
}
.csgo-card-text {
  font-size: 14px; font-weight: 700; text-align: center;
  color: var(--rarity-text, #37474f);
  word-break: break-all; line-height: 1.2;
  max-height: 72px; overflow: hidden;
}
.csgo-target {
  transform: scale(1.18);
  border-width: 3px;
  box-shadow: 0 0 24px var(--rarity-color, #ffb300), 0 0 48px rgba(255, 179, 0, 0.4);
  z-index: 10;
  animation: csgoGlowPulse 0.6s ease-in-out infinite alternate;
}
.csgo-dimmed {
  opacity: 0.4; filter: grayscale(0.3);
}
@keyframes csgoGlowPulse {
  0% { box-shadow: 0 0 16px var(--rarity-color, #ffb300); }
  100% { box-shadow: 0 0 36px var(--rarity-color, #ffb300), 0 0 64px rgba(255, 179, 0, 0.5); }
}
/* 中心线指示器 */
.csgo-indicator {
  position: absolute; left: 50%; top: 0; bottom: 0;
  width: 2px; background: rgba(59,130,246,0.35);
  transform: translateX(-50%);
  box-shadow: 0 0 8px rgba(59,130,246,0.15);
  pointer-events: none; z-index: 2;
}
/* 粒子特效 */
.csgo-particles {
  position: absolute; top: 50%; left: 50%;
  pointer-events: none; z-index: 20;
}
.csgo-particle {
  position: absolute;
  width: var(--psize, 6px); height: var(--psize, 6px);
  background: var(--pcolor, #ffb300);
  border-radius: 50%;
  animation: csgoParticleBurst 1.2s var(--pdelay, 0s) ease-out forwards;
  opacity: 0;
}
@keyframes csgoParticleBurst {
  0%   { transform: translate(0, 0) scale(1); opacity: 1; }
  100% { transform: translate(var(--px, 80px), var(--py, -100px)) scale(0); opacity: 0; }
}

/* ==================== 诡秘之主·塔罗牌 ==================== */
.tarot-mode {
  display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%;
}
.tarot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 10px;
  width: 100%; max-width: 440px;
  padding: 16px;
  background: linear-gradient(160deg, #1a1a2e 0%, #16213e 40%, #0f0f23 100%);
  border-radius: var(--radius);
  box-shadow: inset 0 0 40px rgba(0,0,0,0.6), var(--shadow-lg);
  border: 1px solid rgba(212, 175, 55, 0.3);
  position: relative;
}
.tarot-grid::before {
  content: ''; position: absolute; inset: 4px;
  border-radius: calc(var(--radius) - 2px);
  border: 1px solid rgba(212, 175, 55, 0.15);
  pointer-events: none;
}
.tarot-card {
  aspect-ratio: 2.5 / 3.5;
  perspective: 800px;
  cursor: default;
}
.tarot-card-inner {
  position: relative; width: 100%; height: 100%;
  transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1);
  transform-style: preserve-3d;
}
.tarot-flipped .tarot-card-inner {
  transform: rotateY(180deg);
}
.tarot-dimmed {
  opacity: 0.5; filter: brightness(0.6) blur(1px);
  transition: all 0.6s ease;
}
.tarot-shuffling .tarot-card-inner {
  animation: tarotShuffleFlip 0.15s ease-in-out infinite;
}
@keyframes tarotShuffleFlip {
  0%, 100% { transform: rotateY(0deg); }
  50% { transform: rotateY(180deg); }
}
.tarot-front, .tarot-back {
  position: absolute; inset: 0;
  border-radius: 6px;
  backface-visibility: hidden;
  display: flex; align-items: center; justify-content: center;
}
/* 正面（选项文字） */
.tarot-front {
  background: linear-gradient(145deg, #faf3e0, #e8d5b7);
  border: 1.5px solid #c9a96e;
  transform: rotateY(180deg);
  box-shadow: inset 0 1px 4px rgba(255,255,255,0.4), 0 2px 8px rgba(0,0,0,0.2);
}
.tarot-front-text {
  font-size: 13px; font-weight: 700; color: #3e2723;
  text-align: center; padding: 4px; word-break: break-all;
  line-height: 1.3;
}
/* 背面（神秘花纹） */
.tarot-back {
  background: linear-gradient(145deg, #2c1810, #1a0f0a);
  border: 1.5px solid #c9a96e;
  box-shadow: inset 0 0 20px rgba(212, 175, 55, 0.08), 0 2px 8px rgba(0,0,0,0.3);
}
.tarot-back-pattern {
  width: 70%; height: 80%;
  border: 2px solid rgba(201, 169, 110, 0.5);
  border-radius: 3px;
  display: flex; align-items: center; justify-content: center;
  background: repeating-conic-gradient(
    rgba(201, 169, 110, 0.08) 0% 5%,
    transparent 5% 10%
  );
  position: relative;
}
.tarot-back-pattern::before {
  content: ''; position: absolute; inset: 4px;
  border: 1px solid rgba(201, 169, 110, 0.3);
  border-radius: 2px;
}
.tarot-back-star {
  font-size: 20px; color: rgba(212, 175, 55, 0.6);
  text-shadow: 0 0 6px rgba(212, 175, 55, 0.3);
}
.tarot-revealed .tarot-card:not(.tarot-flipped):not(.tarot-dimmed) {
  opacity: 0.55; filter: brightness(0.65);
  transition: all 0.6s ease;
}

/* ==================== Action Button ==================== */
.btn-action { padding: 11px 40px; font-size: 15px; font-weight: 700; border-radius: 40px; background: linear-gradient(135deg, #3b82f6, #0ea5e9); color: #fff; border: none; cursor: pointer; transition: all 0.25s ease; box-shadow: 0 4px 16px rgba(59,130,246,0.3); line-height: 1.5; }
.btn-action:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(59,130,246,0.4); }
.btn-action:active:not(:disabled) { transform: translateY(0); box-shadow: 0 2px 8px rgba(59,130,246,0.25); }
.btn-action:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }

/* ==================== Common Buttons ==================== */
.btn-primary { padding: 8px 20px; border-radius: 20px; background: var(--primary); color: #fff; border: none; cursor: pointer; font-size: 13px; font-weight: 600; transition: all var(--transition); line-height: 1.5; box-shadow: 0 2px 8px rgba(59,130,246,0.2); }
.btn-primary:hover { background: var(--primary-hover); box-shadow: 0 4px 12px rgba(59,130,246,0.3); }
.btn-secondary { padding: 8px 20px; border-radius: 20px; background: var(--bg); color: var(--text); border: 1.5px solid var(--border); cursor: pointer; font-size: 13px; font-weight: 500; transition: all var(--transition); line-height: 1.5; }
.btn-secondary:hover { background: var(--border); }
.btn-sm { padding: 6px 16px; font-size: 12px; }
.btn-danger { background: var(--danger); box-shadow: 0 2px 8px rgba(248,113,113,0.2); }
.btn-danger:hover { background: var(--danger-hover); box-shadow: 0 4px 12px rgba(248,113,113,0.3); }
.btn-xs { padding: 2px 8px; border-radius: 5px; font-size: 13px; font-weight: 700; cursor: pointer; border: none; color: #fff; transition: all var(--transition); line-height: 1.4; }

/* ==================== Input ==================== */
.input { padding: 8px 14px; border: 1.5px solid var(--border); border-radius: var(--radius-sm); font-size: 13px; outline: none; transition: all var(--transition); background: var(--bg); color: var(--text); width: 100%; box-sizing: border-box; }
.input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
.flex-1 { flex: 1; }

/* ==================== Result Toast ==================== */
.result-toast { position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%); z-index: 300; pointer-events: none; }
.result-content { display: flex; align-items: center; gap: 10px; padding: 14px 28px; background: var(--bg-card); border-radius: 40px; box-shadow: 0 8px 32px rgba(0,0,0,0.12); border: 1.5px solid var(--border); font-size: 15px; }
.result-emoji { font-size: 24px; animation: bounceEmoji 0.5s ease-in-out; }
@keyframes bounceEmoji { 0%,100%{transform:scale(1)} 50%{transform:scale(1.3)} }
.result-text strong { color: var(--primary); font-size: 16px; font-weight: 700; }

/* ==================== Transitions ==================== */
.result-fade-enter-active { transition: all 0.4s cubic-bezier(0.34,1.56,0.64,1); }
.result-fade-leave-active { transition: all 0.3s ease; }
.result-fade-enter-from { opacity: 0; transform: translateX(-50%) translateY(20px) scale(0.85); }
.result-fade-leave-to { opacity: 0; transform: translateX(-50%) translateY(10px) scale(0.9); }

/* ==================== Scrollbar ==================== */
.choose-app ::-webkit-scrollbar { height: 3px; width: 3px; }
.choose-app ::-webkit-scrollbar-track { background: transparent; }
.choose-app ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
</style>
