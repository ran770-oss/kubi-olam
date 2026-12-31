// Original procedural pixel-art textures for קובי דהן. 32x32 tiles, drawn once into an atlas.
const TILE = 32;
const COLS = 8;
const ROWS = 7;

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
  if (x < 0 || y < 0 || x >= TILE || y >= TILE) return;
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function rect(ctx, ox, oy, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(ctx, ox, oy, xx, yy, color);
}

function pick(rand, palette) {
  return palette[(rand() * palette.length) | 0];
}

// Smooth value noise that tiles every `period` cells, so textures repeat without seams.
function tileNoise(rand) {
  const grid = 8;
  const g = [];
  for (let i = 0; i < grid * grid; i++) g.push(rand());
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = (x / TILE) * grid;
    const gy = (y / TILE) * grid;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = fade(gx - x0);
    const fy = fade(gy - y0);
    const at = (a, b) => g[((b % grid) + grid) % grid * grid + (((a % grid) + grid) % grid)];
    const a = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const b = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return a * (1 - fy) + b * fy;
  };
}

// Fill with palette chosen by layered noise plus per-pixel grain.
function paintNoise(ctx, ox, oy, rand, palette, opts = {}) {
  const n1 = tileNoise(rand);
  const grain = opts.grain ?? 0.35;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let v = n1(x, y) * (1 - grain) + rand() * grain;
      v = Math.max(0, Math.min(0.999, v));
      put(ctx, ox, oy, x, y, palette[Math.floor(v * palette.length)]);
    }
  }
}

function speckles(ctx, ox, oy, rand, count, colors, size = 1) {
  for (let i = 0; i < count; i++) {
    const x = (rand() * TILE) | 0;
    const y = (rand() * TILE) | 0;
    rect(ctx, ox, oy, x, y, size, size, pick(rand, colors));
  }
}

const GRASS = ["#2f7a33", "#3a8d3b", "#46a043", "#52b04b", "#5fbe55", "#3f9440", "#6ccb60"];
const DIRT = ["#5e3c22", "#6e4829", "#7d5430", "#8a5e36", "#96693d", "#75502c", "#a3744a"];

function drawGrassTop(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, GRASS, { grain: 0.45 });
  // little blade clusters
  for (let i = 0; i < 26; i++) {
    const x = (rand() * TILE) | 0;
    const y = (rand() * TILE) | 0;
    const light = rand() > 0.45;
    put(ctx, ox, oy, x, y, light ? "#7ed86e" : "#256627");
    put(ctx, ox, oy, x, y + 1, light ? "#6ccb60" : "#2b7230");
    if (rand() > 0.6) put(ctx, ox, oy, x + 1, y, light ? "#8fe07f" : "#2b7230");
  }
  for (let i = 0; i < 4; i++) {
    const x = 2 + ((rand() * 28) | 0);
    const y = 2 + ((rand() * 28) | 0);
    put(ctx, ox, oy, x, y, pick(rand, ["#f2e27a", "#f4f0e0", "#e58ad0"]));
  }
}

function dirtBase(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, DIRT, { grain: 0.5 });
  // pebbles with a highlight and shadow
  for (let i = 0; i < 9; i++) {
    const x = 1 + ((rand() * 28) | 0);
    const y = 1 + ((rand() * 28) | 0);
    rect(ctx, ox, oy, x, y, 2, 2, "#8d8a80");
    put(ctx, ox, oy, x, y, "#b3afa3");
    put(ctx, ox, oy, x + 2, y + 1, "#4a2f1a");
    put(ctx, ox, oy, x + 1, y + 2, "#4a2f1a");
  }
  speckles(ctx, ox, oy, rand, 18, ["#4e3119", "#b07f52"]);
}

function drawDirt(ctx, ox, oy, rand) {
  dirtBase(ctx, ox, oy, rand);
}

function grassFringe(ctx, ox, oy, rand, colors) {
  for (let x = 0; x < TILE; x++) {
    const depth = 5 + Math.round(Math.sin(x * 0.9 + rand() * 0.8) * 1.5 + rand() * 3);
    for (let y = 0; y < depth; y++) put(ctx, ox, oy, x, y, pick(rand, colors));
    // hanging blades
    if (rand() > 0.5) put(ctx, ox, oy, x, depth, colors[0]);
    if (rand() > 0.8) put(ctx, ox, oy, x, depth + 1, colors[1]);
    put(ctx, ox, oy, x, 0, colors[colors.length - 1]);
  }
}

