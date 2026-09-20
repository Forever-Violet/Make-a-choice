import { nextTick, onBeforeUnmount, ref } from 'vue'
import { DURATION, RARITY_TIERS, RARITY_TOTAL_WEIGHT } from '../constants'
import { createRng, pickWeighted, randomRange } from '../utils/random'

/**
 * CS 开箱滚轴。
 *
 * 还原思路（对照真实开箱的观感）：
 * 1. **滚动距离恒定**：无论 2 个还是 50 个选项，胶卷总位移都锁定在 TARGET_TRAVEL 附近，
 *    这样节奏、时长、峰值速度才能保持一致 —— 旧版按"轮数"算，选项少时距离过短，
 *    整个动画一闪而过，这正是"太快"的根因。
 * 2. **三段节奏**：0–8% 蓄力起步，8%–62% 匀速冲刺，62%–100% 长减速。
 *    真实的开箱后 1/3 时间几乎全用在减速上，最后两张牌每张要停 300ms 以上。
 * 3. **步长含间距**：STEP = 卡片宽 + 间距，否则取整后会与目标卡片错位。
 * 4. 逐帧位移直接写 DOM transform，不走响应式，避免几百张卡片每帧 diff。
 */

export const CARD_WIDTH = 112
export const CARD_GAP = 10
export const STEP = CARD_WIDTH + CARD_GAP

/** 目标总位移（px），约 50 张卡片的长度 */
const TARGET_TRAVEL = 7200
const MAX_EXTRA_ROUNDS = 40
const TRAIL_COPIES = 3
const PREVIEW_COPIES = 2
const PREVIEW_MAX_CARDS = 24

const LEGENDARY_TIER = RARITY_TIERS[RARITY_TIERS.length - 1]

/**
 * 「大地球滑步」彩蛋概率。
 *
 * 关键前提：**结果先定，概率分毫不动**。这里做的只是在减速段
 * 于中奖卡左侧紧邻的位置摆一张"假金"，让它从指针前滑过去 ——
 * 于是就有了"金从眼前溜走"的名场面。真金率依然是权重算出来的那个数。
 */
const SLIDE_CHANCE = 0.42

/**
 * 开箱缓动：蓄力 → 冲刺 → 长减速。
 * 返回值是"已走过的总位移比例"，必须满足 f(0)=0、f(1)=1 且单调递增。
 */
function easeCaseOpening(t) {
  if (t <= 0.08) return 0.05 * Math.pow(t / 0.08, 2)

  if (t <= 0.62) return 0.05 + 0.8 * ((t - 0.08) / 0.54)

  const p = (t - 0.62) / 0.38
  return 0.85 + 0.15 * (1 - Math.pow(1 - p, 2.6))
}

function rollRarity(rng) {
  let roll = rng() * RARITY_TOTAL_WEIGHT
  for (const tier of RARITY_TIERS) {
    roll -= tier.weight
    if (roll <= 0) return tier
  }
  return RARITY_TIERS[0]
}

