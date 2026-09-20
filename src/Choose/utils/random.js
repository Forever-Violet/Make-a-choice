/**
 * 可复现的伪随机工具。
 * 每次抽取使用一个"以时间戳为种子"的独立随机流，保证同一次抽取内
 * 的多次取数自洽（例如先定目标、再算稀有度不会互相干扰）。
 */

/** Mulberry32 —— 轻量、分布均匀、可播种 */
export function mulberry32(seed) {
  let state = seed | 0
  return function next() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 创建一个短生命周期的随机流 */
export function createRng() {
  return mulberry32((Date.now() ^ (Math.random() * 0xffffffff)) | 0)
}

/** [0, n) 整数 */
export function randomInt(rng, n) {
  return Math.min(n - 1, Math.floor(rng() * n))
}

/** [min, max] 浮点 */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min)
}

/**
 * 加权抽取。weight 缺省视为 1，非法值归一为 1。
 * @returns {number} 命中的下标；列表为空时返回 -1
 */
export function pickWeighted(rng, items) {
  const count = items.length
  if (count === 0) return -1
  let total = 0
  for (let i = 0; i < count; i++) total += normalizeWeight(items[i])
  let roll = rng() * total
  for (let i = 0; i < count; i++) {
    roll -= normalizeWeight(items[i])
    if (roll <= 0) return i
  }
  return count - 1
}

/** 归一化权重，保证永远落在 [MIN, MAX] 且为整数 */
export function normalizeWeight(option) {
  const raw = Number(option?.weight)
  if (!Number.isFinite(raw)) return 1
  return Math.max(1, Math.min(10, Math.round(raw)))
}

/** 按权重把 [0, totalWeight) 切分成扇区，供转盘绘制使用 */
export function buildWeightedSegments(options) {
  const total = options.reduce((sum, opt) => sum + normalizeWeight(opt), 0) || 1
  let cursor = 0
  return options.map((opt, index) => {
    const weight = normalizeWeight(opt)
    const sweep = (weight / total) * Math.PI * 2
    const segment = { index, option: opt, weight, start: cursor, sweep, mid: cursor + sweep / 2 }
    cursor += sweep
    return segment
  })
}


