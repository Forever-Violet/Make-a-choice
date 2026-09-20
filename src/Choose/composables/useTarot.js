import { onBeforeUnmount, ref } from 'vue'
import { createRng, pickWeighted, randomRange } from '../utils/random'

/**
 * 塔罗牌。
 * 洗牌完全交给 CSS 动画驱动（随机位移 / 旋转 / 延迟写在 CSS 变量里），
 * JS 只负责切换阶段，避免旧版用 setInterval 逐帧改数组导致的卡顿与定时器泄漏。
 */

const SHUFFLE_MS = 1500
const FLIP_MS = 760
const CARD_SPREAD = 26

export function useTarot({ getOptions, onFinish, sound }) {
  const phase = ref('idle') // idle | shuffling | revealing | done
  const cards = ref([])
  const winnerIndex = ref(-1)
  const token = ref(0)

  let timers = []

  function clearTimers() {
    timers.forEach(clearTimeout)
    timers = []
  }

  /** 生成待机牌面：全部背面朝上，顺序与选项一致 */
  function buildIdle() {
    cards.value = getOptions().map((option, index) => ({
      id: option.id ?? `t${index}`,
      text: option.text,
      optionIndex: index,
      flipped: false,
      dimmed: false,
      dx: 0,
      dy: 0,
      rot: 0,
      delay: 0,
    }))
  }

  function draw() {
    const options = getOptions()
    if (phase.value === 'shuffling' || phase.value === 'revealing') return
    if (options.length < 2) return

    clearTimers()
    const rng = createRng()
    const target = pickWeighted(rng, options)

    winnerIndex.value = -1
    token.value += 1
    phase.value = 'shuffling'
    sound?.start()

    /* 洗牌：随机扰动每个卡片的位置与角度，视觉上像被抛起重组 */
    cards.value = options.map((option, index) => ({
      id: option.id ?? `t${index}`,
      text: option.text,
      optionIndex: index,
      flipped: false,
      dimmed: false,
      dx: randomRange(rng, -CARD_SPREAD, CARD_SPREAD),
      dy: randomRange(rng, -CARD_SPREAD * 0.7, CARD_SPREAD * 0.7),
      rot: randomRange(rng, -16, 16),
      delay: randomRange(rng, 0, 260),
    }))

    const shuffleLoop = setInterval(() => sound?.shuffle(), 130)
    timers.push(setTimeout(() => clearInterval(shuffleLoop), SHUFFLE_MS))
    timers.push(
      setTimeout(() => {
        clearInterval(shuffleLoop)
        phase.value = 'revealing'
        cards.value = cards.value.map((card, index) => ({
          ...card,
          dx: 0,
          dy: 0,
          rot: 0,
          delay: 0,
          flipped: index === target,
          dimmed: index !== target,
        }))
        winnerIndex.value = target

        timers.push(
          setTimeout(() => {
            phase.value = 'done'
            onFinish?.(target)
          }, FLIP_MS),
        )
      }, SHUFFLE_MS),
    )
  }

  function reset() {
    clearTimers()
    phase.value = 'idle'
    winnerIndex.value = -1
    buildIdle()
  }

  onBeforeUnmount(clearTimers)

  return { phase, cards, winnerIndex, token, draw, reset, buildIdle }
}
