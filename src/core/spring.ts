/** A damped spring: what makes a control overshoot and settle instead of stopping dead. */
export class Spring {
  v = 0;
  x: number;
  to: number;
  k: number;
  d: number;
  /** `k` is stiffness, `d` is damping. */
  constructor(x = 0, k = 300, d = 20) {
    this.x = this.to = x;
    this.k = k;
    this.d = d;
  }

  /** Advance by `dt` seconds (fixed 8 ms substeps keep stiff springs stable). Returns the new position. */
  step(dt: number): number {
    if (!(dt > 0)) return this.x;
    const n = Math.ceil(dt / 0.008);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h;
      this.x += this.v * h;
    }
    if (this.settled) this.set(this.to); // land exactly, so styles don't keep a 1.0007 residue
    return this.x;
  }

  /** True once the spring is at rest on its target. */
  get settled(): boolean {
    return Math.abs(this.x - this.to) < 0.001 && Math.abs(this.v) < 0.01;
  }

  /** Jump to `x` with no motion. */
  set(x: number): void {
    this.x = this.to = x;
    this.v = 0;
  }
}
