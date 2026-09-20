import { computed, onBeforeUnmount, ref } from 'vue'
import { DURATION, getPalette } from '../constants'
import { buildWeightedSegments, createRng, pickWeighted, randomInt, randomRange } from '../utils/random'

/**
 * 幸运转盘。
 *
 * 三个关键点：
 * 1. 扇区角度 = 权重占比，转盘本身就是概率的可视化；
 * 2. **位图尺寸与 CSS 尺寸由同一处代码设置**，并强制 1:1 正方形，
 *    避免被外部样式或 flex 压缩拉成椭圆（旧版畸变的根因）；
 * 3. 指针固定在正上方，通过解算旋转角让落点精确进入目标扇区内部。
 */

const BASE_SIZE = 300
const BASE_RADIUS = BASE_SIZE / 2 - 4
const TWO_PI = Math.PI * 2
const TOP = -Math.PI / 2

/** 归一化到 [0, 2π) */
function normalizeAngle(angle) {
  const wrapped = angle % TWO_PI
  return wrapped < 0 ? wrapped + TWO_PI : wrapped
}

/**
 * 指针（正上方）当前命中的"相对角度"。
 * 画布旋转 R 后，本地角度 θ 的扇区会出现在屏幕角度 θ + R；
 * 指针固定在 TOP，故本地角度 = TOP - R，相对正上方的偏移量即 -R。
 */
function pointerAngle(rotation) {
  return normalizeAngle(-rotation)
}

function truncate(text, maxChars) {
  if (maxChars <= 1) return ''
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text
}

/**
 * @param {{ getOptions: Function, onFinish: Function, sound?: object, size?: import('vue').Ref<number> }} options
 */
