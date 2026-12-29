const TILE = 16;
const COLS = 8;
const ROWS = 4;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function put(ctx, ox, oy, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function fillNoise(ctx, ox, oy, rand, palette) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      put(ctx, ox, oy, x, y, palette[(rand() * palette.length) | 0]);
    }
  }
}

function drawGrassTop(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#3f9a45", "#4caf50", "#34853c", "#62c265", "#2f7a38"]);
  for (let i = 0; i < 18; i++) {
    put(ctx, ox, oy, (rand() * TILE) | 0, (rand() * TILE) | 0, rand() > 0.5 ? "#7ed37a" : "#246b30");
  }
}

function drawGrassSide(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#8a5a32", "#7a4d2b", "#9a6840", "#6e4526"]);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < TILE; x++) {
      const drip = y === 4 && rand() > 0.45;
      if (y < 4 || drip) {
        put(ctx, ox, oy, x, y, rand() > 0.5 ? "#3f9a45" : "#4caf50");
      }
    }
  }
}

function drawDirt(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#8a5a32", "#7a4d2b", "#9a6840", "#6e4526", "#a37248"]);
}

function drawStone(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#7d858f", "#6c737c", "#8d959e", "#5f666e", "#9aa2ab"]);
  for (let i = 0; i < 10; i++) {
    put(ctx, ox, oy, (rand() * TILE) | 0, (rand() * TILE) | 0, "#4e555c");
  }
}

function drawWoodSide(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const band = x % 4 === 0 ? "#4a2e18" : x % 4 === 1 ? "#6b4423" : "#7a5230";
      put(ctx, ox, oy, x, y, rand() > 0.85 ? "#5a381c" : band);
    }
  }
}

function drawWoodTop(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const r = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.floor(r) % 2 === 0 ? "#c4a05a" : "#a78445";
      put(ctx, ox, oy, x, y, rand() > 0.9 ? "#8d6a32" : ring);
    }
  }
}

function drawLeaves(ctx, ox, oy, rand) {
  ctx.clearRect(ox, oy, TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (rand() < 0.18) continue;
      put(ctx, ox, oy, x, y, rand() > 0.5 ? "#2f8a3a" : rand() > 0.5 ? "#247433" : "#46a34c");
    }
  }
}

function drawSand(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#d8c27a", "#cbb56c", "#e4d08a", "#c2aa60", "#efe0a4"]);
}

function drawPlanks(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < TILE; x++) {
      const seam = y % 4 === 0 || (row % 2 === 0 ? x === 0 : x === 8);
      put(ctx, ox, oy, x, y, seam ? "#8a6730" : rand() > 0.8 ? "#b8904c" : "#c9a45c");
    }
  }
}

function drawGlass(ctx, ox, oy) {
  ctx.clearRect(ox, oy, TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const edge = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
      const shine = x === 3 && y > 2 && y < 8;
      if (edge) put(ctx, ox, oy, x, y, "#d7eef8");
      else if (shine) put(ctx, ox, oy, x, y, "rgba(255,255,255,0.55)");
      else put(ctx, ox, oy, x, y, "rgba(170, 214, 230, 0.28)");
    }
  }
}

function drawWater(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const wave = (x + y) % 5 === 0;
      const c = wave ? "rgba(90, 170, 220, 0.78)" : rand() > 0.5 ? "rgba(42, 111, 191, 0.72)" : "rgba(36, 96, 176, 0.72)";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawBedrock(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#3a3a3a", "#2a2a2a", "#4a4a4a", "#1f1f1f", "#555"]);
}

function drawCobble(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#6f767e", "#5d646c", "#818890"]);
  for (let i = 0; i < 7; i++) {
    const x = 1 + ((rand() * 12) | 0);
    const y = 1 + ((rand() * 12) | 0);
    ctx.fillStyle = rand() > 0.5 ? "#8d959e" : "#4e555c";
    ctx.fillRect(ox + x, oy + y, 3, 2);
  }
}

function drawSnowTop(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#f4f7fb", "#e7eef6", "#ffffff", "#d9e4f0"]);
}

function drawSnowSide(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#8a5a32", "#7a4d2b", "#9a6840"]);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < TILE; x++) {
      if (y < 4 || rand() > 0.4) put(ctx, ox, oy, x, y, rand() > 0.5 ? "#f4f7fb" : "#e7eef6");
    }
  }
}

function drawIce(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#b9e4f5", "#9fd4ee", "#d7f3fb", "#8ec8e6"]);
  for (let i = 0; i < 8; i++) put(ctx, ox, oy, (rand() * TILE) | 0, (rand() * TILE) | 0, "#ffffff");
}

function drawLava(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#d4521a", "#f07820", "#a83210", "#ffb040", "#8c220c"]);
}

function drawRedrock(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#8a3a2a", "#a34832", "#6e2c22", "#b85a40", "#5a241c"]);
}

function drawAsh(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#4a403c", "#3a3330", "#5c524c", "#2c2826"]);
}

function drawBasalt(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const band = x % 4 === 0 ? "#2a2428" : "#3c3438";
      put(ctx, ox, oy, x, y, rand() > 0.88 ? "#52484c" : band);
    }
  }
}

function drawPortalFrame(ctx, ox, oy, rand) {
  fillNoise(ctx, ox, oy, rand, ["#3d6d78", "#2f5864", "#4e8490", "#244850"]);
  for (let i = 0; i < TILE; i++) {
    put(ctx, ox, oy, i, 0, "#d7c27a");
    put(ctx, ox, oy, i, TILE - 1, "#d7c27a");
    put(ctx, ox, oy, 0, i, "#d7c27a");
    put(ctx, ox, oy, TILE - 1, i, "#d7c27a");
  }
}

