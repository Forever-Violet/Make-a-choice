import { onBeforeUnmount, onMounted } from 'vue'

/**
 * 全局快捷键。uTools 是键盘优先的场景，空格起手能显著提升体验。
 * 输入框聚焦时全部让行，避免误触。
 */

function isTyping(target) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/**
 * @param {{ onTrigger?: Function, onSelectMode?: (index:number)=>void, onEscape?: Function }} handlers
 */
export function useKeyboard(handlers = {}) {
  function handleKeydown(event) {
    if (event.isComposing || isTyping(event.target)) return

    if (event.key === 'Escape') {
      handlers.onEscape?.()
      return
    }

    if (event.code === 'Space' || event.key === 'Enter') {
      /* 空格默认会滚动页面，这里拦下来 */
      event.preventDefault()
      handlers.onTrigger?.()
      return
    }

    const digit = Number(event.key)
    if (Number.isInteger(digit) && digit >= 1 && digit <= 4 && !event.metaKey && !event.ctrlKey) {
      event.preventDefault()
      handlers.onSelectMode?.(digit - 1)
    }
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
}
