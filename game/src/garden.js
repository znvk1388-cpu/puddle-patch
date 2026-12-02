// The garden simulation: twelve beds, their soil moisture, crops growing through five
// stages, snails, weather, and the ten-day season. Water and soil carry between days:
// moisture drains overnight, growth only counts on a watered day, and rain waters every
// bed at once. Rendering lives in render.js; this file never touches the canvas.

import { BEDS, CROPS, CROP_KEYS, DAY_SECONDS, SEASON, START_COINS, STAGE_RIPE, STEP, WATER } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const TOOL_CAN = 'can';
export const TOOL_BASKET = 'basket';

const BED_COUNT = BEDS.cols * BEDS.rows;

function emptyBed() {
  return { crop: null, progress: 0, moisture: 40, snail: false };
}

/** The growth stage a bed's crop shows, 0 (seed) to 4 (ripe), from its watered days of growth. */
export function stageOf(bed) {
  if (!bed.crop) return -1;
  const days = CROPS[bed.crop].daysToRipe;
  if (bed.progress <= 0) return 0;
  return Math.min(STAGE_RIPE, 1 + Math.floor((bed.progress / days) * 3.999));
}

export function createWorld(seed) {
  const beds = [];
  for (let i = 0; i < BED_COUNT; i++) beds.push(emptyBed());
  const world = {
    screen: SCREEN_TITLE,
    time: 0,
    day: 1,
    dayTime: 0,
    weather: 'sun',
    coins: START_COINS,
    earned: 0,
    harvested: 0,
    seeds: { radish: 0, tomato: 0, pumpkin: 0, melon: 0 },
    beds,
    tool: TOOL_CAN,
    hand: { x: 860, y: 300 },
    toast: '',
    toastTime: 0,
    summary: null,
    summaryTime: 0,
    particles: [],
    floaters: [],
    random: createRandom(seed),
    events: [],
  };
  for (let i = 0; i < 160; i++) {
    world.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff', gravity: 0 });
  }
  for (let i = 0; i < 20; i++) world.floaters.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff' });
  return world;
}

/** A fresh season: empty beds, starter seeds, the calendar back at day 1. */
export function startSeason(world) {
  world.screen = SCREEN_PLAY;
  world.day = 1;
  world.dayTime = 0;
  world.weather = 'sun';
  world.coins = START_COINS;
  world.earned = 0;
  world.harvested = 0;
  for (const key of CROP_KEYS) world.seeds[key] = CROPS[key].startSeeds;
  for (const bed of world.beds) Object.assign(bed, emptyBed());
  world.tool = TOOL_CAN;
  world.summary = null;
  world.events.length = 0;
}

/** A pre-grown garden for the title screen's backdrop: beds at several stages of growth. */
export function growDemoGarden(world) {
  const plan = [
    ['tomato', 3, 70], ['radish', 2, 55], ['pumpkin', 2, 80], ['melon', 4, 65],
    ['radish', 1, 45], ['tomato', 2, 75], ['melon', 2, 50], ['pumpkin', 3, 60],
    [null, 0, 40], ['radish', 0, 35], ['tomato', 1, 70], ['pumpkin', 1, 55],
  ];
  plan.forEach(([crop, progress, moisture], i) => {
    const bed = world.beds[i];
    bed.crop = crop;
    bed.progress = progress;
    bed.moisture = moisture;
    bed.snail = i === 6;
  });
}

export function burst(world, x, y, color, count, speed, size, life, gravity = 0) {
  const random = world.random;
  let made = 0;
  for (const p of world.particles) {
    if (made >= count) break;
    if (p.active) continue;
    const angle = random() * Math.PI * 2;
    const v = speed * (0.3 + random() * 0.7);
    p.active = true;
    p.x = x; p.y = y;
    p.vx = Math.cos(angle) * v;
    p.vy = Math.sin(angle) * v - speed * 0.25;
    p.maxLife = p.life = life * (0.5 + random() * 0.5);
    p.size = size * (0.5 + random() * 0.8);
    p.color = color;
    p.gravity = gravity;
    made++;
  }
}

export function floater(world, x, y, text, color) {
  for (const f of world.floaters) {
    if (f.active) continue;
    f.active = true;
    f.x = x; f.y = y; f.life = 1.1; f.text = text; f.color = color;
    return;
  }
}

function toast(world, text) {
  world.toast = text;
  world.toastTime = 2.2;
}

/** The rectangle of bed `index` in logical coordinates. */
export function bedRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.left + col * (BEDS.width + BEDS.gapX),
    y: BEDS.top + row * (BEDS.height + BEDS.gapY),
    width: BEDS.width,
    height: BEDS.height,
  };
}

export function plantBed(world, index, key) {
  const bed = world.beds[index];
  const rect = bedRect(index);
  if (bed.crop) { toast(world, 'That bed is already planted'); return; }
  if (world.seeds[key] <= 0) { toast(world, `No ${CROPS[key].name} seeds — buy more on the packet`); return; }
  world.seeds[key] -= 1;
  bed.crop = key;
  bed.progress = 0;
  burst(world, rect.x + rect.width / 2, rect.y + rect.height / 2, '#8a5a33', 8, 90, 4, 0.5, 200);
  world.events.push('plant');
}

