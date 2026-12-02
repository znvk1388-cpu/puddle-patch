// Boot and the frame loop. The canvas is scaled to the window with letterboxing; the
// garden advances in fixed steps from garden.js and render.js paints each frame.
// Clicks select tools, buy seeds and tend beds; keys 1-6 select tools too. With
// ?shot=<scene>&seed=<n> in the address, it instead builds that screenshot scene and
// paints its single deterministic frame.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, TOOL_BASKET, TOOL_CAN, bedRect, buySeed, clickBed, createWorld, growDemoGarden, startSeason, stepWorld } from './garden.js';
import { createInput } from './input.js';
import { buyRect, render, toolbarCards } from './render.js';
import { createShotWorld } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let view = { scale: 1, offsetX: 0, offsetY: 0 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  view = {
    scale,
    offsetX: (canvas.width - FIELD.width * scale) / 2,
    offsetY: (canvas.height - FIELD.height * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function toLogical(clientX, clientY) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (clientX * dpr - view.offsetX) / view.scale,
    y: (clientY * dpr - view.offsetY) / view.scale,
  };
}

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode: play on */ }
}

let best = loadBest();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

function paint(world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2c4a1e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX, view.offsetY);
  render(ctx, world, best);
}

if (shotName) {
  const seed = Number(params.get('seed')) || 1;
  const world = createShotWorld(shotName, seed);
  paint(world);
  document.title = `Puddle Patch — ${shotName}`;
} else {
  const input = createInput(canvas, toLogical);
  const world = createWorld((Date.now() % 2147483647) | 0);
  growDemoGarden(world);
  const toolKeys = [TOOL_CAN, 'radish', 'tomato', 'pumpkin', 'melon', TOOL_BASKET];
  let announced = '';

  const announce = (text) => {
    if (text !== announced) { announced = text; status.textContent = text; }
  };

  function handleClick(point) {
    if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) {
      audio.unlock();
      startSeason(world);
      return;
    }
    if (world.summary) {
      world.summary = null;
      world.summaryTime = 0;
      return;
    }
    for (const card of toolbarCards()) {
      if (card.tool !== TOOL_CAN && card.tool !== TOOL_BASKET) {
        const buy = buyRect(card);
        if (point.x >= buy.x && point.x <= buy.x + buy.width && point.y >= buy.y && point.y <= buy.y + buy.height) {
          buySeed(world, card.tool);
          return;
        }
      }
      if (point.x >= card.x && point.x <= card.x + card.width && point.y >= card.y && point.y <= card.y + card.height) {
        world.tool = card.tool;
        return;
      }
    }
    for (let i = 0; i < world.beds.length; i++) {
      const rect = bedRect(i);
      if (point.x >= rect.x - 5 && point.x <= rect.x + rect.width + 5 && point.y >= rect.y - 5 && point.y <= rect.y + rect.height + 5) {
        clickBed(world, i);
        return;
      }
    }
  }

  function playEvents() {
    for (const event of world.events) {
      if (event === 'plant') audio.plant();
      else if (event === 'water') audio.water();
      else if (event === 'harvest') audio.harvest();
      else if (event === 'shoo') audio.shoo();
      else if (event === 'buy') audio.buy();
      else if (event === 'dayEnd') audio.dayEnd();
      else if (event === 'seasonEnd') {
        audio.seasonEnd();
        if (world.earned > best) { best = world.earned; saveBest(best); }
      }
    }
    world.events.length = 0;
  }

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      world.hand.x = input.pointerX;
      world.hand.y = input.pointerY;
      if (input.toolPressed) world.tool = toolKeys[input.toolPressed - 1];
      if (input.confirmPressed && world.screen !== SCREEN_PLAY) {
        audio.unlock();
        startSeason(world);
      }
      for (const click of input.clicks) handleClick(click);
      input.endFrame();
      stepWorld(world);
      playEvents();
    }
    paint(world);
    announce(
      world.screen === SCREEN_TITLE ? 'Puddle Patch title screen. Click or press Enter to start planting.'
      : world.screen === SCREEN_OVER ? `Season over. You earned ${world.earned} coins. Click or press Enter to plant again.`
      : `Day ${world.day} of spring. ${world.coins} coins. ${world.harvested} crops picked.`,
    );
  }
  requestAnimationFrame(frame);
}