function drawGrassSide(ctx, ox, oy, rand) {
  dirtBase(ctx, ox, oy, rand);
  grassFringe(ctx, ox, oy, rand, ["#2f7a33", "#3a8d3b", "#46a043", "#5fbe55", "#6ccb60"]);
}

function stoneBase(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#5d646c", "#6a717a", "#767d86", "#828a93", "#8e969f", "#717881"], { grain: 0.4 });
  // cracks
  for (let i = 0; i < 3; i++) {
    let x = (rand() * TILE) | 0;
    let y = (rand() * TILE) | 0;
    const len = 7 + ((rand() * 8) | 0);
    for (let k = 0; k < len; k++) {
      put(ctx, ox, oy, x, y, "#474d54");
      if (rand() > 0.5) put(ctx, ox, oy, x + 1, y, "#9aa2ab");
      x += rand() > 0.5 ? 1 : rand() > 0.5 ? -1 : 0;
      y += rand() > 0.35 ? 1 : 0;
      x = (x + TILE) % TILE;
      if (y >= TILE) break;
    }
  }
  speckles(ctx, ox, oy, rand, 14, ["#a4acb5", "#525960"]);
}

function drawStone(ctx, ox, oy, rand) {
  stoneBase(ctx, ox, oy, rand);
}

function drawWoodSide(ctx, ox, oy, rand) {
  const bark = ["#4a2e18", "#5a3a1e", "#6b4423", "#7a5230", "#66401f"];
  for (let x = 0; x < TILE; x++) {
    const stripe = bark[Math.floor((x / TILE) * bark.length * 1.0 + (x % 5 === 0 ? 0 : 1)) % bark.length];
    for (let y = 0; y < TILE; y++) {
      let c = stripe;
      if (x % 6 === 0) c = "#3b2412";
      else if (rand() > 0.82) c = pick(rand, ["#84592f", "#54351a"]);
      put(ctx, ox, oy, x, y, c);
    }
  }
  // bark ridges and knots
  for (let i = 0; i < 10; i++) {
    const x = (rand() * TILE) | 0;
    const y = (rand() * TILE) | 0;
    const h = 2 + ((rand() * 4) | 0);
    for (let k = 0; k < h; k++) put(ctx, ox, oy, x, y + k, "#3b2412");
  }
  for (let i = 0; i < 2; i++) {
    const x = 4 + ((rand() * 22) | 0);
    const y = 4 + ((rand() * 22) | 0);
    rect(ctx, ox, oy, x, y, 3, 4, "#3a2210");
    put(ctx, ox, oy, x + 1, y + 1, "#6b4423");
    put(ctx, ox, oy, x + 1, y + 2, "#5a3a1e");
  }
}

function drawWoodTop(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const dx = x - 15.5;
      const dy = y - 15.5;
      const r = Math.sqrt(dx * dx + dy * dy) + Math.sin(Math.atan2(dy, dx) * 3) * 0.4;
      const edge = x < 2 || y < 2 || x > 29 || y > 29;
      let c;
      if (edge || x === 2 || y === 2 || x === 29 || y === 29) c = rand() > 0.5 ? "#5a3a1e" : "#6b4423";
      else if (r < 1.6) c = "#8d6a32";
      else c = Math.floor(r / 2) % 2 === 0 ? "#c9a45c" : "#a78445";
      if (!edge && rand() > 0.9) c = "#b8924e";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function leafTexture(ctx, ox, oy, rand, palette, hole) {
  ctx.clearRect(ox, oy, TILE, TILE);
  const n = tileNoise(rand);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = n(x, y) * 0.7 + rand() * 0.3;
      if (rand() < hole) continue;
      let idx = Math.floor(Math.max(0, Math.min(0.999, v)) * palette.length);
      // darker underside toward the bottom-right gives depth
      if ((x + y) % 7 === 0 && rand() > 0.5) idx = Math.max(0, idx - 1);
      put(ctx, ox, oy, x, y, palette[idx]);
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = (rand() * TILE) | 0;
    const y = (rand() * TILE) | 0;
    put(ctx, ox, oy, x, y, palette[palette.length - 1]);
    put(ctx, ox, oy, x + 1, y + 1, palette[0]);
  }
}

