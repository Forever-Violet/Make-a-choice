import { ref, watch } from 'vue'
import { DEFAULT_THEME, SETTINGS_KEY, THEME_KEYS } from '../constants'
import { readStore, writeStore } from '../utils/storage'

const DEFAULTS = {
  theme: DEFAULT_THEME,
  sound: true,
  introSeen: false,
}

const stored = readStore(SETTINGS_KEY, {}) || {}

const settings = ref({
  ...DEFAULTS,
  ...stored,
  /* 主题被移除或数据异常时回落到默认值 */
  theme: THEME_KEYS.includes(stored.theme) ? stored.theme : DEFAULT_THEME,
  sound: stored.sound !== false,
  introSeen: stored.introSeen === true,
})

watch(
  settings,
  (value) => writeStore(SETTINGS_KEY, value),
  { deep: true },
)

export { settings }

export function useSettings() {
  return { settings }
}