export function waterBed(world, index) {
  const bed = world.beds[index];
  const rect = bedRect(index);
  bed.moisture = Math.min(100, bed.moisture + WATER.perWater);
  burst(world, rect.x + rect.width / 2, rect.y + 26, '#3fa7ff', 12, 130, 3.5, 0.5, 320);
  world.events.push('water');
}

export function harvestBed(world, index) {
  const bed = world.beds[index];
  const rect = bedRect(index);
  if (!bed.crop) return;
  if (stageOf(bed) !== STAGE_RIPE) { toast(world, 'Not ripe yet — it needs more watered days'); return; }
  const crop = CROPS[bed.crop];
  world.coins += crop.sellPrice;
  world.earned += crop.sellPrice;
  world.harvested += 1;
  floater(world, rect.x + rect.width / 2, rect.y + 10, `+${crop.sellPrice} coins`, '#b8860b');
  burst(world, rect.x + rect.width / 2, rect.y + rect.height / 2, crop.fruit, 14, 150, 4.5, 0.7, 240);
  bed.crop = null;
  bed.progress = 0;
  bed.snail = false;
  world.events.push('harvest');
}

export function shooSnail(world, index) {
  const bed = world.beds[index];
  const rect = bedRect(index);
  bed.snail = false;
  burst(world, rect.x + rect.width - 30, rect.y + 24, '#a3b18a', 8, 120, 4, 0.5, 200);
  floater(world, rect.x + rect.width - 30, rect.y, 'shoo!', '#588157');
  world.events.push('shoo');
}

/** One click on a bed: snails first, then ripe crops, then whatever tool is in hand. */
export function clickBed(world, index) {
  const bed = world.beds[index];
  if (bed.snail) { shooSnail(world, index); return; }
  if (bed.crop && stageOf(bed) === STAGE_RIPE) { harvestBed(world, index); return; }
  if (world.tool === TOOL_CAN) waterBed(world, index);
  else if (world.tool === TOOL_BASKET) { if (bed.crop) toast(world, 'Not ripe yet — it needs more watered days'); else toast(world, 'Pick a seed packet to plant this bed'); }
  else plantBed(world, index, world.tool);
}

export function buySeed(world, key) {
  const crop = CROPS[key];
  if (world.coins < crop.seedPrice) { toast(world, `A ${crop.name} seed costs ${crop.seedPrice} coins`); return; }
  world.coins -= crop.seedPrice;
  world.seeds[key] += 1;
  world.events.push('buy');
}

/**
 * The day ends cleanly: watered crops grow a day, a snail left alone munches its crop
 * back a day, soil everywhere drains, and tomorrow's weather is rolled. After the last
 * day the season closes and its summary becomes the final screen.
 */
export function endDay(world) {
  let grew = 0;
  let munched = 0;
  for (const bed of world.beds) {
    if (bed.crop) {
      if (bed.snail) {
        bed.progress = Math.max(0, bed.progress - 1);
        bed.snail = false;
        munched++;
      } else if (bed.moisture >= WATER.growThreshold) {
        const days = CROPS[bed.crop].daysToRipe;
        if (bed.progress < days) { bed.progress += 1; grew++; }
      }
    }
    bed.moisture = Math.max(0, bed.moisture - WATER.dailyDrain);
  }
  const finishedDay = world.day;
  if (world.day >= SEASON.days) {
    world.screen = SCREEN_OVER;
    world.events.push('seasonEnd');
    return;
  }
  world.day += 1;
  world.dayTime = 0;
  // Tomorrow's weather: one day in three brings rain that waters every bed.
  world.weather = world.random() < 0.32 ? 'rain' : 'sun';
  if (world.weather === 'rain') {
    for (const bed of world.beds) bed.moisture = Math.min(100, bed.moisture + WATER.rain);
  }
  // A snail wanders onto a random cropped bed most nights.
  const cropped = world.beds.map((bed, i) => (bed.crop ? i : -1)).filter((i) => i >= 0);
  if (cropped.length > 0 && world.random() < 0.6) {
    world.beds[cropped[Math.floor(world.random() * cropped.length)]].snail = true;
  }
  world.summary = `Day ${finishedDay} done — ${grew} crop${grew === 1 ? '' : 's'} grew${munched ? `, ${munched} munched by a snail` : ''}${world.weather === 'rain' ? ' · rain today, every bed watered' : ''}`;
  world.summaryTime = 2.4;
  world.events.push('dayEnd');
}

/** Advance the world by one fixed step. */
export function stepWorld(world) {
  world.time += STEP;
  if (world.toastTime > 0) world.toastTime -= STEP;
  if (world.summaryTime > 0) {
    world.summaryTime -= STEP;
    if (world.summaryTime <= 0) world.summary = null;
  } else if (world.screen === SCREEN_PLAY) {
    world.dayTime += STEP;
    if (world.dayTime >= DAY_SECONDS) endDay(world);
  }
  for (const p of world.particles) {
    if (!p.active) continue;
    p.life -= STEP;
    if (p.life <= 0) { p.active = false; continue; }
    p.vy += p.gravity * STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
  }
  for (const f of world.floaters) {
    if (!f.active) continue;
    f.life -= STEP;
    f.y -= 36 * STEP;
    if (f.life <= 0) f.active = false;
  }
}
