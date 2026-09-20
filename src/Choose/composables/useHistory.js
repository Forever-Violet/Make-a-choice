import { ref, watch } from 'vue'
import { HISTORY_KEY, HISTORY_LIMIT } from '../constants'
import { createId, readStore, writeStore } from '../utils/storage'

/** 抽取历史：全局一份，按模板 id 归属，最多保留 HISTORY_LIMIT 条 */

const stored = readStore(HISTORY_KEY, [])
const entries = ref(Array.isArray(stored) ? stored.slice(0, HISTORY_LIMIT) : [])

watch(
  entries,
  (value) => writeStore(HISTORY_KEY, value),
  { deep: true },
)

export function pushHistory({ templateId, templateName, text, mode, rarity }) {
  entries.value.unshift({
    id: createId('his'),
    templateId,
    templateName,
    text,
    mode,
    rarity: rarity || '',
    at: Date.now(),
  })
  if (entries.value.length > HISTORY_LIMIT) entries.value.length = HISTORY_LIMIT
}

export function clearHistory() {
  entries.value = []
}

export function removeHistory(id) {
  entries.value = entries.value.filter((item) => item.id !== id)
}

export function useHistory() {
  return { entries, pushHistory, clearHistory, removeHistory }
}
