// Every tuning number, crop definition and colour for Puddle Patch in one place. The
// playfield is a fixed 1280x720 logical area; the renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** Beds: 4 columns by 3 rows of soil plots. */
export const BEDS = { cols: 4, rows: 3, width: 208, height: 108, gapX: 26, gapY: 20, top: 118, left: 176 };

/** One day of tending lasts this many seconds before the day ends cleanly. */
export const DAY_SECONDS = 26;

/** The season: spring, ten days, with a coin goal to beat. */
export const SEASON = { name: 'SPRING', days: 10, goal: 600 };

export const START_COINS = 60;

/** Soil moisture: watering adds this much, a day drains this much, rain adds to every bed. */
export const WATER = { perWater: 55, dailyDrain: 34, rain: 62, growThreshold: 25 };

/**
 * The crops. daysToRipe counts watered days of growth; seedPrice and sellPrice make the
 * schedules a real choice: radishes are quick and small, star melons are slow and rich,
 * and only an early melon planting ripens before the season ends.
 */
export const CROPS = {
  radish: { name: 'Radish', seedPrice: 4, sellPrice: 12, daysToRipe: 2, plant: '#3e9b4f', fruit: '#ef476f', startSeeds: 3 },
  tomato: { name: 'Tomato', seedPrice: 9, sellPrice: 27, daysToRipe: 3, plant: '#2f8f3e', fruit: '#e63946', startSeeds: 2 },
  pumpkin: { name: 'Pumpkin', seedPrice: 16, sellPrice: 50, daysToRipe: 4, plant: '#357a38', fruit: '#f4842b', startSeeds: 1 },
  melon: { name: 'Star Melon', seedPrice: 30, sellPrice: 92, daysToRipe: 5, plant: '#2a7f6f', fruit: '#2ec4b6', startSeeds: 1 },
};
export const CROP_KEYS = ['radish', 'tomato', 'pumpkin', 'melon'];

/** Growth stages, in order; a crop is ripe at the last one. */
export const STAGES = ['seed', 'sprout', 'leafy', 'budding', 'ripe'];
export const STAGE_RIPE = 4;

export const PALETTE = {
  skyTop: '#8ed0ff',
  skyBottom: '#e8f7d8',
  sunCore: '#ffd93d',
  grass: '#7bc96f',
  grassDark: '#5db353',
  fence: '#c98d5e',
  soilDry: '#b08968',
  soilWet: '#6f4e37',
  frame: '#8a5a33',
  panel: 'rgba(255, 251, 238, 0.94)',
  ink: '#33401f',
  muted: '#75805e',
  coin: '#f2b705',
  accent: '#ef476f',
  water: '#3fa7ff',
  cardSelected: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season score is kept between visits (this browser only). */
export const BEST_KEY = 'puddle-patch.best';
