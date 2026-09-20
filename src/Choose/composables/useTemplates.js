import { computed, ref, watch } from 'vue'
import {
  DEFAULT_OPTIONS,
  LEGACY_STORE_KEY,
  MAX_OPTIONS,
  MAX_TEMPLATES,
  MAX_WEIGHT,
  MIN_WEIGHT,
  MODE_MAP,
  STORE_KEY,
} from '../constants'
import { createId, readStore, writeStore } from '../utils/storage'
import { normalizeWeight } from '../utils/random'

/**
 * 模板 / 选项的单一数据源。
 * 负责结构迁移、增删改查、排序与持久化，其他模块只通过这里读写数据。
 */

const templates = ref([])
const currentTemplateId = ref(null)
let hydrated = false

/* ---------------- 结构迁移 ---------------- */

function normalizeOption(raw, index) {
  const text = String(raw?.text ?? '').trim()
  if (!text) return null
  return {
    id: raw?.id || createId(`opt${index}`),
    text,
    weight: normalizeWeight(raw),
    count: Number.isFinite(Number(raw?.count)) ? Math.max(0, Math.floor(Number(raw.count))) : 0,
  }
}

function normalizeTemplate(raw, index) {
  const options = Array.isArray(raw?.options)
    ? raw.options.map(normalizeOption).filter(Boolean).slice(0, MAX_OPTIONS)
    : []
  return {
    id: raw?.id || createId(`tpl${index}`),
    name: String(raw?.name ?? '').trim() || `模板 ${index + 1}`,
    options,
    sortOrder: Number.isFinite(Number(raw?.sortOrder)) ? Number(raw.sortOrder) : index,
    defaultMode: MODE_MAP[raw?.defaultMode] ? raw.defaultMode : 'wheel',
    updatedAt: Number(raw?.updatedAt) || Date.now(),
  }
}

function createDefaultTemplates() {
  return [
    normalizeTemplate(
      {
        id: 'default',
        name: '午餐吃什么',
        options: DEFAULT_OPTIONS.map((text) => ({ text, weight: 1, count: 0 })),
        sortOrder: 0,
        defaultMode: 'wheel',
      },
      0,
    ),
  ]
}

/* ---------------- 持久化 ---------------- */

function persist() {
  writeStore(STORE_KEY, templates.value)
}

/**
 * 读取并迁移数据。
 *
 * 兼容策略：新键（choose.templates.v1）为空时，回退读取旧版键（choose_templates）。
 * 迁移只做「补齐字段」——旧数据里的 id / weight / sortOrder / defaultMode 缺什么补什么，
 * 文字与统计次数原样保留；旧键不会被删除，出问题可以随时回退。
 */
export function loadTemplates() {
  if (hydrated) return
  hydrated = true

  const current = readStore(STORE_KEY, null)
  const hasCurrent = Array.isArray(current) && current.length > 0
  const legacy = hasCurrent ? null : readStore(LEGACY_STORE_KEY, null)
  const raw = hasCurrent ? current : Array.isArray(legacy) && legacy.length ? legacy : null

  const list = raw ? raw.map(normalizeTemplate) : createDefaultTemplates()
  list.sort((a, b) => a.sortOrder - b.sortOrder)
  list.forEach((tpl, index) => {
    tpl.sortOrder = index
  })

  templates.value = list.slice(0, MAX_TEMPLATES)
  currentTemplateId.value = templates.value[0]?.id ?? null

  /* 首次运行 / 从旧版本升级：立刻把规整后的数据写回新键 */
  if (!hasCurrent) persist()
}

/* 任何结构变化都落盘（浅层监听即可覆盖全部写操作） */
watch(templates, persist, { deep: true })

/* ---------------- 派生数据 ---------------- */

const currentTemplate = computed(
  () => templates.value.find((tpl) => tpl.id === currentTemplateId.value) || null,
)

const options = computed(() => currentTemplate.value?.options ?? [])

const canChoose = computed(() => options.value.length >= 2)

const totalWeight = computed(() => options.value.reduce((sum, opt) => sum + opt.weight, 0))

const optionStats = computed(() => {
  const list = options.value
  const totalCount = list.reduce((sum, opt) => sum + opt.count, 0)
  const max = Math.max(1, ...list.map((opt) => opt.count))
  return list.map((opt, index) => ({
    ...opt,
    index,
    ratio: opt.count / max,
    share: totalCount ? opt.count / totalCount : 0,
    probability: totalWeight.value ? opt.weight / totalWeight.value : 0,
  }))
})

/* ---------------- 模板操作 ---------------- */

function touch(template = currentTemplate.value) {
  if (template) template.updatedAt = Date.now()
}

export function selectTemplate(id) {
  if (!templates.value.some((tpl) => tpl.id === id)) return
  currentTemplateId.value = id
}

export function findTemplate(id) {
  return templates.value.find((tpl) => tpl.id === id) || null
}

