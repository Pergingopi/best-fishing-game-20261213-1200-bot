// shop.js — gear catalogue and the numbers behind it. Every upgrade changes a
// real stat in main.js: cast reach, reel speed, bite speed/rarity, line strength.

export const GEAR = [
  { id: 'rod',  name: 'Rod',  icon: '🎣',
    tiers: ['Bamboo Rod', 'Cedar Rod', 'Carbon Rod', 'Lanternwood Rod'],
    prices: [0, 120, 340, 800],
    blurb: lvl => `cast reach ×${(1 + lvl * 0.22).toFixed(2)} · wider hook window` },
  { id: 'reel', name: 'Reel', icon: '🌀',
    tiers: ['Wooden Spool', 'Brass Reel', 'Smooth-drag Reel', 'Tidewinch'],
    prices: [0, 100, 300, 720],
    blurb: lvl => `reel speed ×${(1 + lvl * 0.3).toFixed(2)} · gentler tension` },
  { id: 'bait', name: 'Bait', icon: '🪱',
    tiers: ['Bread Crust', 'River Worms', 'Glow Shrimp', 'Moonmoth Lure'],
    prices: [0, 80, 260, 640],
    blurb: lvl => `bites ${Math.round(lvl * 18)}% sooner · rarer fish` },
  { id: 'line', name: 'Line', icon: '🧵',
    tiers: ['Twine Line', 'Braided Line', 'Steel-core Line', 'Silk of the Deep'],
    prices: [0, 90, 280, 700],
    blurb: lvl => `line strength ×${(1 + lvl * 0.45).toFixed(2)} before it snaps` },
];

export const MAX_LEVEL = 3;

export function gearById(id) { return GEAR.find(g => g.id === id); }

/** Price of the next tier, or null when maxed. */
export function nextPrice(gear, level) {
  return level >= MAX_LEVEL ? null : gear.prices[level + 1];
}

/** Derived stats the simulation reads, from the four gear levels. */
export function statsFrom(gear) {
  return {
    castReach: 1 + gear.rod * 0.22,
    hookWindow: 0.85 + gear.rod * 0.18,          // seconds to react to a bite
    reelSpeed: 1 + gear.reel * 0.3,
    tensionGain: 1 - gear.reel * 0.12,
    biteSpeed: 1 + gear.bait * 0.18,
    baitLevel: gear.bait,
    lineStrength: 1 + gear.line * 0.45,
  };
}
