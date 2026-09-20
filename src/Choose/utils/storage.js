/**
 * 持久化适配层。
 * 优先使用 uTools dbStorage（支持云端同步），不可用时回退 localStorage，
 * 并把 dbStorage 的数据镜像到 localStorage，保证两者不会长期不一致。
 */

const hasUtools = () => typeof window !== 'undefined' && !!window.utools && !!window.utools.dbStorage

export function readStore(key, fallback = null) {
  let value = null

  if (hasUtools()) {
    try {
      value = window.utools.dbStorage.getItem(key)
    } catch (error) {
      console.warn('[storage] dbStorage 读取失败', error)
    }
  }

  if (value == null && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(key)
    if (raw) {
      try {
        value = JSON.parse(raw)
      } catch (error) {
        console.warn('[storage] localStorage 解析失败', error)
      }
    }
  }

  return value == null ? fallback : value
}

export function writeStore(key, value) {
  const plain = value == null ? null : JSON.parse(JSON.stringify(value))

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(plain))
    } catch (error) {
      console.warn('[storage] localStorage 写入失败', error)
    }
  }

  if (hasUtools()) {
    try {
      if (plain == null) window.utools.dbStorage.removeItem(key)
      else window.utools.dbStorage.setItem(key, plain)
    } catch (error) {
      console.warn('[storage] dbStorage 写入失败', error)
    }
  }
}

/** 生成短且不易碰撞的 id */
export function createId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

/** 复制文本到剪贴板，返回是否成功 */
export async function copyText(text) {
  if (typeof window !== 'undefined' && window.utools?.copyText) {
    window.utools.copyText(text)
    return true
  }
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