function drawLeaves(ctx, ox, oy, rand) {
  leafTexture(ctx, ox, oy, rand, ["#1d5a26", "#256b2c", "#2f7f35", "#3a9340", "#48a84a", "#5cbf58"], 0.14);
}

function drawFrostLeaves(ctx, ox, oy, rand) {
  leafTexture(ctx, ox, oy, rand, ["#6f9fb3", "#86b4c6", "#9ec9d8", "#b8dbe8", "#d7eef6", "#f2fbff"], 0.16);
}

function drawSand(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#c9b26a", "#d3bd74", "#dcc77f", "#e4d08a", "#ecd99a", "#d8c27a"], { grain: 0.55 });
  // wind ripples
  for (let y = 3; y < TILE; y += 7) {
    for (let x = 0; x < TILE; x++) {
      const yy = y + Math.round(Math.sin(x * 0.4) * 1.2);
      if (rand() > 0.25) put(ctx, ox, oy, x, yy, "#bfa75f");
      if (rand() > 0.5) put(ctx, ox, oy, x, yy + 1, "#f1e2a8");
    }
  }
  speckles(ctx, ox, oy, rand, 6, ["#b39a55", "#fff1c0"]);
}

function drawPlanks(ctx, ox, oy, rand) {
  const rows = 4;
  const h = TILE / rows;
  for (let row = 0; row < rows; row++) {
    const base = ["#c49a52", "#cba25a", "#bf944c", "#d0a860"][row % 4];
    const offset = row % 2 === 0 ? 0 : 16;
    for (let y = row * h; y < row * h + h; y++) {
      for (let x = 0; x < TILE; x++) {
        let c = base;
        const g = Math.sin(x * 0.7 + row * 2 + Math.sin(y * 1.3) * 0.8);
        if (g > 0.75) c = "#b88c46";
        else if (g < -0.8) c = "#d6b06a";
        if (rand() > 0.93) c = "#a87e3c";
        if (y === row * h) c = "#7d5a28";
        if (y === row * h + 1) c = "#dcb878";
        if ((x + offset) % TILE === 0) c = "#7d5a28";
        put(ctx, ox, oy, x, y, c);
      }
    }
    // nails
    const nx = (offset + 2) % TILE;
    put(ctx, ox, oy, nx, row * h + 3, "#5e421c");
    put(ctx, ox, oy, (nx + 28) % TILE, row * h + 4, "#5e421c");
  }
}

function drawGlass(ctx, ox, oy) {
  ctx.clearRect(ox, oy, TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const edge = x < 2 || y < 2 || x > 29 || y > 29;
      const frame = x === 0 || y === 0 || x === 31 || y === 31;
      if (frame) put(ctx, ox, oy, x, y, "#e6f6fc");
      else if (edge) put(ctx, ox, oy, x, y, "rgba(205, 232, 244, 0.75)");
      else put(ctx, ox, oy, x, y, "rgba(170, 214, 230, 0.22)");
    }
  }
  for (let i = 0; i < 9; i++) {
    put(ctx, ox, oy, 6 + i, 14 - i, "rgba(255,255,255,0.75)");
    put(ctx, ox, oy, 7 + i, 14 - i, "rgba(255,255,255,0.45)");
  }
  for (let i = 0; i < 4; i++) put(ctx, ox, oy, 20 + i, 26 - i, "rgba(255,255,255,0.6)");
}

