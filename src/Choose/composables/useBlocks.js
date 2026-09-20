import { onBeforeUnmount, ref } from 'vue'
import { DURATION } from '../constants'
import { createRng, pickWeighted, randomInt } from '../utils/random'

/**
 * 随机方块（跑马灯）。
 * 采用「先快后慢」的非匀速跳动：前 72% 保持高频，尾段按幂次减速，
 * 比固定间隔更有"减速停住"的物理感，同时用加权抽取保证概率与权重一致。
 */

const FAST_MS = DURATION.blockHop
const SLOW_MS = 300
const FAST_RATIO = 0.72

export function useBlocks({ getOptions, onFinish, sound }) {
  const spinning = ref(false)
  const highlightIndex = ref(-1)

  let timer = 0

  function delayFor(hop, totalHops) {
    const pivot = totalHops * FAST_RATIO
    if (hop < pivot) return FAST_MS
    const ratio = (hop - pivot) / Math.max(1, totalHops - pivot)
    return FAST_MS + (SLOW_MS - FAST_MS) * Math.pow(ratio, 2.2)
  }

  function clearTimer() {
    if (timer) clearTimeout(timer)
    timer = 0
  }

  function run() {
    const options = getOptions()
    if (spinning.value || options.length < 2) return

    const rng = createRng()
    const totalHops = 24 + randomInt(rng, 12)
    const targetIndex = pickWeighted(rng, options)

    spinning.value = true
    sound?.start()

    let hop = 0

    const tick = () => {
      const isLast = hop >= totalHops - 1

      if (isLast) {
        highlightIndex.value = targetIndex
        spinning.value = false
        timer = 0
        onFinish?.(targetIndex)
        return
      }

      const next = pickWeighted(rng, options)
      highlightIndex.value = next === highlightIndex.value ? (next + 1) % options.length : next
      sound?.hop(hop / totalHops)

      hop += 1
      timer = setTimeout(tick, delayFor(hop, totalHops))
    }

    tick()
  }

  function reset() {
    clearTimer()
    spinning.value = false
    highlightIndex.value = -1
  }

  onBeforeUnmount(clearTimer)

  return { spinning, highlightIndex, run, reset }
}
