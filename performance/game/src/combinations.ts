import { resolve } from '../../engine.js'
import type { Contact } from './boot'
// [time in s, surface, side relative to exit, lateral m/s, forward m/s]
type Beat = [number, Contact['surface'], number, number, number]
export const sequences: Record<string, Beat[]> = {
  double: [
    [0.055, 'inside', -1, 2.4, 0.15],
    [0.195, 'inside', 1, -1.7, 1.9],
  ],
  drag: [
    [0.073, 'sole', 1, 0.4, -2.05],
    [0.24, 'outside', 1, 1.75, 1.6],
  ],
  cut: [[0.061, 'outside', 1, 2.2, 1.65]],
  roll: [
    [0.067, 'sole', -1, 2.7, 0.1],
    [0.21, 'inside', 1, -0.35, 1.1],
  ],
}
export class Sequence {
  age = 0
  cursor = 0
  contact: Contact | undefined
  constructor(
    public beats: Beat[],
    public exit: number,
    public rate: number,
  ) {}
  step(p: any, b: any, dt: number) {
    this.age += dt * this.rate
    const beat = this.beats[this.cursor]
    if (this.contact) this.contact.age += dt
    if (!beat) return (this.contact?.age ?? 1) < 0.115
    const [at, surface, sign, lateral, forward] = beat
    const side = this.exit * sign
    if (this.age >= at - 0.046) this.contact = { surface, side, age: this.age - at }
    if (this.age >= at) {
      const gap = Math.hypot(p.x - b.x, p.y - b.y)
      if (gap > 28) return false
      const skill = resolve('dribble', p.cap, {
        foot: side === 1 ? 'L' : 'R',
        speed: (Math.hypot(p.vx, p.vy) * 16) / 466,
        space: Math.max(0, 3 - gap * 0.07),
      })
      const dx = (forward * 466) / 16,
        dy = (lateral * this.exit * (1.25 - 0.36 * skill.quality) * 466) / 16
      b.vx = p.vx + dx * p.facingX + dy * p.facingY
      b.vy = p.vy + dx * p.facingY - dy * p.facingX
      this.cursor++
    }
    return true
  }
}