function drawWater(ctx, ox, oy, rand) {
  const n = tileNoise(rand);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = n(x, y) + Math.sin((x + y * 0.5) * 0.6) * 0.08;
      let c = v > 0.62 ? "rgba(96, 176, 226, 0.8)" : v > 0.45 ? "rgba(52, 128, 204, 0.76)" : "rgba(34, 98, 180, 0.74)";
      if (rand() > 0.96) c = "rgba(190, 230, 250, 0.85)";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawBedrock(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#1c1c1c", "#262626", "#303030", "#3c3c3c", "#484848", "#555555"], { grain: 0.6 });
  for (let i = 0; i < 6; i++) {
    const x = (rand() * 28) | 0;
    const y = (rand() * 28) | 0;
    rect(ctx, ox, oy, x, y, 3 + ((rand() * 3) | 0), 2, "#141414");
  }
}

function drawCobble(ctx, ox, oy, rand) {
  rect(ctx, ox, oy, 0, 0, TILE, TILE, "#3f444a");
  const stones = [
    [1, 1, 13, 9], [16, 1, 15, 7], [1, 12, 8, 9], [11, 10, 11, 11], [24, 10, 7, 10],
    [1, 23, 12, 8], [15, 23, 9, 8], [26, 22, 5, 9],
  ];
  for (const [x, y, w, h] of stones) {
    const tone = pick(rand, ["#6f767e", "#7a828a", "#666d75", "#838b93"]);
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const ex = xx === x || yy === y;
        const eb = xx === x + w - 1 || yy === y + h - 1;
        let c = tone;
        if (ex) c = "#9aa2ab";
        else if (eb) c = "#4e555c";
        else if (rand() > 0.85) c = pick(rand, ["#8d959e", "#5d646c"]);
        put(ctx, ox, oy, xx, yy, c);
      }
    }
  }
}

function drawSnowTop(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#d9e4f0", "#e7eef6", "#eef4fa", "#f4f7fb", "#ffffff"], { grain: 0.4 });
  speckles(ctx, ox, oy, rand, 10, ["#ffffff", "#c9d8ea"]);
}

function drawSnowSide(ctx, ox, oy, rand) {
  dirtBase(ctx, ox, oy, rand);
  grassFringe(ctx, ox, oy, rand, ["#d9e4f0", "#e7eef6", "#eef4fa", "#f4f7fb", "#ffffff"]);
}

function drawIce(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#8ec8e6", "#9fd4ee", "#aee0f2", "#b9e4f5", "#d7f3fb"], { grain: 0.25 });
  for (let i = 0; i < 3; i++) {
    let x = (rand() * TILE) | 0;
    let y = (rand() * TILE) | 0;
    for (let k = 0; k < 10; k++) {
      put(ctx, ox, oy, x, y, "#f4fcff");
      x += rand() > 0.5 ? 1 : 0;
      y += 1;
    }
  }
  for (let i = 0; i < 6; i++) put(ctx, ox, oy, 4 + i, 10 - i, "#ffffff");
}

function drawLava(ctx, ox, oy, rand) {
  const n = tileNoise(rand);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = n(x, y) * 0.8 + rand() * 0.2;
      const c = v > 0.7 ? "#ffd060" : v > 0.58 ? "#ffb040" : v > 0.46 ? "#f07820" : v > 0.36 ? "#d4521a" : "#a83210";
      put(ctx, ox, oy, x, y, c);
    }
  }
  // cooled crust plates
  for (let i = 0; i < 5; i++) {
    const x = (rand() * 26) | 0;
    const y = (rand() * 26) | 0;
    rect(ctx, ox, oy, x, y, 4, 3, "#6e1c0a");
    rect(ctx, ox, oy, x + 1, y, 2, 1, "#8c220c");
  }
}

function drawRedrock(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#5a241c", "#6e2c22", "#8a3a2a", "#a34832", "#b85a40"], { grain: 0.35 });
  // sedimentary bands
  for (let y = 0; y < TILE; y++) {
    if (y % 8 === 0 || y % 8 === 1) for (let x = 0; x < TILE; x++) if (rand() > 0.3) put(ctx, ox, oy, x, y, y % 8 === 0 ? "#4e1f18" : "#c46a4c");
  }
  speckles(ctx, ox, oy, rand, 12, ["#d07a58", "#4a1c16"]);
}

function drawAsh(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#2c2826", "#3a3330", "#4a403c", "#5c524c", "#6a5e56"], { grain: 0.6 });
  speckles(ctx, ox, oy, rand, 8, ["#1e1a18", "#7a6c62"], 2);
}

