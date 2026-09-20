/**
 * 全局静态配置：存储键、容量上限、配色、模式与稀有度定义。
 * 所有"魔法数字"集中在此，业务代码只引用常量。
 */

/* ---------------- 存储 ---------------- */
export const STORE_KEY = 'choose.templates.v1'
export const HISTORY_KEY = 'choose.history.v1'
export const SETTINGS_KEY = 'choose.settings.v1'
/** 旧版本使用的键名，仅在首次升级时读取一次，不做删除 */
export const LEGACY_STORE_KEY = 'choose_templates'

/* ---------------- 容量 ---------------- */
export const MAX_TEMPLATES = 10
export const MAX_OPTIONS = 50
export const MAX_WEIGHT = 10
export const MIN_WEIGHT = 1
export const HISTORY_LIMIT = 80

/* ---------------- 默认数据 ---------------- */
export const DEFAULT_OPTIONS = ['麻辣烫', '黄焖鸡', '兰州拉面', '沙县小吃', '炸鸡汉堡', '麻辣香锅']

/* ---------------- 配色 ----------------
 * [浅, 深] 成对出现，用于生成渐变，保证四种模式视觉统一。
 */
export const PALETTE = [
  ['#7DB8FF', '#3B82F6'],
  ['#7FE3D4', '#14B8A6'],
  ['#FFC98B', '#F97316'],
  ['#FFA9D2', '#EC4899'],
  ['#C9B6FF', '#8B5CF6'],
  ['#9BE8B4', '#22C55E'],
  ['#FFDF8E', '#F59E0B'],
  ['#8FD8FF', '#0EA5E9'],
  ['#FFA8A8', '#EF4444'],
  ['#B4C0FF', '#6366F1'],
  ['#8CE9C8', '#10B981'],
  ['#E4AEFF', '#A855F7'],
  ['#FFB08A', '#EA580C'],
  ['#A8D4FF', '#2563EB'],
  ['#FFA7F0', '#D946EF'],
  ['#8EE7E0', '#0D9488'],
]

export function getPalette(index) {
  return PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length]
}

export function getGradient(index, deg = 135) {
  const [light, dark] = getPalette(index)
  return `linear-gradient(${deg}deg, ${light}, ${dark})`
}

/* ---------------- 选择模式 ---------------- */
export const MODES = [
  {
    key: 'wheel',
    label: '幸运转盘',
    icon: '🎡',
    desc: '扇区面积 = 中奖概率。转起来，指针停在哪儿就是哪儿。',
    action: '开始转动',
    actionIcon: '🎯',
  },
  {
    key: 'blocks',
    label: '随机方块',
    icon: '🎲',
    desc: '跑马灯式高速跳动，最后定格放大高亮的那一项。',
    action: '随机选择',
    actionIcon: '✨',
  },
  {
    key: 'csgo',
    label: 'CS 开箱',
    icon: '🎰',
    desc: '模拟开箱滚轴，白蓝紫粉金五档稀有度，看看今天手气如何。',
    action: '开启箱子',
    actionIcon: '🔓',
  },
  {
    key: 'tarot',
    label: '塔罗牌',
    icon: '🃏',
    desc: '洗牌之后翻开唯一那张牌，把决定权交给命运。',
    action: '抽取塔罗',
    actionIcon: '🔮',
  },
]

export const MODE_MAP = MODES.reduce((acc, m) => {
  acc[m.key] = m
  return acc
}, {})

export function getMode(key) {
  return MODE_MAP[key] || MODES[0]
}

/* ---------------- 界面主题 ---------------- */
export const DEFAULT_THEME = 'cream'

export const THEMES = [
  { key: 'cream', label: '奶油', desc: '柔粉糖果', swatch: '#fdf2f7', dots: ['#f472b6', '#7cc4f0', '#c4a7f7'] },
  { key: 'aurora', label: '极光', desc: '清新蓝青', swatch: '#eef6ff', dots: ['#3b82f6', '#06b6d4', '#8b5cf6'] },
  { key: 'sakura', label: '樱花', desc: '深玫粉调', swatch: '#fdf1f7', dots: ['#ec4899', '#fb7185', '#c084fc'] },
  { key: 'mint', label: '薄荷', desc: '清爽绿意', swatch: '#eefaf4', dots: ['#10b981', '#06b6d4', '#34d399'] },
  { key: 'dusk', label: '暮色', desc: '优雅紫罗兰', swatch: '#f3f0fd', dots: ['#8b5cf6', '#6366f1', '#a855f7'] },
  { key: 'graphite', label: '石墨', desc: '克制极简', swatch: '#f2f4f6', dots: ['#334155', '#475569', '#0ea5e9'] },
]

export const THEME_KEYS = THEMES.map((theme) => theme.key)

/* ---------------- 开箱稀有度 ---------------- */
export const RARITY_TIERS = [
  { key: 'common', label: '普通', color: '#94A3B8', bg: 'linear-gradient(150deg, #E2E8F0, #B6C2D2)', text: '#334155', weight: 50 },
  { key: 'rare', label: '稀有', color: '#3B82F6', bg: 'linear-gradient(150deg, #93C5FD, #2563EB)', text: '#FFFFFF', weight: 30 },
  { key: 'epic', label: '史诗', color: '#8B5CF6', bg: 'linear-gradient(150deg, #C4B5FD, #7C3AED)', text: '#FFFFFF', weight: 12 },
  { key: 'pink', label: '隐秘', color: '#EC4899', bg: 'linear-gradient(150deg, #F9A8D4, #DB2777)', text: '#FFFFFF', weight: 6 },
  { key: 'legendary', label: '传说', color: '#F59E0B', bg: 'linear-gradient(150deg, #FDE68A, #D97706)', text: '#422006', weight: 2 },
]

export const RARITY_TOTAL_WEIGHT = RARITY_TIERS.reduce((sum, tier) => sum + tier.weight, 0)

/* ---------------- 动画节奏（毫秒） ---------------- */
export const DURATION = {
  wheel: [4200, 5600],
  /* 开箱：真实开箱的后 1/3 时间几乎都在减速，所以给足总时长 */
  csgo: [6800, 7900],
  blockHop: 78,
  tarotShuffle: 90,
  resultAutoClose: 6500,
  toast: 2200,
}
