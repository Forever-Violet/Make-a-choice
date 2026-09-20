import { settings } from './useSettings'
import * as sfx from '../utils/sound'

/** 音效闸门：统一判断开关，关闭时零开销 */
export function useSound() {
  const guard = (fn) => (...args) => {
    if (!settings.value.sound) return
    fn(...args)
  }

  return {
    warmup: guard(sfx.warmupAudio),
    tick: guard(sfx.playTick),
    hop: guard(sfx.playHop),
    fanfare: guard(sfx.playFanfare),
    shuffle: guard(sfx.playShuffle),
    start: guard(sfx.playStart),
    slide: guard(sfx.playSlide),
    stop: guard(sfx.playStop),
  }
}