export function createTemplate(name) {
  const trimmed = String(name || '').trim()
  if (!trimmed) return { ok: false, reason: 'empty' }
  if (templates.value.length >= MAX_TEMPLATES) return { ok: false, reason: 'limit' }

  const template = normalizeTemplate(
    {
      id: createId('tpl'),
      name: trimmed,
      options: [],
      sortOrder: templates.value.length,
      defaultMode: 'wheel',
    },
    templates.value.length,
  )
  templates.value.push(template)
  currentTemplateId.value = template.id
  return { ok: true, template }
}

export function renameTemplate(id, name) {
  const template = findTemplate(id)
  const trimmed = String(name || '').trim()
  if (!template || !trimmed) return false
  template.name = trimmed
  touch(template)
  return true
}

export function removeTemplate(id) {
  if (templates.value.length <= 1) return false
  const index = templates.value.findIndex((tpl) => tpl.id === id)
  if (index < 0) return false

  const [removed] = templates.value.splice(index, 1)
  templates.value.forEach((tpl, i) => {
    tpl.sortOrder = i
  })

  if (currentTemplateId.value === id) {
    const fallback = templates.value[Math.min(index, templates.value.length - 1)]
    currentTemplateId.value = fallback?.id ?? null
  }
  return removed
}

/** 把 from 位置的模板移动到 to 位置 */
export function moveTemplate(from, to) {
  if (from === to || from < 0 || to < 0) return false
  if (from >= templates.value.length || to >= templates.value.length) return false

  const list = [...templates.value]
  const [moved] = list.splice(from, 1)
  list.splice(to, 0, moved)
  list.forEach((tpl, index) => {
    tpl.sortOrder = index
  })
  templates.value = list
  return true
}

export function setDefaultMode(id, mode) {
  const template = findTemplate(id)
  if (!template || !MODE_MAP[mode]) return false
  template.defaultMode = mode
  touch(template)
  return true
}

/* ---------------- 选项操作 ---------------- */

export function addOption(rawText, weight = MIN_WEIGHT) {
  const template = currentTemplate.value
  const text = String(rawText || '').trim()
  if (!template || !text) return { ok: false, reason: 'empty' }
  if (template.options.length >= MAX_OPTIONS) return { ok: false, reason: 'limit' }

  const option = {
    id: createId('opt'),
    text,
    weight: Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, Math.round(weight) || 1)),
    count: 0,
  }
  template.options.push(option)
  touch(template)
  return { ok: true, option }
}

/** 批量添加（换行 / 逗号 / 顿号分隔），返回成功条数 */
export function addOptionsBulk(text) {
  const parts = String(text || '')
    .split(/[\n,，;；、]+/)
    .map((part) => part.trim())
    .filter(Boolean)

  let added = 0
  let limitHit = false
  for (const part of parts) {
    const result = addOption(part)
    if (result.ok) added++
    else if (result.reason === 'limit') {
      limitHit = true
      break
    }
  }
  return { added, limitHit }
}

export function updateOption(index, patch) {
  const template = currentTemplate.value
  const option = template?.options[index]
  if (!option) return false

  if (typeof patch.text === 'string') {
    const text = patch.text.trim()
    if (!text) return false
    option.text = text
  }
  if (patch.weight != null) {
    option.weight = Math.max(
      MIN_WEIGHT,
      Math.min(MAX_WEIGHT, Math.round(Number(patch.weight)) || MIN_WEIGHT),
    )
  }
  touch(template)
  return true
}

/** 删除选项并返回被删项与位置，便于撤销 */
export function removeOption(index) {
  const template = currentTemplate.value
  if (!template?.options[index]) return null
  const [removed] = template.options.splice(index, 1)
  touch(template)
  return { option: removed, index }
}

export function restoreOption(index, option) {
  const template = currentTemplate.value
  if (!template || !option) return false
  template.options.splice(Math.max(0, Math.min(index, template.options.length)), 0, option)
  touch(template)
  return true
}

export function clearOptions() {
  const template = currentTemplate.value
  if (!template || !template.options.length) return []
  const snapshot = [...template.options]
  template.options = []
  touch(template)
  return snapshot
}

/** 用给定列表整体替换选项（用于"清空"的撤销） */
export function replaceOptions(list) {
  const template = currentTemplate.value
  if (!template || !Array.isArray(list)) return false
  template.options = list.slice(0, MAX_OPTIONS)
  touch(template)
  return true
}

export function resetCounts() {
  const template = currentTemplate.value
  if (!template) return false
  template.options.forEach((opt) => {
    opt.count = 0
  })
  touch(template)
  return true
}

export function recordPick(index, templateId = currentTemplateId.value) {
  const template = findTemplate(templateId)
  const option = template?.options[index]
  if (!option) return null
  option.count += 1
  touch(template)
  return option
}

export function useTemplates() {
  return {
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
  }
}
