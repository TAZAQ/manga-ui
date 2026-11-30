export { Spring } from './spring.ts';
export { clock, advance, later, wake, sleep, type FrameFn } from './clock.ts';
export { TAU, clamp, lerp, easeIn, easeOut, easeBack, rnd, setSeed } from './math.ts';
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
} from './fx.ts';
export { sfx, paintWord, WORDS, type Word, type SfxStyle, type SfxOptions } from './sfx.ts';
export { useFrame, useBackLayer, useSquash, type Squash, type SquashOptions } from './composables.ts';