function drawBasalt(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const col = Math.floor(x / 8);
      const edge = x % 8 === 0;
      let c = edge ? "#1e1a1e" : ["#3c3438", "#443a3e", "#383034"][col % 3];
      if (!edge && rand() > 0.88) c = "#52484c";
      if (!edge && (y + col * 5) % 11 === 0) c = "#2a2428";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawPortalFrame(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#244850", "#2f5864", "#3d6d78", "#4e8490"], { grain: 0.4 });
  for (let i = 0; i < TILE; i++) {
    put(ctx, ox, oy, i, 0, "#d7c27a");
    put(ctx, ox, oy, i, 1, "#b89f58");
    put(ctx, ox, oy, i, TILE - 1, "#d7c27a");
    put(ctx, ox, oy, i, TILE - 2, "#b89f58");
    put(ctx, ox, oy, 0, i, "#d7c27a");
    put(ctx, ox, oy, 1, i, "#b89f58");
    put(ctx, ox, oy, TILE - 1, i, "#d7c27a");
    put(ctx, ox, oy, TILE - 2, i, "#b89f58");
  }
  for (const [x, y] of [[6, 6], [25, 6], [6, 25], [25, 25], [15, 15]]) {
    rect(ctx, ox, oy, x, y, 2, 2, "#8ff0dc");
    put(ctx, ox, oy, x, y, "#e8fff8");
  }
}

function drawPortal(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const s = Math.sin(x * 0.35 + Math.sin(y * 0.3) * 2) + Math.cos(y * 0.4 - x * 0.15);
      const c = s > 0.8 ? "rgba(170, 255, 240, 0.86)" : s > 0 ? "rgba(80, 205, 215, 0.76)" : s > -0.8 ? "rgba(60, 150, 200, 0.72)" : "rgba(240, 210, 120, 0.66)";
      put(ctx, ox, oy, x, y, rand() > 0.95 ? "rgba(255,255,255,0.85)" : c);
    }
  }
}

function drawGift(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const ribbon = (x >= 14 && x <= 17) || (y >= 14 && y <= 17);
      let c = ribbon ? (x === 14 || y === 14 ? "#f7e08a" : "#e0b15a") : rand() > 0.85 ? "#b23a32" : "#c4453c";
      if (!ribbon && (x === 0 || y === 0 || x === 31 || y === 31)) c = "#8e2c26";
      if (!ribbon && x < 12 && y < 12 && rand() > 0.7) c = "#d85a4e";
      put(ctx, ox, oy, x, y, c);
    }
  }
  // bow
  rect(ctx, ox, oy, 9, 9, 5, 4, "#f2d36b");
  rect(ctx, ox, oy, 18, 9, 5, 4, "#f2d36b");
  rect(ctx, ox, oy, 13, 11, 6, 3, "#e0b15a");
}

function drawChest(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let c = rand() > 0.85 ? "#7a4e22" : "#8a5a28";
      if (Math.floor(y / 4) % 2 === 0 && rand() > 0.6) c = "#96632c";
      if (x < 2 || y < 2 || x > 29 || y > 29) c = "#5a3818";
      if (y >= 13 && y <= 16) c = "#3e2610";
      if (x >= 2 && x <= 4 && y > 2 && y < 29) c = "#b8bcc2";
      if (x >= 27 && x <= 29 && y > 2 && y < 29) c = "#b8bcc2";
      put(ctx, ox, oy, x, y, c);
    }
  }
  rect(ctx, ox, oy, 13, 12, 6, 8, "#e0b15a");
  rect(ctx, ox, oy, 14, 13, 4, 6, "#f2d36b");
  rect(ctx, ox, oy, 15, 15, 2, 3, "#3e2610");
}

