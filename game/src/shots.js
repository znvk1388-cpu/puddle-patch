// The screenshot scenes behind ?shot=start|play|harvest|end. Each scene is a real season
// played forward through the garden's own rules by a careful gardener: every morning it
// shoos snails, picks what is ripe, waters what is dry and sows what can still ripen
// before the season ends. The same seed always gives the same scenes.

import { CROPS, CROP_KEYS, SEASON, STEP } from './config.js';
import { SCREEN_OVER, TOOL_BASKET, TOOL_CAN, bedRect, buySeed, createWorld, endDay, growDemoGarden, harvestBed, plantBed, shooSnail, stageOf, startSeason, stepWorld, waterBed } from './garden.js';

const STAGE_RIPE_NOW = 4;

/** One morning of care. With `leaveRipe`, ripe beds are left standing for the camera. */
function morningCare(world, leaveRipe = 0) {
  let left = leaveRipe;
  world.beds.forEach((bed, i) => {
    if (bed.snail) shooSnail(world, i);
  });
  world.beds.forEach((bed, i) => {
    if (bed.crop && stageOf(bed) === STAGE_RIPE_NOW) {
      if (left > 0) { left--; return; }
      harvestBed(world, i);
    }
  });
  world.beds.forEach((bed, i) => {
    if (bed.crop && bed.moisture < 72) waterBed(world, i);
  });
  // Sow every empty bed with the richest crop that can still ripen this season.
  const priority = [...CROP_KEYS].sort((a, b) => CROPS[b].sellPrice - CROPS[a].sellPrice);
  world.beds.forEach((bed, i) => {
    if (bed.crop) return;
    for (const key of priority) {
      if (world.beds.filter((b) => b.crop === key).length >= 4) continue;
      if (world.day + CROPS[key].daysToRipe > SEASON.days) continue;
      if (world.seeds[key] <= 0) {
        if (world.coins < CROPS[key].seedPrice + 8) continue;
        buySeed(world, key);
      }
      if (world.seeds[key] > 0) {
        plantBed(world, i, key);
        waterBed(world, i);
        break;
      }
    }
  });
  world.events.length = 0;
}

/** Let the world breathe for `seconds` of fixed steps (particles settle, summaries fade). */
function breathe(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepWorld(world);
  world.events.length = 0;
}

/** Play from the current morning to the morning of `targetDay`, caring each day. */
function playToDay(world, targetDay) {
  while (world.day < targetDay && world.screen !== SCREEN_OVER) {
    endDay(world);
    world.events.length = 0;
    breathe(world, 2.6);
    if (world.screen !== SCREEN_OVER) morningCare(world);
  }
}

function placeHand(world, tool, bedIndex, dx = 0.5, dy = 0.35) {
  const rect = bedRect(bedIndex);
  world.tool = tool;
  world.hand.x = rect.x + rect.width * dx;
  world.hand.y = rect.y + rect.height * dy;
}

/** Build the world for one named scene, already played to the frame worth photographing. */
export function createShotWorld(name, seed) {
  const world = createWorld(seed);
  if (name === 'start') {
    growDemoGarden(world);
    world.tool = TOOL_CAN;
    world.hand.x = 1050;
    world.hand.y = 430;
    breathe(world, 1.6);
    return world;
  }
  startSeason(world);
  morningCare(world);
  if (name === 'play') {
    playToDay(world, 4);
    // One bed left thirsty for the camera, the can in hand above it.
    const thirsty = world.beds.findIndex((bed) => bed.crop && stageOf(bed) < STAGE_RIPE_NOW);
    if (thirsty >= 0) {
      world.beds[thirsty].moisture = 14;
      placeHand(world, TOOL_CAN, thirsty);
    }
    world.dayTime = 9;
    breathe(world, 0.3);
    return world;
  }
  if (name === 'harvest') {
    playToDay(world, 6);
    // The morning of day 7: leave the ripe beds standing, pick exactly one, basket in hand.
    endDay(world);
    world.events.length = 0;
    breathe(world, 2.6);
    morningCare(world, 2);
    const ripe = world.beds.map((bed, i) => (bed.crop && stageOf(bed) === STAGE_RIPE_NOW ? i : -1)).filter((i) => i >= 0);
    if (ripe.length > 0) {
      harvestBed(world, ripe[0]);
      world.events.length = 0;
      placeHand(world, TOOL_BASKET, ripe[Math.min(1, ripe.length - 1)], 0.8, 0.26);
    }
    world.dayTime = 5;
    breathe(world, 0.25);
    world.dayTime = 5;
    return world;
  }
  // end: the whole season, played out to its summary.
  playToDay(world, SEASON.days);
  morningCare(world);
  endDay(world);
  world.events.length = 0;
  breathe(world, 0.8);
  return world;
}