export function useCsgo({ getOptions, onFinish, sound }) {
  const viewportRef = ref(null)
  const stripRef = ref(null)
  const strip = ref([])
  const phase = ref('idle') // idle | spinning | result
  const winnerGlobal = ref(-1)
  const winnerIndex = ref(-1)
  const winnerRarity = ref(null)
  /** 从指针前滑过去的那张"假金"卡下标，-1 表示没有 */
  const slideIndex = ref(-1)

  let rafId = 0

  function paint(offset) {
    const el = stripRef.value
    if (el) el.style.transform = `translate3d(${-offset}px, 0, 0)`
  }

  /**
   * @param {number} copies 重复轮数
   * @param {Function} rng 随机流
   * @param {Map<number, object>} [overrides] 指定下标强制为某个稀有度（用于彩蛋）
   */
  function buildStrip(copies, rng, overrides) {
    const options = getOptions()
    const cards = []
    for (let copy = 0; copy < copies; copy++) {
      options.forEach((option, optionIndex) => {
        const globalIndex = copy * options.length + optionIndex
        cards.push({
          key: `${copy}-${option.id ?? optionIndex}`,
          text: option.text,
          optionIndex,
          globalIndex,
          rarity: overrides?.get(globalIndex) || rollRarity(rng),
        })
      })
    }
    return cards
  }

  function cancel() {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  }

  function previewCopies(count) {
    return Math.max(1, Math.min(PREVIEW_COPIES, Math.ceil(PREVIEW_MAX_CARDS / count)))
  }

  /** 待机态：只铺少量卡片做预览，避免渲染上百个节点 */
  function preview() {
    cancel()
    const options = getOptions()

    phase.value = 'idle'
    winnerGlobal.value = -1
    winnerIndex.value = -1
    winnerRarity.value = null
    slideIndex.value = -1
    strip.value = options.length < 2 ? [] : buildStrip(previewCopies(options.length), createRng())
    paint(0)
  }

  async function open() {
    const options = getOptions()
    if (phase.value === 'spinning' || options.length < 2) return

    const count = options.length
    const rng = createRng()
    const viewport = viewportRef.value
    const containerWidth = viewport?.clientWidth || 420

    /* 先定结果，再反推需要铺多少轮卡片，才能让总位移刚好落在 TARGET_TRAVEL 附近 */
    const targetIndex = pickWeighted(rng, options)
    const desiredTravel = TARGET_TRAVEL + randomRange(rng, -500, 900)
    const offsetBase = containerWidth / 2 - CARD_WIDTH / 2
    const extraRounds = Math.max(
      1,
      Math.min(
        MAX_EXTRA_ROUNDS,
        Math.round((desiredTravel + offsetBase - targetIndex * STEP) / (count * STEP)),
      ),
    )
    const targetGlobal = extraRounds * count + targetIndex

    /*
     * 彩蛋排布：中奖卡的稀有度先落定。
     * 若它不是传说，就有机会在它左边紧邻处塞一张假金 —— 那张金会在减速段
     * 从指针前滑过去，也就是「大地球滑步」。中奖结果与概率完全不受影响。
     */
    const winnerTier = rollRarity(rng)
    const overrides = new Map([[targetGlobal, winnerTier]])
    const wantSlide = winnerTier.key !== LEGENDARY_TIER.key && rng() < SLIDE_CHANCE
    if (wantSlide) overrides.set(targetGlobal - 1, LEGENDARY_TIER)

    strip.value = buildStrip(extraRounds + TRAIL_COPIES, rng, overrides)
    phase.value = 'spinning'
    winnerGlobal.value = -1
    winnerIndex.value = -1
    winnerRarity.value = null
    slideIndex.value = -1
    paint(0)

    /* 等新胶卷上屏后再取几何，保证测量与渲染的是同一份 DOM */
    await nextTick()

    const total = Math.max(0, targetGlobal * STEP - offsetBase)
    const duration = randomRange(rng, ...DURATION.csgo)
    const startAt = performance.now()

    /* 假金卡的中心恰好比中奖卡靠左一个 STEP，越过指针的时刻可以精确推算 */
    const slideAt = wantSlide ? targetGlobal - 1 : -1
    const slideTrigger = total - STEP
    let slidePlayed = false
    let lastSlot = -1

    sound?.start()

    const step = (now) => {
      const progress = Math.min((now - startAt) / duration, 1)
      const current = total * easeCaseOpening(progress)
      paint(current)

      const slot = Math.floor(current / STEP)
      if (slot !== lastSlot) {
        lastSlot = slot
        sound?.tick(progress)
      }

      /* 金卡正在指针前滑走的那一刻，配一声"咻——" */
      if (slideAt >= 0 && !slidePlayed && current >= slideTrigger) {
        slidePlayed = true
        sound?.slide()
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step)
        return
      }

      paint(total)
      rafId = 0
      phase.value = 'result'
      winnerGlobal.value = targetGlobal
      winnerIndex.value = targetIndex
      winnerRarity.value = winnerTier
      slideIndex.value = slideAt

      /* 真·传说就是「大地球急停」：稳稳停在金上 */
      if (winnerTier.key === LEGENDARY_TIER.key) sound?.stop()

      onFinish?.(targetIndex, winnerTier, { slidePast: slideAt >= 0 })
    }

    rafId = requestAnimationFrame(step)
  }

  onBeforeUnmount(cancel)

  return {
    viewportRef,
    stripRef,
    strip,
    phase,
    winnerGlobal,
    winnerIndex,
    winnerRarity,
    slideIndex,
    open,
    reset: preview,
    preview,
    cardWidth: CARD_WIDTH,
    cardGap: CARD_GAP,
  }
}