function drawOre(ctx, ox, oy, rand, dark, mid, light, shine) {
  stoneBase(ctx, ox, oy, rand);
  const spots = [[4, 5], [20, 3], [12, 13], [25, 17], [5, 23], [18, 25], [28, 8]];
  for (const [sx, sy] of spots) {
    const x = sx + ((rand() * 3) | 0) - 1;
    const y = sy + ((rand() * 3) | 0) - 1;
    const shape = [[0, 1], [1, 0], [1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [0, 2]];
    for (const [dx, dy] of shape) put(ctx, ox, oy, x + dx, y + dy, mid);
    put(ctx, ox, oy, x + 1, y + 1, light);
    put(ctx, ox, oy, x, y + 1, light);
    put(ctx, ox, oy, x + 3, y + 3, dark);
    put(ctx, ox, oy, x + 2, y + 4, dark);
    put(ctx, ox, oy, x + 3, y + 1, dark);
    if (rand() > 0.4) put(ctx, ox, oy, x + 1, y, shine);
  }
}

function drawCoalOre(ctx, ox, oy, rand) {
  drawOre(ctx, ox, oy, rand, "#0e0f11", "#1d1f22", "#34383d", "#5a5f66");
}

function drawIronOre(ctx, ox, oy, rand) {
  drawOre(ctx, ox, oy, rand, "#8a5638", "#c98a62", "#e2a982", "#f6d2b6");
}

function drawCraftTop(ctx, ox, oy, rand) {
  drawPlanks(ctx, ox, oy, rand);
  const line = "#4a2e18";
  rect(ctx, ox, oy, 3, 3, 26, 2, line);
  rect(ctx, ox, oy, 3, 27, 26, 2, line);
  rect(ctx, ox, oy, 3, 3, 2, 26, line);
  rect(ctx, ox, oy, 27, 3, 2, 26, line);
  rect(ctx, ox, oy, 15, 5, 2, 22, line);
  rect(ctx, ox, oy, 5, 15, 22, 2, line);
  rect(ctx, ox, oy, 7, 7, 4, 4, "#e8d39a");
  rect(ctx, ox, oy, 21, 21, 4, 4, "#e8d39a");
  rect(ctx, ox, oy, 21, 8, 3, 3, "#9aa2ab");
  rect(ctx, ox, oy, 8, 21, 3, 3, "#c9a45c");
}

function drawCraftSide(ctx, ox, oy, rand) {
  drawPlanks(ctx, ox, oy, rand);
  // saw and hammer hanging on the side
  rect(ctx, ox, oy, 5, 6, 8, 12, "#4a2e18");
  rect(ctx, ox, oy, 6, 7, 6, 9, "#b8bcc2");
  for (let i = 0; i < 6; i++) put(ctx, ox, oy, 6 + i, 16, i % 2 ? "#8d9298" : "#d8dce0");
  rect(ctx, ox, oy, 7, 17, 4, 3, "#6b4423");
  rect(ctx, ox, oy, 19, 7, 8, 4, "#8d959e");
  rect(ctx, ox, oy, 20, 8, 3, 2, "#c4cad0");
  rect(ctx, ox, oy, 22, 11, 2, 13, "#a0723a");
}

function drawDiamondOre(ctx, ox, oy, rand) {
  drawOre(ctx, ox, oy, rand, "#1f7f8c", "#3fd0dc", "#8ff0f6", "#e8ffff");
}

function drawDiamondBlock(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const edge = x < 2 || y < 2 || x > 29 || y > 29;
      const d = Math.abs(x - 15.5) + Math.abs(y - 15.5);
      let c = d < 6 ? "#b8fbff" : d < 12 ? "#6fe6ee" : "#3fc9d6";
      if ((x + y) % 9 === 0) c = "#d8feff";
      if (edge) c = x < 2 || y < 2 ? "#9ff2f7" : "#238f9e";
      if (rand() > 0.95) c = "#ffffff";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawNightstone(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#0c0714", "#140c22", "#1c1230", "#24183c", "#2c1e48"], { grain: 0.45 });
  for (let i = 0; i < 7; i++) {
    const x = (rand() * 28) | 0;
    const y = (rand() * 28) | 0;
    put(ctx, ox, oy, x, y, "#6a4aa8");
    put(ctx, ox, oy, x + 1, y, "#4a3278");
    if (rand() > 0.5) put(ctx, ox, oy, x, y + 1, "#3a2660");
  }
}

function drawGlowstone(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#c88a2a", "#e0a83a", "#f0c050", "#ffd870", "#ffe8a0"], { grain: 0.5 });
  for (let i = 0; i < 8; i++) {
    const x = 1 + ((rand() * 28) | 0);
    const y = 1 + ((rand() * 28) | 0);
    rect(ctx, ox, oy, x, y, 3, 3, "#fff6c8");
    put(ctx, ox, oy, x + 1, y + 1, "#ffffff");
  }
}

function drawDragonFrame(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#8f9278", "#a3a68a", "#b4b79a", "#c2c5a8"], { grain: 0.45 });
  for (let i = 0; i < TILE; i++) {
    put(ctx, ox, oy, i, 0, "#6f7258");
    put(ctx, ox, oy, 0, i, "#6f7258");
  }
  rect(ctx, ox, oy, 12, 12, 8, 8, "#3a5a3a");
  rect(ctx, ox, oy, 14, 14, 4, 4, "#1c2a1c");
  put(ctx, ox, oy, 15, 15, "#9dff7a");
}

function drawDragonPortal(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const star = rand() > 0.94;
      const s = Math.sin(x * 0.3) * Math.cos(y * 0.25);
      const c = star ? "rgba(255,255,255,0.95)" : s > 0.3 ? "rgba(40, 20, 70, 0.9)" : "rgba(12, 8, 28, 0.92)";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawFurnaceFront(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    let c = rand() > 0.8 ? "#6f767e" : "#828a92";
    if (x < 2 || y < 2 || x > 29 || y > 29) c = "#565d64";
    put(ctx, ox, oy, x, y, c);
  }
  rect(ctx, ox, oy, 7, 15, 18, 12, "#2a2420");
  rect(ctx, ox, oy, 9, 19, 14, 6, "#f08a2a");
  rect(ctx, ox, oy, 12, 21, 8, 3, "#ffd35a");
  rect(ctx, ox, oy, 7, 6, 18, 5, "#4a5056");
}

function drawFurnaceTop(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    let c = rand() > 0.8 ? "#6f767e" : "#828a92";
    if (x < 2 || y < 2 || x > 29 || y > 29) c = "#565d64";
    put(ctx, ox, oy, x, y, c);
  }
  rect(ctx, ox, oy, 10, 10, 12, 12, "#4a5056");
}

function drawSkystone(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#c9c49a", "#d6d1a8", "#e0dbb4", "#e8e3c0", "#d0cba2"], { grain: 0.45 });
  speckles(ctx, ox, oy, rand, 10, ["#b8b388", "#f4f0d4"]);
}


function drawSandstoneSide(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#c8ad6e", "#d2b878", "#dcc284", "#e4cc90", "#cdb378"], { grain: 0.3 });
  for (const y of [0, 1, 10, 11, 21, 22, 31]) for (let x = 0; x < TILE; x++) if (rand() > 0.2) put(ctx, ox, oy, x, y, y % 11 === 1 ? "#b89a5a" : "#efdca4");
  speckles(ctx, ox, oy, rand, 10, ["#b3945a", "#f4e4b0"]);
}

function drawSandstoneTop(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#d8c080", "#e0c98a", "#e8d296", "#efdba4", "#dcc68a"], { grain: 0.35 });
  speckles(ctx, ox, oy, rand, 8, ["#c4a868", "#f8ecc0"]);
}

function drawCactusSide(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const rib = x % 6;
      let c = rib === 0 ? "#1f5a22" : rib === 3 ? "#4fae46" : "#2f7f2e";
      if (rand() > 0.92) c = "#3c9438";
      put(ctx, ox, oy, x, y, c);
    }
  }
  for (let y = 2; y < TILE; y += 6) for (let x = 3; x < TILE; x += 6) { put(ctx, ox, oy, x, y, "#e8e0b0"); put(ctx, ox, oy, x + 1, y, "#f4f0d0"); }
}

