export { Spring } from './spring';
export { clock, advance, later, wake, sleep, type FrameFn } from './clock';
export { TAU, clamp, lerp, easeIn, easeOut, easeBack, rnd, setSeed } from './math';
export {
  at,
  burst,
  calm,
  createLayer,
  liveEffects,
  palette,
  puff,
  removeLayer,
  shards,
  slash,
  sparkle,
  spawn,
  speedLines,
  splash,
  ticks,
  wobble,
  type Draw,
  type Effect,
  type Layer,
  type Palette,
  type Point,
} from './fx';
export { sfx, paintWord, WORDS, type Word, type SfxStyle, type SfxOptions } from './sfx';
export { useFrame, useBackLayer, useSquash, type Squash, type SquashOptions } from './composables';