function drawPortal(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const swirl = (x * 3 + y * 5) % 7;
      const c = swirl < 2 ? "rgba(120, 240, 220, 0.82)" : swirl < 4 ? "rgba(70, 190, 210, 0.7)" : "rgba(240, 210, 120, 0.62)";
      put(ctx, ox, oy, x, y, rand() > 0.92 ? "rgba(255,255,255,0.8)" : c);
    }
  }
}

function drawGift(ctx, ox, oy) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const ribbon = x === 7 || x === 8 || y === 7 || y === 8;
      put(ctx, ox, oy, x, y, ribbon ? "#f2d36b" : "#c4453c");
    }
  }
}

function drawChest(ctx, ox, oy) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const band = y === 7 || y === 8;
      const edge = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
      put(ctx, ox, oy, x, y, band ? "#e0b15a" : edge ? "#6a4420" : "#8a5a28");
    }
  }
}

function drawFrostLeaves(ctx, ox, oy, rand) {
  ctx.clearRect(ox, oy, TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (rand() < 0.2) continue;
      put(ctx, ox, oy, x, y, rand() > 0.5 ? "#d7eef6" : "#9ec9d8");
    }
  }
}

function drawOre(ctx, ox, oy, rand, base, speck, shine) {
  fillNoise(ctx, ox, oy, rand, base);
  const spots = [[3, 3], [10, 4], [6, 9], [12, 11], [2, 12]];
  for (const [x, y] of spots) {
    ctx.fillStyle = speck;
    ctx.fillRect(ox + x, oy + y, 3, 2);
    ctx.fillRect(ox + x + 1, oy + y - 1, 1, 4);
    ctx.fillStyle = shine;
    ctx.fillRect(ox + x + 1, oy + y, 1, 1);
    if (rand() > 0.5) ctx.fillRect(ox + x, oy + y + 1, 1, 1);
  }
}

function drawCoalOre(ctx, ox, oy, rand) {
  drawOre(ctx, ox, oy, rand, ["#7d858f", "#6c737c", "#8d959e", "#5f666e"], "#1d1f22", "#3a3d42");
}

function drawIronOre(ctx, ox, oy, rand) {
  drawOre(ctx, ox, oy, rand, ["#7d858f", "#6c737c", "#8d959e", "#5f666e"], "#c98a62", "#f0c3a0");
}

function drawCraftTop(ctx, ox, oy, rand) {
  drawPlanks(ctx, ox, oy, rand);
  ctx.fillStyle = "#4a2e18";
  ctx.fillRect(ox + 2, oy + 2, 12, 1);
  ctx.fillRect(ox + 2, oy + 13, 12, 1);
  ctx.fillRect(ox + 2, oy + 2, 1, 12);
  ctx.fillRect(ox + 13, oy + 2, 1, 12);
  ctx.fillRect(ox + 7, oy + 3, 1, 10);
  ctx.fillRect(ox + 3, oy + 7, 10, 1);
  ctx.fillStyle = "#e8d39a";
  ctx.fillRect(ox + 4, oy + 4, 2, 2);
  ctx.fillRect(ox + 10, oy + 10, 2, 2);
}

function drawCraftSide(ctx, ox, oy, rand) {
  drawPlanks(ctx, ox, oy, rand);
  ctx.fillStyle = "#5a3a1c";
  ctx.fillRect(ox + 3, oy + 3, 4, 7);
  ctx.fillRect(ox + 9, oy + 4, 4, 3);
  ctx.fillStyle = "#9aa2ab";
  ctx.fillRect(ox + 4, oy + 3, 2, 2);
  ctx.fillStyle = "#d7c27a";
  ctx.fillRect(ox + 10, oy + 7, 1, 5);
}

const DRAWERS = [
  drawGrassTop,
  drawGrassSide,
  drawDirt,
  drawStone,
  drawWoodSide,
  drawWoodTop,
  drawLeaves,
  drawSand,
  drawPlanks,
  drawGlass,
  drawWater,
  drawBedrock,
  drawCobble,
  () => {},
  () => {},
  () => {},
  drawSnowTop,
  drawSnowSide,
  drawIce,
  drawLava,
  drawRedrock,
  drawAsh,
  drawBasalt,
  drawPortalFrame,
  drawPortal,
  drawGift,
  drawChest,
  drawFrostLeaves,
  drawCoalOre,
  drawIronOre,
  drawCraftTop,
  drawCraftSide,
];

export function createAtlasCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  DRAWERS.forEach((draw, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    draw(ctx, col * TILE, row * TILE, mulberry32(1000 + i * 97));
  });
  return canvas;
}

export function tileUV(tile) {
  const col = tile % COLS;
  const row = Math.floor(tile / COLS);
  const atlasW = COLS * TILE;
  const atlasH = ROWS * TILE;
  const pad = 0.5;
  const u0 = (col * TILE + pad) / atlasW;
  const u1 = ((col + 1) * TILE - pad) / atlasW;
  const v1 = 1 - (row * TILE + pad) / atlasH;
  const v0 = 1 - ((row + 1) * TILE - pad) / atlasH;
  return { u0, v0, u1, v1 };
}

export function drawHotbarIcon(tile) {
  const atlas = createAtlasCanvas();
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const col = tile % COLS;
  const row = Math.floor(tile / COLS);
  ctx.drawImage(atlas, col * TILE, row * TILE, TILE, TILE, 0, 0, 32, 32);
  return canvas.toDataURL();
}
