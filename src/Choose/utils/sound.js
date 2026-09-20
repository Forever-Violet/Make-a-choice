/**
 * 轻量音效引擎：全部用 WebAudio 实时合成，不依赖任何音频资源。
 *
 * 音色取向 —— 圆润、软糯、不刺耳：
 * 1. 只用 sine / triangle，完全避开方波与锯齿波；
 * 2. 统一走 4kHz 低通，削掉最容易"扎耳朵"的高频；
 * 3. 每个音都带起音渐入，最短 8ms，杜绝爆音；
 * 4. 整体音量压在 0.02–0.07，比系统提示音还轻一档；
 * 5. 抽取音用"音高下滑"模拟木鱼／马林巴的圆头质感。
 */

let context = null
let master = null

function getContext() {
  if (typeof window === 'undefined') return null
  const AudioCtor = window.AudioContext || window.webkitAudioContext
  if (!AudioCtor) return null

  if (!context) {
    try {
      context = new AudioCtor()
    } catch {
      return null
    }
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context
}

/** 总线：统一走低通 + 总音量，保证任何音色都不会刺耳 */
function getBus(ctx) {
  if (master) return master

  master = ctx.createGain()
  master.gain.value = 0.85

  const softener = ctx.createBiquadFilter()
  softener.type = 'lowpass'
  softener.frequency.value = 4200
  softener.Q.value = 0.5

  master.connect(softener)
  softener.connect(ctx.destination)
  return master
}

/** 在首次用户交互时调用，避免首个音效被浏览器延迟 */
export function warmupAudio() {
  getContext()
}

/**
 * 合成一个音符。
 * @param {{ frequency:number, endFrequency?:number, duration?:number, volume?:number,
 *           type?:OscillatorType, delay?:number, attack?:number, wobble?:number }} options
 */
function tone({
  frequency,
  endFrequency = 0,
  duration = 0.12,
  volume = 0.05,
  type = 'sine',
  delay = 0,
  attack = 0.008,
  wobble = 0,
}) {
  const ctx = getContext()
  if (!ctx) return

  try {
    const start = ctx.currentTime + delay
    const stop = start + duration + 0.04

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(frequency, start)
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), start + duration)
    }

    /* 轻微颤动，让音色更"软"、更有玩具感 */
    if (wobble) {
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 7
      lfoGain.gain.value = wobble
      lfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)
      lfo.start(start)
      lfo.stop(stop)
    }

    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, stop)

    osc.connect(gain)
    gain.connect(getBus(ctx))
    osc.start(start)
    osc.stop(stop)
  } catch {
    /* 静默降级：音效永远不该影响功能 */
  }
}

/** 转盘／滚轴：音高随转速下滑的木鱼声 */
export function playTick(progress = 0) {
  const speed = 1 - Math.min(1, Math.max(0, progress))
  tone({
    frequency: 780 + speed * 320,
    endFrequency: 520 + speed * 180,
    duration: 0.055,
    volume: 0.022 + speed * 0.016,
    type: 'sine',
  })
}

/** 方块跳动：圆头马林巴 */
export function playHop(progress = 0) {
  const speed = 1 - Math.min(1, Math.max(0, progress))
  tone({
    frequency: 560 + speed * 180,
    endFrequency: 430,
    duration: 0.085,
    volume: 0.03 + speed * 0.012,
    type: 'sine',
  })
}

/** 洗牌：一连串很轻的沙沙声 */
export function playShuffle() {
  tone({
    frequency: 620 + Math.random() * 260,
    duration: 0.05,
    volume: 0.014,
    type: 'triangle',
  })
}

/** 起手：柔和的上滑 whoosh */
export function playStart() {
  tone({ frequency: 300, endFrequency: 640, duration: 0.24, volume: 0.045, type: 'sine' })
  tone({ frequency: 190, duration: 0.2, volume: 0.02, type: 'sine', attack: 0.02 })
}

/**
 * 大地球滑步：金从指针前滑走的那一下"咻——"
 * 用大跨度的下滑音 + 少量颤音，滑稽但不尖利。
 */
export function playSlide() {
  tone({ frequency: 940, endFrequency: 280, duration: 0.42, volume: 0.05, type: 'sine', wobble: 14 })
  tone({
    frequency: 1180,
    endFrequency: 400,
    duration: 0.36,
    volume: 0.016,
    type: 'triangle',
    delay: 0.03,
  })
}

/** 大地球急停：两声干脆的上扬短音，像手刹拉停 */
export function playStop() {
  tone({ frequency: 640, duration: 0.1, volume: 0.05, type: 'sine' })
  tone({ frequency: 960, duration: 0.18, volume: 0.05, type: 'sine', delay: 0.085, wobble: 3 })
}

/* 五声音阶（C 大调宫调式）—— 天然"好听且不刺耳" */
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]

/**
 * 揭晓：越稀有，琶音越长、越亮。
 * @param {number} tier 0 = 普通 … 4 = 传说
 */
export function playFanfare(tier = 2) {
  const level = Math.min(4, Math.max(0, Math.round(tier)))
  const count = 3 + level

  for (let i = 0; i < count; i++) {
    const frequency = PENTATONIC[i % PENTATONIC.length] * (i >= PENTATONIC.length ? 2 : 1)
    tone({
      frequency,
      duration: 0.46,
      volume: 0.058 - i * 0.004,
      type: 'sine',
      delay: i * 0.082,
      attack: 0.012,
      wobble: 2.5,
    })
  }

  /* 稀有结果补一颗小星星，普通结果保持干净 */
  if (level >= 2) {
    tone({
      frequency: 1567.98,
      duration: 0.7,
      volume: 0.024,
      type: 'sine',
      delay: count * 0.082 + 0.05,
      attack: 0.02,
      wobble: 4,
    })
  }
}
