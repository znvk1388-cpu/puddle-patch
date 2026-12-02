// All drawing: the sky and sun, the twelve beds with crops at every growth stage, the
// top calendar bar, the seed and harvest inventory along the bottom, the tool in the
// gardener's hand, and the title and season-end screens. The garden module owns the
// rules; this file only reads state and paints it in a fixed 1280x720 logical space.

import { BEDS, CROPS, CROP_KEYS, DAY_SECONDS, FIELD, FONT, PALETTE, SEASON } from './config.js';
import { SCREEN_OVER, SCREEN_TITLE, TOOL_BASKET, TOOL_CAN, bedRect, stageOf } from './garden.js';

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// ---- toolbar geometry, shared with the click handling in main.js ----

export function toolbarCards() {
  const cards = [];
  const defs = [
    { tool: TOOL_CAN, width: 148 },
    ...CROP_KEYS.map((key) => ({ tool: key, width: 172 })),
    { tool: TOOL_BASKET, width: 148 },
  ];
  const gap = 14;
  const total = defs.reduce((sum, d) => sum + d.width, 0) + gap * (defs.length - 1);
  let x = (FIELD.width - total) / 2;
  for (const def of defs) {
    cards.push({ tool: def.tool, x, y: 602, width: def.width, height: 102 });
    x += def.width + gap;
  }
  return cards;
}

/** The small buy button on a seed packet card. */
export function buyRect(card) {
  return { x: card.x + card.width - 40, y: card.y + 62, width: 32, height: 32 };
}

// ---- sky, grass, weather ----

