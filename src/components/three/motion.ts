/**
 * Frame-rate independent easing for the 3D objects.
 *
 * Every object on the site runs the same loop: read the clock, move each value
 * toward its target by a share that depends on elapsed time, never on the
 * number of frames. A 20 fps CPU rasteriser, a 60 Hz laptop and a 144 Hz
 * monitor then draw the same motion at the same speed.
 */

/** Exponential approach: fast at first, then a long soft landing. `rate` is in 1/seconds. */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}

/** Clamps a step so a stalled tab never makes an object jump on the next frame. */
export function step(now: number, last: number): number {
  return Math.min(0.05, Math.max(0, (now - last) / 1000))
}
