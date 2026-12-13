// fight.js — the fight simulation for Lantern Tide, extracted from main.js.
//
// A FightSession owns everything that happens between the hook-set and the
// landing net: the fish's behaviour pattern (calm → telegraph → surge →
// rest), line tension and stress, stamina and distance, and the leaps that
// throw the fish out of the water on a surge. main.js stays the referee: it
// feeds the session the player's hold/release input and the gear stats each
// frame, plays the sound and splash effects the session asks for, and acts
// on the outcome ('land' | 'snap' | 'escape' | null) the step returns.
//
// The session is deliberately free of DOM, canvas and audio imports so the
// whole tension model can be read — and reasoned about — on its own.

/** Behaviour cycle: a calm fish telegraphs, surges, then rests. */
const NEXT_PATTERN = { calm: 'telegraph', telegraph: 'surge', surge: 'rest', rest: 'calm' };

/** Seconds spent in each pattern before the fish's fight rating speeds it up. */
function patternSeconds(pattern, rand) {
  return { calm: rand(1.4, 2.6), telegraph: 0.75, surge: rand(0.9, 1.4), rest: rand(1.2, 2.1) }[pattern];
}

/** How much harder reeling pulls on the line in each pattern. */
const TENSION_GAIN = { calm: 1, telegraph: 1.5, surge: 2.4, rest: 0.5 };

export class FightSession {
  /**
   * @param {object} fish hooked fish: species, kg, value, size, stamina,
   *   dist (metres out), x/y/angle/facing for the renderer, pattern state.
   * @param {number} tension starting line tension, 0–100.
   */
  constructor(fish, tension = 34) {
    this.fish = fish;
    this.tension = tension;
    this.lineStress = 0; // seconds spent in the red, against line strength
    this.lineTarget = null; // where the line meets the fish's mouth
  }

  /** Start a fight from a freshly hooked catch roll. */
  static hook(rolled, castDist, bobberX, waterY, rand) {
    const size = 44 + Math.min(72, rolled.kg * 7);
    return new FightSession({
      ...rolled, size, stamina: 1, dist: Math.max(10, castDist),
      x: bobberX, y: waterY + 36, facing: -1, angle: 0,
      pattern: 'calm', patternT: rand(1.2, 2.2), leapT: rand(1.5, 3), leap: 0,
    });
  }

  /** A frozen, posed fight for the deterministic screenshot scenes. */
  static posed(fish, tension) {
    return new FightSession(fish, tension);
  }

  /** Advance the pattern clock; a surge asks for its sound and splash. */
  #advancePattern(dt, rand, fx) {
    const h = this.fish;
    h.patternT -= dt;
    if (h.patternT > 0) return;
    h.pattern = NEXT_PATTERN[h.pattern];
    h.patternT = patternSeconds(h.pattern, rand) / Math.max(0.6, h.species.fight * 0.8);
    if (h.pattern === 'surge') { fx.surge(h.x); h.leap = 1; }
  }

  /**
   * One frame of holding or releasing: tension, distance and stamina.
   * Holding reels the fish in but loads the line (worst through a surge);
   * releasing bleeds tension off while a surging fish takes line back.
   */
  #applyHoldRelease(dt, hold, stats, fx) {
    const h = this.fish;
    const fight = h.species.fight;
    if (hold) {
      this.tension += (13 + fight * 9) * stats.tensionGain * TENSION_GAIN[h.pattern] * dt;
      const reelRate = 3.1 * stats.reelSpeed * (h.pattern === 'rest' ? 1.5 : h.pattern === 'surge' ? 0.25 : 1)
        * (1.25 - h.stamina * 0.55);
      h.dist -= reelRate * dt;
      h.stamina -= dt * (h.pattern === 'rest' ? 0.075 : 0.038) / Math.max(0.55, fight * 0.75);
      if (Math.random() < dt * 14) fx.reel();
    } else {
      this.tension -= 58 * dt;
      if (h.pattern === 'surge') { this.tension += 17 * dt; h.dist += 2.6 * fight * dt; }
      else if (h.pattern === 'calm') h.dist += 0.35 * dt;
      h.stamina += dt * 0.006; // it recovers a little while you rest it
    }
    if (h.pattern === 'surge') h.stamina -= dt * 0.02;
    this.tension = Math.max(0, Math.min(100, this.tension));
    h.stamina = Math.max(0, Math.min(1, h.stamina));
  }

  /** Snap, escape or landing check; null while the fight is still on. */
  #outcome(dt, stats) {
    if (this.tension > 90) this.lineStress += dt;
    else this.lineStress = Math.max(0, this.lineStress - dt * 1.6);
    if (this.lineStress > 0.85 * stats.lineStrength) return 'snap';
    if (this.fish.dist > 62) return 'escape';
    if (this.fish.dist <= 2.4) return 'land';
    return null;
  }

  /** Screen position: distance maps to x; leaps arc out of the water. */
  #placeFish(dt, waterY, now, rand, fx) {
    const h = this.fish;
    h.leap = Math.max(0, h.leap - dt * 0.9);
    h.leapT -= dt;
    if (h.leapT <= 0) { h.leap = Math.max(h.leap, 0.8); h.leapT = rand(2.4, 4.5); fx.leap(h.x); }
    const leapArc = Math.sin(Math.min(1, h.leap) * Math.PI);
    h.x = 318 + h.dist * 11.5;
    h.y = waterY + 40 - leapArc * 128 + Math.sin(now / 240) * 5;
    h.angle = -leapArc * 0.55 + (h.pattern === 'surge' ? 0.12 : 0);
    h.facing = -1;
    const mouth = -h.size * h.species.shape.len * 0.5; // local mouth x, facing left
    this.lineTarget = {
      x: h.x + mouth * Math.cos(h.angle),
      y: h.y + mouth * Math.sin(h.angle),
    };
    if (Math.random() < dt * 3) fx.ripple(h.x);
  }

  /**
   * Step the fight one frame.
   * env: { hold, stats, rand, waterY, now, fx: { surge, reel, leap, ripple } }
   * Returns 'land' | 'snap' | 'escape' when the fight ends, else null.
   */
  step(dt, env) {
    this.#advancePattern(dt, env.rand, env.fx);
    this.#applyHoldRelease(dt, env.hold, env.stats, env.fx);
    const outcome = this.#outcome(dt, env.stats);
    if (outcome) return outcome;
    this.#placeFish(dt, env.waterY, env.now, env.rand, env.fx);
    return null;
  }
}