function drawCactusTop(ctx, ox, oy, rand) {
  rect(ctx, ox, oy, 0, 0, TILE, TILE, "#2f7f2e");
  rect(ctx, ox, oy, 3, 3, 26, 26, "#4aa342");
  rect(ctx, ox, oy, 8, 8, 16, 16, "#62b856");
  for (let i = 0; i < TILE; i += 6) { put(ctx, ox, oy, i, 0, "#e8e0b0"); put(ctx, ox, oy, 0, i, "#e8e0b0"); }
  void rand;
}

function drawDryGrassTop(ctx, ox, oy, rand) {
  paintNoise(ctx, ox, oy, rand, ["#9a9a3e", "#a8a646", "#b6b04e", "#c2ba58", "#8f9038", "#cdc46a"], { grain: 0.5 });
  for (let i = 0; i < 22; i++) {
    const x = (rand() * TILE) | 0;
    const y = (rand() * TILE) | 0;
    put(ctx, ox, oy, x, y, rand() > 0.5 ? "#d8cc78" : "#7a7a2c");
    put(ctx, ox, oy, x, y + 1, rand() > 0.5 ? "#c8bc68" : "#86862f");
  }
}

function drawDryGrassSide(ctx, ox, oy, rand) {
  dirtBase(ctx, ox, oy, rand);
  grassFringe(ctx, ox, oy, rand, ["#8f9038", "#a8a646", "#b6b04e", "#c2ba58", "#cdc46a"]);
}