export function useWheel({ getOptions, onFinish, sound, size }) {
  const canvasRef = ref(null)
  const spinning = ref(false)
  const winnerIndex = ref(-1)
  const rotation = ref(0)

  let rafId = 0

  /** 当前边长：外部传入的响应式尺寸优先，否则用基准值 */
  const boxSize = computed(() => {
    const raw = Number(size?.value)
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : BASE_SIZE
  })

  const metrics = computed(() => {
    const side = boxSize.value
    const radius = side / 2 - side * (4 / BASE_SIZE)
    return { side, radius, hubRadius: radius * 0.32 }
  })

  function measureFontSize(count, sweep, radius) {
    const scale = radius / BASE_RADIUS
    const base =
      (count <= 6 ? 15 : count <= 10 ? 13.5 : count <= 16 ? 12 : count <= 26 ? 10.5 : 9) * scale
    return Math.max(8.5, Math.min(base, sweep * radius * 0.62))
  }

  function drawSegments(ctx, options, segments, highlight, geo) {
    const { radius, hubRadius } = geo
    const available = radius - hubRadius - radius * 0.09

    segments.forEach((segment) => {
      const start = TOP + segment.start
      const end = start + segment.sweep
      const [light, dark] = getPalette(segment.index)
      const isWinner = highlight === segment.index

      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, radius, start, end)
      ctx.closePath()

      const gradient = ctx.createRadialGradient(0, 0, hubRadius, 0, 0, radius)
      gradient.addColorStop(0, light)
      gradient.addColorStop(1, dark)
      ctx.fillStyle = gradient
      ctx.globalAlpha = highlight >= 0 && !isWinner ? 0.45 : 1
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.lineWidth = Math.max(1, radius * 0.01)
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.stroke()

      if (isWinner) {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, radius, start, end)
        ctx.closePath()
        ctx.fillStyle = 'rgba(255,255,255,0.22)'
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = Math.max(2, radius * 0.021)
        ctx.stroke()
        ctx.restore()
      }

      const fontSize = measureFontSize(options.length, segment.sweep, radius)
      const label = truncate(segment.option.text, Math.max(2, Math.floor(available / fontSize)))

      ctx.save()
      ctx.rotate(start + segment.sweep / 2)
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#ffffff'
      ctx.font = `${isWinner ? 700 : 600} ${fontSize.toFixed(1)}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`
      ctx.shadowColor = 'rgba(15,23,42,0.35)'
      ctx.shadowBlur = 3
      ctx.shadowOffsetY = 1
      if (label) ctx.fillText(label, radius - radius * 0.082, 0)
      ctx.restore()
    })

    /* 中心留白，避免文字顶到转轴 */
    ctx.beginPath()
    ctx.arc(0, 0, hubRadius - radius * 0.04, 0, TWO_PI)
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.fill()
  }

  function render() {
    const canvas = canvasRef.value
    if (!canvas) return

    const options = getOptions()
    const geo = metrics.value
    const { side, radius } = geo
    const dpr = window.devicePixelRatio || 1
    const bitmap = Math.max(1, Math.round(side * dpr))

    /*
     * 位图尺寸与 CSS 尺寸必须同时、同源设置。
     * 只要二者存在偏差，圆形就会被拉成椭圆 —— 这是转盘畸变的唯一来源。
     */
    if (canvas.width !== bitmap) {
      canvas.width = bitmap
      canvas.height = bitmap
    }
    const cssSide = `${side}px`
    if (canvas.style.width !== cssSide) {
      canvas.style.width = cssSide
      canvas.style.height = cssSide
    }

    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, side, side)

    if (options.length < 2) {
      ctx.beginPath()
      ctx.arc(side / 2, side / 2, radius * 0.96, 0, TWO_PI)
      ctx.fillStyle = 'rgba(148,163,184,0.16)'
      ctx.fill()
      return
    }

    const segments = buildWeightedSegments(options)
    ctx.save()
    ctx.translate(side / 2, side / 2)
    ctx.rotate(rotation.value)
    drawSegments(ctx, options, segments, winnerIndex.value, geo)
    ctx.restore()
  }

  /** 找出当前指针落点所在的扇区下标 */
  function segmentAt(segments, angle) {
    for (let i = 0; i < segments.length; i++) {
      const { start, sweep } = segments[i]
      if (angle >= start && angle < start + sweep) return i
    }
    return segments.length - 1
  }

  function stopAnimation() {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  }

  function spin() {
    const options = getOptions()
    if (spinning.value || options.length < 2) return

    const rng = createRng()
    const segments = buildWeightedSegments(options)
    const targetIndex = pickWeighted(rng, options)
    const segment = segments[targetIndex]

    spinning.value = true
    winnerIndex.value = -1

    /*
     * 落点解算：
     * 扇区本地角度为 TOP + start，画布整体旋转 R 后出现在屏幕角度 TOP + start + R。
     * 令其等于指针所在的正上方 TOP，得到 R = -start。
     * 因此把落点映射回旋转角，只需取负值即可。
     */
    const landing = segment.start + segment.sweep * randomRange(rng, 0.2, 0.8)
    const desired = normalizeAngle(-landing)
    const delta = normalizeAngle(desired - rotation.value)
    const rounds = 5 + randomInt(rng, 3)
    const distance = rounds * TWO_PI + delta

    const from = rotation.value
    const duration = randomRange(rng, ...DURATION.wheel)
    const startAt = performance.now()
    let lastSegment = segmentAt(segments, pointerAngle(from))

    sound?.start()

    const step = (now) => {
      const progress = Math.min((now - startAt) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 5)

      rotation.value = from + distance * eased
      render()

      const current = segmentAt(segments, pointerAngle(rotation.value))
      if (current !== lastSegment) {
        lastSegment = current
        sound?.tick(progress)
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step)
        return
      }

      rotation.value = normalizeAngle(from + distance)
      spinning.value = false
      rafId = 0
      /* 停在目标扇区后再画一帧，让高亮态与静止角度同时生效 */
      winnerIndex.value = targetIndex
      render()

      onFinish?.(targetIndex)
    }

    rafId = requestAnimationFrame(step)
  }

  function reset() {
    stopAnimation()
    spinning.value = false
    winnerIndex.value = -1
    rotation.value = 0
    render()
  }

  onBeforeUnmount(stopAnimation)

  return { canvasRef, spinning, winnerIndex, rotation, boxSize, spin, reset, render }
}
