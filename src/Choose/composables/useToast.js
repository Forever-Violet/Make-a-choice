import { ref } from 'vue'
import { DURATION } from '../constants'

/**
 * 轻提示 + 二次确认。二者都是全局单例：整个应用只挂一个吐司层和一个确认框。
 */

const toast = ref(null)
let toastTimer = null

/**
 * @param {string} message 文案
 * @param {{ tone?: 'info'|'success'|'warn', actionText?: string, onAction?: Function, duration?: number }} options
 */
export function showToast(message, options = {}) {
  const { tone = 'info', actionText = '', onAction = null, duration = DURATION.toast } = options

  if (toastTimer) clearTimeout(toastTimer)
  toast.value = { message, tone, actionText, onAction, id: Date.now() }

  toastTimer = setTimeout(() => {
    toast.value = null
    toastTimer = null
  }, duration)
}

export function dismissToast() {
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = null
  toast.value = null
}

/** 供模板使用：点击吐司上的操作按钮（例如"撤销"） */
export function runToastAction() {
  const action = toast.value?.onAction
  dismissToast()
  if (typeof action === 'function') action()
}

/* ---------------- 二次确认 ---------------- */

const confirmState = ref(null)

/**
 * @param {{ title?: string, message?: string, confirmText?: string, cancelText?: string, tone?: 'danger'|'primary' }} options
 * @returns {Promise<boolean>}
 */
export function askConfirm(options = {}) {
  const {
    title = '确认操作',
    message = '',
    confirmText = '确定',
    cancelText = '取消',
    tone = 'primary',
  } = options

  if (confirmState.value) confirmState.value.resolve(false)

  return new Promise((resolve) => {
    confirmState.value = { title, message, confirmText, cancelText, tone, resolve }
  })
}

export function settleConfirm(accepted) {
  const current = confirmState.value
  confirmState.value = null
  current?.resolve(accepted)
}

export function useToast() {
  return { toast, confirmState, showToast, dismissToast, runToastAction, askConfirm, settleConfirm }
}