function drawAcaciaSide(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let c = x % 5 === 0 ? "#6e6a66" : ["#9a9692", "#a6a29c", "#8e8a86"][Math.floor(x / 5) % 3];
      if (rand() > 0.9) c = "#b4b0aa";
      if ((y + x * 3) % 17 === 0) c = "#5e5a56";
      put(ctx, ox, oy, x, y, c);
    }
  }
}

function drawAcaciaTop(ctx, ox, oy, rand) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5));
      const ring = Math.floor(d) % 4 === 0;
      put(ctx, ox, oy, x, y, ring ? "#7a4a2a" : rand() > 0.85 ? "#c8703a" : "#b8602e");
    }
  }
}

function drawAcaciaLeaves(ctx, ox, oy, rand) {
  leafTexture(ctx, ox, oy, rand, ["#4f7a22", "#5c8a28", "#6a9a2e", "#78a836", "#86b640", "#446a1c"], 0.2);
}

function drawFortBrick(ctx, ox, oy, rand) {
  const rows = 4;
  const h = TILE / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : 8;
    for (let y = row * h; y < row * h + h; y++) {
      for (let x = 0; x < TILE; x++) {
        const mortar = y % h === 0 || (x + offset) % 16 === 0;
        let c = mortar ? "#120c14" : pick(rand, ["#2e2233", "#362838", "#3e2e40", "#2a1e2e"]);
        if (!mortar && rand() > 0.94) c = "#4a3650";
        put(ctx, ox, oy, x, y, c);
      }
    }
  }
}

function drawFire(ctx, ox, oy, rand) {
  ctx.clearRect(ox, oy, TILE, TILE);
  for (let x = 0; x < TILE; x++) {
    const flame = 10 + Math.round(Math.sin(x * 0.7) * 4 + rand() * 8 + (x % 5 === 0 ? 6 : 0));
    for (let y = TILE - 1; y >= TILE - flame && y >= 0; y--) {
      const t = (TILE - 1 - y) / Math.max(1, flame);
      const c = t < 0.25 ? "#fff0a0" : t < 0.5 ? "#ffc040" : t < 0.78 ? "#f07820" : "#d0401a";
      put(ctx, ox, oy, x, y, c);
    }
  }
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
  drawDiamondOre,
  drawDiamondBlock,
  drawNightstone,
  drawGlowstone,
  drawDragonFrame,
  drawDragonPortal,
  drawSkystone,
  drawFurnaceFront,
  drawFurnaceTop,
  drawSandstoneSide,
  drawSandstoneTop,
  drawCactusSide,
  drawCactusTop,
  drawDryGrassTop,
  drawDryGrassSide,
  drawAcaciaSide,
  drawAcaciaTop,
  drawAcaciaLeaves,
  drawFortBrick,
  drawFire,
];

let atlasCache = null;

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
  atlasCache = canvas;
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

const iconCache = new Map();

export function drawHotbarIcon(tile, sideTile = tile) {
  const key = `${tile}/${sideTile}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const atlas = atlasCache || createAtlasCanvas();
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const col = tile % COLS;
  const row = Math.floor(tile / COLS);
  // isometric-ish cube icon: top face plus two sides, so blocks look 3D in the UI
  const src = (t) => [(t % COLS) * TILE, Math.floor(t / COLS) * TILE];
  const [sx, sy] = src(tile);
  const [ax, ay] = src(sideTile);
  ctx.save();
  // top
  ctx.setTransform(1, 0.5, -1, 0.5, 32, 2);
  ctx.drawImage(atlas, sx, sy, TILE, TILE, 0, 0, 30, 30);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, 0, 30, 30);
  // left
  ctx.setTransform(1, 0.5, 0, 1, 2, 17);
  ctx.drawImage(atlas, ax, ay, TILE, TILE, 0, 0, 30, 30);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(0, 0, 30, 30);
  // right
  ctx.setTransform(1, -0.5, 0, 1, 32, 32);
  ctx.drawImage(atlas, ax, ay, TILE, TILE, 0, 0, 30, 30);
  ctx.fillStyle = "rgba(0,0,0,0.36)";
  ctx.fillRect(0, 0, 30, 30);
  ctx.restore();
  const url = canvas.toDataURL();
  iconCache.set(key, url);
  return url;
}