function drawBackdrop(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, 190);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, 190);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 190, FIELD.width, FIELD.height - 190);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 3.1) * FIELD.width;
    const y = 210 + hash(i * 7.7) * 380;
    ctx.fillRect(x, y, 3, 9);
    ctx.fillRect(x + 5, y + 3, 3, 7);
  }
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const x = ((hash(i * 13.7) * 1400 + world.time * (6 + i * 2)) % 1500) - 110;
    const y = 18 + hash(i * 5.3) * 44;
    ctx.beginPath();
    ctx.ellipse(x, y, 44, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30, y + 3, 32, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 32, y + 4, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The sun crosses the top of the sky as the day runs.
  if (world.screen !== SCREEN_TITLE) {
    const t = Math.min(1, world.dayTime / DAY_SECONDS);
    const x = 400 + t * 480;
    const y = 58 - Math.sin(t * Math.PI) * 26;
    ctx.beginPath();
    ctx.arc(x, y, 21, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.shadowColor = PALETTE.sunCore;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // A wooden fence along the top of the beds.
  ctx.fillStyle = PALETTE.fence;
  ctx.fillRect(120, 96, FIELD.width - 240, 10);
  for (let x = 132; x < FIELD.width - 130; x += 46) ctx.fillRect(x, 84, 9, 34);
  // Rain streaks on a wet day.
  if (world.weather === 'rain' && world.screen !== SCREEN_TITLE) {
    ctx.strokeStyle = 'rgba(90, 150, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const x = (hash(i * 3.9) * FIELD.width + world.time * 60) % FIELD.width;
      const y = (hash(i * 9.1) * FIELD.height + world.time * 620) % FIELD.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
}

// ---- crops ----

function drawLeaves(ctx, cx, cy, color, scale, seed) {
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + hash(seed + i) * 0.5;
    const dist = 13 * scale;
    const x = cx + Math.cos(angle) * dist;
    const y = cy - 6 * scale + Math.sin(angle) * dist * 0.55;
    ctx.beginPath();
    ctx.ellipse(x, y, 13 * scale, 8 * scale, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy - 10 * scale, 12 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFruit(ctx, key, cx, cy, stage, time, seed) {
  const crop = CROPS[key];
  if (stage === 3) {
    // Budding: small pale fruit dots among the leaves.
    ctx.fillStyle = crop.fruit;
    ctx.globalAlpha = 0.65;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 16 + i * 16, cy - 16 - (i % 2) * 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (stage !== 4) return;
  ctx.fillStyle = crop.fruit;
  if (key === 'radish') {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.plant;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx - 6, cy - 24);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 6, cy - 25);
    ctx.stroke();
  } else if (key === 'tomato') {
    for (const [dx, dy, r] of [[-17, -12, 10], [4, -20, 11], [16, -6, 9]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + dx - 3, cy + dy - 3, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
      ctx.fillStyle = crop.fruit;
    }
  } else if (key === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 27, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 80, 10, 0.55)';
    ctx.lineWidth = 2.5;
    for (const dx of [-16, -6, 6, 16]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * 0.55, cy + 4, Math.abs(dx) * 0.5 + 3, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#5d8a12';
    ctx.fillRect(cx - 3, cy - 20, 6, 8);
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 25, 17, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4, cy - 10);
      ctx.lineTo(cx + dx + 2, cy + 14);
      ctx.stroke();
    }
  }
  // Ripe sparkle.
  const tw = Math.floor(time * 2 + seed) % 3;
  ctx.strokeStyle = 'rgba(255, 240, 170, 0.95)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const sx = cx - 26 + ((tw + i * 17) % 52);
    const sy = cy - 30 + ((tw * 7 + i * 13) % 16);
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy);
    ctx.moveTo(sx, sy - 5); ctx.lineTo(sx, sy + 5);
    ctx.stroke();
  }
}

function drawCrop(ctx, bed, rect, time, index) {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2 + 8;
  const stage = stageOf(bed);
  if (stage === 0) {
    ctx.fillStyle = '#4a3220';
    for (const dx of [-18, 0, 18]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 8, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (stage === 1) {
    const crop = CROPS[bed.crop];
    ctx.strokeStyle = crop.plant;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx, cy - 6);
    ctx.stroke();
    ctx.fillStyle = crop.plant;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * 8, cy - 9, 9, 4.5, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const crop = CROPS[bed.crop];
  drawLeaves(ctx, cx, cy, crop.plant, stage === 2 ? 0.85 : 1.05, index * 7.3);
  drawFruit(ctx, bed.crop, cx, cy, stage, time, index * 3.1);
}

function drawSnail(ctx, rect, time) {
  const x = rect.x + rect.width - 34 + Math.sin(time * 1.4) * 3;
  const y = rect.y + 26;
  ctx.fillStyle = '#d9c98a';
  ctx.beginPath();
  ctx.ellipse(x, y, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 13, y - 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a4713d';
  ctx.beginPath();
  ctx.arc(x + 4, y - 7, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c5227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 4, y - 7, 5.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBed(ctx, world, bed, index) {
  const rect = bedRect(index);
  // Wooden frame and soil, darker the wetter it is.
  ctx.fillStyle = PALETTE.frame;
  ctx.beginPath();
  ctx.roundRect(rect.x - 5, rect.y - 5, rect.width + 10, rect.height + 10, 12);
  ctx.fill();
  ctx.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, bed.moisture / 100);
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
  ctx.fill();
  // Soil rows.
  ctx.strokeStyle = 'rgba(60, 38, 20, 0.25)';
  ctx.lineWidth = 2;
  for (const fy of [0.3, 0.55, 0.8]) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 10, rect.y + rect.height * fy);
    ctx.lineTo(rect.x + rect.width - 10, rect.y + rect.height * fy);
    ctx.stroke();
  }
  if (bed.crop) drawCrop(ctx, bed, rect, world.time, index);
  if (bed.snail) drawSnail(ctx, rect, world.time);
  // Moisture: a thin blue bar along the bed's foot, and a droplet plea when it is dry.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(rect.x + 8, rect.y + rect.height - 9, rect.width - 16, 4);
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(rect.x + 8, rect.y + rect.height - 9, (rect.width - 16) * (bed.moisture / 100), 4);
  if (bed.crop && bed.moisture < 25) {
    const bob = Math.sin(world.time * 4 + index) * 2.5;
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.moveTo(rect.x + 18, rect.y + 8 + bob);
    ctx.quadraticCurveTo(rect.x + 27, rect.y + 22 + bob, rect.x + 18, 0 + rect.y + 26 + bob);
    ctx.quadraticCurveTo(rect.x + 9, rect.y + 22 + bob, rect.x + 18, rect.y + 8 + bob);
    ctx.fill();
  }
}

// ---- top bar: calendar, weather, purse ----

function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(16, 12, 470, 66, 14);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.textBaseline = 'top';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(`${SEASON.name} · DAY ${world.day} OF ${SEASON.days}`, 34, 22);
  // Day pips: the season's calendar.
  for (let d = 0; d < SEASON.days; d++) {
    const x = 36 + d * 26;
    ctx.beginPath();
    ctx.arc(x, 62, 8, 0, Math.PI * 2);
    ctx.fillStyle = d + 1 < world.day ? '#7bc96f' : d + 1 === world.day ? PALETTE.coin : 'rgba(51,64,31,0.18)';
    ctx.fill();
    if (d + 1 === world.day) {
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(world.weather === 'rain' ? 'rain today — every bed watered' : 'sunny today', 310, 52);

  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(906, 12, 358, 66, 14);
  ctx.fill();
  // Coin purse.
  ctx.beginPath();
  ctx.arc(938, 45, 14, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.coin;
  ctx.fill();
  ctx.fillStyle = '#8a6100';
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('c', 938, 37);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(String(world.coins), 960, 24);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`earned ${world.earned} of ${SEASON.goal} goal · basket ${world.harvested}`, 960, 52);
}

// ---- toolbar: the seed and harvest inventory ----

function drawCanIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3fa7ff';
  ctx.beginPath();
  ctx.roundRect(-16, -8, 32, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#2b7fc4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-30, -12);
  ctx.stroke();
  ctx.fillStyle = '#2b7fc4';
  ctx.beginPath();
  ctx.arc(-32, -14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b7fc4';
  ctx.beginPath();
  ctx.arc(4, -12, 10, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBasketIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#c98d5e';
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.lineTo(20, -2);
  ctx.lineTo(15, 18);
  ctx.lineTo(-15, 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -4, 14, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CROPS.tomato.fruit;
  ctx.beginPath();
  ctx.arc(-7, -6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CROPS.pumpkin.fruit;
  ctx.beginPath();
  ctx.arc(8, -5, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPacketIcon(ctx, x, y, key, scale) {
  const crop = CROPS[key];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = crop.fruit;
  ctx.beginPath();
  ctx.roundRect(-13, -17, 26, 34, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.roundRect(-9, -8, 18, 16, 3);
  ctx.fill();
  ctx.fillStyle = crop.plant;
  ctx.beginPath();
  ctx.ellipse(0, 1, 6, 4, 0.4, 0, Math.PI * 2);
  ctx.ellipse(0, 1, 6, 4, -0.4 + Math.PI / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawToolbar(ctx, world) {
  for (const card of toolbarCards()) {
    const selected = world.tool === card.tool;
    ctx.fillStyle = selected ? PALETTE.cardSelected : PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.width, card.height, 12);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.coin;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    if (card.tool === TOOL_CAN) {
      drawCanIcon(ctx, card.x + card.width / 2, card.y + 34, 1.15);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText('Watering Can', card.x + card.width / 2, card.y + 66);
      ctx.font = `500 12.5px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('key 1 · click a bed', card.x + card.width / 2, card.y + 84);
    } else if (card.tool === TOOL_BASKET) {
      drawBasketIcon(ctx, card.x + card.width / 2, card.y + 34, 1.15);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText('Basket', card.x + card.width / 2, card.y + 66);
      ctx.font = `500 12.5px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`key 6 · ${world.harvested} picked`, card.x + card.width / 2, card.y + 84);
    } else {
      const crop = CROPS[card.tool];
      drawPacketIcon(ctx, card.x + 34, card.y + 34, card.tool, 1.1);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 16.5px ${FONT}`;
      ctx.fillText(crop.name, card.x + 58, card.y + 12);
      ctx.font = `600 13.5px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`seeds: ${world.seeds[card.tool]} · ripe in ${crop.daysToRipe}d`, card.x + 58, card.y + 34);
      ctx.fillText(`sells for ${crop.sellPrice}c`, card.x + 58, card.y + 53);
      ctx.font = `500 12.5px ${FONT}`;
      ctx.fillText(`key ${CROP_KEYS.indexOf(card.tool) + 2} · sow`, card.x + 14, card.y + 84);
      // The buy button.
      const buy = buyRect(card);
      ctx.fillStyle = world.coins >= crop.seedPrice ? '#7bc96f' : 'rgba(51,64,31,0.2)';
      ctx.beginPath();
      ctx.roundRect(buy.x, buy.y, buy.width, buy.height, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`+${crop.seedPrice}c`, buy.x + buy.width / 2, buy.y + 8);
    }
    ctx.textAlign = 'left';
  }
}

// ---- the tool in hand, toasts, summary, screens ----

function drawHand(ctx, world) {
  if (world.screen !== 'play' && world.screen !== SCREEN_TITLE) return;
  const { x, y } = world.hand;
  ctx.fillStyle = 'rgba(40, 50, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (world.tool === TOOL_CAN) drawCanIcon(ctx, x, y, 1.5);
  else if (world.tool === TOOL_BASKET) drawBasketIcon(ctx, x, y, 1.5);
  else drawPacketIcon(ctx, x, y, world.tool, 1.5);
}

function drawToast(ctx, world) {
  if (world.toastTime <= 0 || !world.toast) return;
  ctx.font = `600 16.5px ${FONT}`;
  const width = ctx.measureText(world.toast).width + 36;
  ctx.fillStyle = 'rgba(51, 64, 31, 0.92)';
  ctx.beginPath();
  ctx.roundRect((FIELD.width - width) / 2, 540, width, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(world.toast, FIELD.width / 2, 550);
  ctx.textAlign = 'left';
}

function drawSummary(ctx, world) {
  if (!world.summary) return;
  ctx.font = `600 17px ${FONT}`;
  const width = ctx.measureText(world.summary).width + 40;
  ctx.fillStyle = 'rgba(255, 251, 238, 0.96)';
  ctx.beginPath();
  ctx.roundRect((FIELD.width - width) / 2, 92, width, 40, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.coin;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(world.summary, FIELD.width / 2, 102);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(38, 54, 22, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(FIELD.width / 2 - 330, 120, 660, 330, 22);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = '#357a38';
  ctx.fillText('PUDDLE PATCH', FIELD.width / 2, 148);
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Ten spring days, twelve beds, one watering can.', FIELD.width / 2, 232);
  ctx.font = `500 16.5px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Sow seeds, keep the soil wet — crops only grow on watered days —', FIELD.width / 2, 276);
  ctx.fillText('and pick them ripe before the snails and the calendar catch up.', FIELD.width / 2, 300);
  ctx.fillText(`Radishes are quick, star melons are rich but slow. Earn ${SEASON.goal} coins to win the season.`, FIELD.width / 2, 324);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.font = `700 21px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('CLICK OR PRESS ENTER TO START PLANTING', FIELD.width / 2, 384);
  }
  if (best > 0) {
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best season so far: ${best} coins earned`, FIELD.width / 2, 418);
  }
  ctx.textAlign = 'left';
}

function drawOver(ctx, world, best) {
  ctx.fillStyle = 'rgba(38, 54, 22, 0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(FIELD.width / 2 - 320, 130, 640, 400, 22);
  ctx.fill();
  const won = world.earned >= SEASON.goal;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 50px ${FONT}`;
  ctx.fillStyle = won ? '#357a38' : PALETTE.accent;
  ctx.fillText(won ? 'SPRING SAVED!' : 'SPRING OVER', FIELD.width / 2, 162);
  ctx.font = `800 58px ${FONT}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${world.earned} coins`, FIELD.width / 2, 232);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`EARNED AGAINST THE ${SEASON.goal}-COIN GOAL`, FIELD.width / 2, 300);
  ctx.font = `500 19px ${FONT}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${world.harvested} crops picked · ${world.coins} coins left in the purse`, FIELD.width / 2, 344);
  ctx.fillText(`Best season: ${Math.max(best, world.earned)} coins earned`, FIELD.width / 2, 376);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.font = `700 21px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('CLICK OR PRESS ENTER TO PLANT AGAIN', FIELD.width / 2, 452);
  }
  ctx.textAlign = 'left';
}

/** Paint one frame. `best` is the stored best season, shown on the title and final screens. */
export function render(ctx, world, best) {
  drawBackdrop(ctx, world);
  world.beds.forEach((bed, i) => drawBed(ctx, world, bed, i));
  for (const p of world.particles) {
    if (!p.active) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    if (!f.active) continue;
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  if (world.screen !== SCREEN_TITLE) {
    drawTopBar(ctx, world);
    drawToolbar(ctx, world);
  }
  drawSummary(ctx, world);
  drawToast(ctx, world);
  drawHand(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, best);
  if (world.screen === SCREEN_OVER) drawOver(ctx, world, best);
}

export { SCREEN_OVER, SCREEN_TITLE };
