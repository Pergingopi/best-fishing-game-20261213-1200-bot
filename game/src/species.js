// species.js — the Lantern Tide bestiary: fourteen original fish, each with its
// own silhouette, palette, habitat (spot + hours), rarity and price per kilo.
// Rendering lives in fish.js; this file is pure data plus the catch roller.

export const RARITY = {
  common:    { label: 'Common',    color: '#b8c7c9', weight: 100 },
  uncommon:  { label: 'Uncommon',  color: '#7fd08a', weight: 46 },
  rare:      { label: 'Rare',      color: '#5fb6e8', weight: 18 },
  epic:      { label: 'Epic',      color: '#c792ea', weight: 6 },
  legendary: { label: 'Legendary', color: '#ffb84d', weight: 1.6 },
};

// shape: body proportions used by the procedural painter.
// pattern: stripes | spots | bands | plain | glow
export const SPECIES = [
  { id:'dawnminnow', name:'Dawn Minnow',   rarity:'common',    spots:[0],    hours:[5,11],  kg:[0.08,0.4],  price:14,  fight:0.5, pattern:'plain',
    body:'#e8c98a', belly:'#f7ead0', fin:'#d9a45c', shape:{len:1.0, tall:0.34, tail:0.5} },
  { id:'pierperch',  name:'Pier Perch',    rarity:'common',    spots:[0,1],  hours:[5,20],  kg:[0.3,1.4],   price:22,  fight:0.8, pattern:'bands',
    body:'#8fae6b', belly:'#e6e3c2', fin:'#6d8a4e', shape:{len:1.05, tall:0.44, tail:0.55} },
  { id:'copperdace', name:'Copper Dace',   rarity:'common',    spots:[0,2],  hours:[6,19],  kg:[0.2,0.9],   price:26,  fight:0.9, pattern:'stripes',
    body:'#c97e4e', belly:'#f2d7b8', fin:'#a55f36', shape:{len:1.15, tall:0.36, tail:0.6} },
  { id:'mangrovecat',name:'Mangrove Cat',  rarity:'uncommon',  spots:[1],    hours:[8,22],  kg:[0.8,3.6],   price:34,  fight:1.2, pattern:'spots', whiskers:true,
    body:'#6b7a72', belly:'#cfd4c4', fin:'#4d5a52', shape:{len:1.2, tall:0.38, tail:0.5} },
  { id:'reedpike',   name:'Reed Pike',     rarity:'uncommon',  spots:[1],    hours:[5,10],  kg:[0.7,3.0],   price:40,  fight:1.4, pattern:'spots',
    body:'#5d8a5a', belly:'#dfe8c8', fin:'#40663e', shape:{len:1.55, tall:0.28, tail:0.55} },
  { id:'lanternfish',name:'Lanternfish',   rarity:'uncommon',  spots:[0,1,2],hours:[17,22], kg:[0.15,0.6],  price:58,  fight:0.7, pattern:'glow',
    body:'#3d5a80', belly:'#9fc2e0', fin:'#2c4260', shape:{len:1.0, tall:0.4, tail:0.5} },
  { id:'cliffbass',  name:'Cliff Bass',    rarity:'uncommon',  spots:[2],    hours:[10,21], kg:[0.9,4.2],   price:46,  fight:1.5, pattern:'stripes',
    body:'#7a8ba0', belly:'#e8edf2', fin:'#57687c', shape:{len:1.1, tall:0.48, tail:0.6} },
  { id:'emberkoi',   name:'Ember Koi',     rarity:'rare',      spots:[1],    hours:[6,9],   kg:[0.6,2.4],   price:120, fight:1.1, pattern:'spots',
    body:'#f2f0e6', belly:'#ffffff', fin:'#e2703a', shape:{len:1.15, tall:0.42, tail:0.75} },
  { id:'tidemackerel',name:'Tide Mackerel',rarity:'rare',      spots:[2,0],  hours:[7,18],  kg:[0.5,2.2],   price:88,  fight:1.8, pattern:'stripes',
    body:'#3f7f9e', belly:'#dceef4', fin:'#2a5a72', shape:{len:1.4, tall:0.32, tail:0.7} },
  { id:'moonray',    name:'Moon Ray',      rarity:'rare',      spots:[2],    hours:[18,22], kg:[2.0,7.0],   price:95,  fight:1.6, pattern:'spots', ray:true,
    body:'#8d9bb5', belly:'#eef2f8', fin:'#6b7a94', shape:{len:1.3, tall:0.18, tail:1.1} },
  { id:'gildedsturgeon',name:'Gilded Sturgeon',rarity:'epic', spots:[2],    hours:[5,8],   kg:[4.0,12.0],  price:210, fight:2.2, pattern:'bands',
    body:'#b39b5e', belly:'#efe3c2', fin:'#8a7440', shape:{len:1.6, tall:0.3, tail:0.65} },
  { id:'violeteel',  name:'Violet Eel',    rarity:'epic',      spots:[1],    hours:[19,22], kg:[1.2,4.5],   price:185, fight:2.0, pattern:'glow', eel:true,
    body:'#6a4a9e', belly:'#c9b3e8', fin:'#4c3276', shape:{len:1.9, tall:0.2, tail:0.4} },
  { id:'stormmarlin',name:'Storm Marlin',  rarity:'epic',      spots:[2],    hours:[12,19], kg:[6.0,18.0],  price:240, fight:2.6, pattern:'stripes', bill:true,
    body:'#35507a', belly:'#d7e6f2', fin:'#22365a', shape:{len:1.7, tall:0.34, tail:0.8} },
  { id:'oldlantern', name:'The Old Lantern',rarity:'legendary',spots:[0,1,2],hours:[20,22], kg:[9.0,22.0],  price:520, fight:3.2, pattern:'glow',
    body:'#2e4a5e', belly:'#f4d58a', fin:'#1d3342', shape:{len:1.5, tall:0.46, tail:0.7} },
];

export function speciesById(id) { return SPECIES.find(s => s.id === id); }

/** Weighted roll honouring spot, hour of day, bait quality and cast distance. */
export function rollCatch(rng, spot, hour, baitLevel, castQuality) {
  const pool = [];
  for (const s of SPECIES) {
    if (!s.spots.includes(spot)) continue;
    const inHours = hour >= s.hours[0] && hour <= s.hours[1];
    let w = RARITY[s.rarity].weight;
    if (!inHours) w *= 0.06;                       // off-hours: a slim chance only
    if (s.rarity === 'rare') w *= 1 + baitLevel * 0.35 + castQuality * 0.6;
    if (s.rarity === 'epic') w *= 1 + baitLevel * 0.55 + castQuality * 1.1;
    if (s.rarity === 'legendary') w *= 0.35 + baitLevel * 0.5 + castQuality * 1.4;
    pool.push([s, w]);
  }
  let total = pool.reduce((a, [, w]) => a + w, 0);
  let r = rng() * total;
  let picked = pool[0][0];
  for (const [s, w] of pool) { r -= w; if (r <= 0) { picked = s; break; } }
  // Weight skews small; a perfect cast nudges it up.
  const t = Math.pow(rng(), 1.6 - castQuality * 0.5);
  const kg = picked.kg[0] + t * (picked.kg[1] - picked.kg[0]);
  const value = Math.max(2, Math.round(kg * picked.price * (0.9 + rng() * 0.25)));
  return { species: picked, kg: Math.round(kg * 100) / 100, value };
}
