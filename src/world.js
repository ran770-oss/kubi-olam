import * as THREE from "three";
import {
  AIR,
  ASH,
  BASALT,
  BEDROCK,
  BLOCKS,
  CHEST,
  CHUNK,
  COAL_ORE,
  DIAMOND_ORE,
  DRAGON_FRAME,
  DRAGON_PORTAL,
  GLOWSTONE,
  NIGHTSTONE,
  SKYSTONE,
  COBBLE,
  IRON_ORE,
  DIRT,
  FROSTLEAF,
  GIFT,
  GRASS,
  HEIGHT,
  ICE,
  LEAVES,
  PORTAL_FRAME,
  PLANKS,
  GLASS,
  CRAFT_TABLE,
  LAVA,
  REDROCK,
  SAND,
  SANDSTONE,
  CACTUS,
  DRY_GRASS,
  ACACIA_WOOD,
  ACACIA_LEAVES,
  FORT_BRICK,
  FIRE,
  SEA,
  SNOW,
  STONE,
  WATER,
  WOOD,
  isLiquid,
  isOpaque,
  isSolid,
  tileFor,
} from "./blocks.js";
import { fbm2, rand2, valueNoise3 } from "./noise.js";
import { tileUV } from "./textures.js";

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.8 },
  { dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.8 },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.55 },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.7 },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.7 },
];

function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

function localIndex(lx, y, lz) {
  return (y * CHUNK + lz) * CHUNK + lx;
}

function worldToChunk(v) {
  return Math.floor(v / CHUNK);
}

function worldToLocal(v) {
  return ((v % CHUNK) + CHUNK) % CHUNK;
}

export function packPos(x, y, z) {
  return `${x},${y},${z}`;
}

export class World {
  constructor(scene, atlasTexture, seed = 1337, dimension = "meadow", photos = []) {
    this.scene = scene;
    this.seed = seed;
    this.dimension = dimension;
    this.photos = photos;
    this.chunks = new Map();
    this.edits = new Map();
    this.openedGifts = new Set();
    this.atlas = atlasTexture;
    this.photoMats = new Map();
    for (const photo of photos) {
      const texture = new THREE.CanvasTexture(photo.canvas);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
      this.photoMats.set(photo.id, new THREE.MeshLambertMaterial({ map: texture }));
    }
    this.opaqueMat = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true });
    this.cutoutMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    this.glassMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.waterMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.renderDistance = 4;
  }

  getBlock(x, y, z) {
    if (y < 0) return BEDROCK;
    if (y >= HEIGHT) return AIR;
    const cx = worldToChunk(x);
    const cz = worldToChunk(z);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return AIR;
    return chunk.data[localIndex(worldToLocal(x), y, worldToLocal(z))];
  }

  setBlock(x, y, z, id, record = true) {
    if (y <= 0 || y >= HEIGHT) return false;
    const cx = worldToChunk(x);
    const cz = worldToChunk(z);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return false;
    const lx = worldToLocal(x);
    const lz = worldToLocal(z);
    const idx = localIndex(lx, y, lz);
    if (chunk.data[idx] === id) return false;
    chunk.data[idx] = id;
    if (record) this.edits.set(packPos(x, y, z), id);
    this.markDirty(cx, cz);
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK - 1) this.markDirty(cx, cz + 1);
    return true;
  }

  markDirty(cx, cz) {
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (chunk) chunk.dirty = true;
  }

  heightAt(x, z) {
    const salt = this.dimension === "snow" ? 401 : this.dimension === "lava" ? 907 : 0;
    const n = fbm2(x * 0.018, z * 0.018, this.seed + salt, 5);
    const ridge = fbm2(x * 0.045, z * 0.045, this.seed + 19 + salt, 3);
    if (this.dimension === "snow") {
      return Math.max(3, Math.min(HEIGHT - 8, Math.floor(10 + n * 16 + ridge * 4)));
    }
    if (this.dimension === "lava") {
      return Math.max(3, Math.min(HEIGHT - 8, Math.floor(7 + Math.pow(n, 1.05) * 18 + ridge * 8)));
    }
    if (this.dimension === "fire") {
      return Math.max(4, Math.min(HEIGHT - 10, Math.floor(9 + n * 14 + ridge * 6)));
    }
    if (this.dimension === "dragon") {
      const d = Math.hypot(x, z);
      if (d > 46) return 0;
      return Math.max(6, Math.floor(24 - d * 0.12 + n * 4));
    }
    const hills = Math.pow(n, 1.15);
    return Math.max(2, Math.min(HEIGHT - 8, Math.floor(8 + hills * 22 + ridge * 6)));
  }


  // Overworld biomes inside עולם הדשא: plains, snow, desert and savanna, chosen by slow climate noise.
  // The area around the spawn stays plains so the start of the game looks familiar.
  biomeAt(x, z) {
    if (this.dimension !== "meadow") return "plains";
    const d = Math.hypot(x, z);
    if (d < 70) return "plains";
    const temp = fbm2(x * 0.006 + 31, z * 0.006 - 17, this.seed + 3001, 3);
    const moist = fbm2(x * 0.0065 - 53, z * 0.0065 + 29, this.seed + 3002, 3);
    // dither the borders a little so they look natural instead of straight
    const jitter = (rand2(x, z, this.seed + 3003) - 0.5) * 0.05;
    const fade = Math.min(1, (d - 70) / 30);
    const t = temp + jitter;
    if (t < 0.5 - 0.13 * fade) return "snow";
    if (t > 0.5 + 0.12 * fade) return moist + jitter < 0.5 ? "desert" : "savanna";
    return "plains";
  }

  biomeTop(biome) {
    if (biome === "snow") return SNOW;
    if (biome === "desert") return SAND;
    if (biome === "savanna") return DRY_GRASS;
    return GRASS;
  }

  plantCactus(data, lx, baseY, lz, x, z) {
    const tall = 2 + Math.floor(rand2(x, z, this.seed + 3010) * 2);
    for (let i = 0; i < tall; i++) {
      const y = baseY + i;
      if (y >= HEIGHT) break;
      data[localIndex(lx, y, lz)] = CACTUS;
    }
  }

  // Flat-topped savanna tree: a trunk that leans, with a wide thin canopy.
  plantSavannaTree(data, lx, baseY, lz, x, z) {
    const trunk = 4 + Math.floor(rand2(x, z, this.seed + 3011) * 2);
    const dirX = rand2(x, z, this.seed + 3012) > 0.5 ? 1 : -1;
    const dirZ = rand2(x, z, this.seed + 3013) > 0.5 ? 1 : 0;
    let tx = lx;
    let tz = lz;
    for (let i = 0; i < trunk; i++) {
      if (i === 2) {
        tx += dirX;
        tz += dirZ;
      }
      const y = baseY + i;
      if (y >= HEIGHT || tx < 0 || tz < 0 || tx >= CHUNK || tz >= CHUNK) break;
      data[localIndex(tx, y, tz)] = ACACIA_WOOD;
    }
    const top = baseY + trunk;
    for (let dy = 0; dy <= 1; dy++) {
      const radius = dy === 0 ? 3 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius) continue;
          const cxp = tx + dx;
          const czp = tz + dz;
          const y = top + dy;
          if (cxp < 0 || czp < 0 || cxp >= CHUNK || czp >= CHUNK || y >= HEIGHT) continue;
          const idx = localIndex(cxp, y, czp);
          if (data[idx] === AIR) data[idx] = ACACIA_LEAVES;
        }
      }
    }
  }

  // Snowy trees get a cap of snow on their top leaves.
  snowCapTree(data, lx, baseY, lz) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cxp = lx + dx;
        const czp = lz + dz;
        if (cxp < 0 || czp < 0 || cxp >= CHUNK || czp >= CHUNK) continue;
        for (let y = Math.min(HEIGHT - 2, baseY + 9); y > baseY; y--) {
          const idx = localIndex(cxp, y, czp);
          if (data[idx] === FROSTLEAF) {
            if (y + 1 < HEIGHT && data[localIndex(cxp, y + 1, czp)] === AIR) data[localIndex(cxp, y + 1, czp)] = SNOW;
            break;
          }
        }
      }
    }
  }

  generateChunk(cx, cz) {
    const data = new Uint16Array(CHUNK * HEIGHT * CHUNK);
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const x = cx * CHUNK + lx;
        const z = cz * CHUNK + lz;
        const h = this.heightAt(x, z);
        const beach = h <= SEA + 1;
        for (let y = 0; y < HEIGHT; y++) {
          data[localIndex(lx, y, lz)] = this.blockAt(x, y, z, h, beach);
        }
      }
    }

    if (this.dimension !== "lava" && this.dimension !== "fire" && this.dimension !== "dragon") {
      for (let lz = 3; lz < CHUNK - 3; lz++) {
        for (let lx = 3; lx < CHUNK - 3; lx++) {
          const x = cx * CHUNK + lx;
          const z = cz * CHUNK + lz;
          const h = this.heightAt(x, z);
          if (h <= SEA + 1) continue;
          const biome = this.biomeAt(x, z);
          const r = rand2(x, z, this.seed + 91);
          if (biome === "desert") {
            if (r > 0.992 && data[localIndex(lx, h, lz)] === SAND) this.plantCactus(data, lx, h + 1, lz, x, z);
            continue;
          }
          if (biome === "savanna") {
            if (r > 0.988) this.plantSavannaTree(data, lx, h + 1, lz, x, z);
            continue;
          }
          const snowy = this.dimension === "snow" || biome === "snow";
          const chance = snowy ? 0.985 : 0.975;
          if (r < chance) continue;
          this.plantTree(data, lx, h + 1, lz, snowy ? FROSTLEAF : LEAVES);
          if (biome === "snow") this.snowCapTree(data, lx, h + 1, lz);
        }
      }
    } else {
      for (let lz = 1; lz < CHUNK - 1; lz++) {
        for (let lx = 1; lx < CHUNK - 1; lx++) {
          const x = cx * CHUNK + lx;
          const z = cz * CHUNK + lz;
          const h = this.heightAt(x, z);
          if (h <= SEA + 2) continue;
          if (rand2(x, z, this.seed + 55) < 0.992) continue;
          const tall = 3 + ((lx + lz) % 3);
          for (let i = 1; i <= tall; i++) {
            const y = h + i;
            if (y < HEIGHT) data[localIndex(lx, y, lz)] = BASALT;
          }
        }
      }
    }

    if (this.dimension !== "dragon") this.plantGifts(data, cx, cz);
    if (this.dimension === "fire") this.decorateFire(data, cx, cz);
    if (this.dimension === "meadow") this.plantRuins(data, cx, cz);
    if (this.dimension === "meadow") this.plantVillages(data, cx, cz);
    if (this.dimension === "fire") this.plantDragonTower(data, cx, cz);
    if (this.dimension === "fire") this.plantFortresses(data, cx, cz);

    for (const [key, id] of this.edits) {
      const [x, y, z] = key.split(",").map(Number);
      if (worldToChunk(x) === cx && worldToChunk(z) === cz && y > 0 && y < HEIGHT) {
        data[localIndex(worldToLocal(x), y, worldToLocal(z))] = id;
      }
    }

    return data;
  }

  // Write a world-space block into this chunk's data if it belongs here.
  putLocal(data, cx, cz, x, y, z, id) {
    if (worldToChunk(x) !== cx || worldToChunk(z) !== cz) return;
    if (y <= 0 || y >= HEIGHT) return;
    data[localIndex(worldToLocal(x), y, worldToLocal(z))] = id;
  }

  decorateFire(data, cx, cz) {
    for (let lz = 1; lz < CHUNK - 1; lz++) {
      for (let lx = 1; lx < CHUNK - 1; lx++) {
        const x = cx * CHUNK + lx;
        const z = cz * CHUNK + lz;
        const h = this.heightAt(x, z);
        if (h <= SEA + 1) continue;
        if (rand2(x, z, this.seed + 377) > 0.985) data[localIndex(lx, h + 1, lz)] = GLOWSTONE;
        // small nightstone shards
        if (rand2(x, z, this.seed + 379) > 0.992) data[localIndex(lx, h + 1, lz)] = NIGHTSTONE;
      }
    }
  }

  // Ruined resonance gates: partly broken frames on the meadow surface, with a loot chest and nightstone nearby.
  ruinSpots(cx, cz) {
    const spots = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const rx = cx + dx;
        const rz = cz + dz;
        if (rand2(rx, rz, this.seed + 1201) < 0.93) continue;
        const x = rx * CHUNK + 4 + Math.floor(rand2(rx, rz, this.seed + 1202) * 6);
        const z = rz * CHUNK + 4 + Math.floor(rand2(rx, rz, this.seed + 1203) * 6);
        spots.push({ x, z, rx, rz });
      }
    }
    return spots;
  }

  plantRuins(data, cx, cz) {
    for (const spot of this.ruinSpots(cx, cz)) {
      const { x, z } = spot;
      const h = this.heightAt(x, z);
      if (h <= SEA + 1) continue;
      const base = h + 1;
      const w = 4;
      const hh = 5;
      // clear trees and leaves around the ruin so it and its chest are easy to see
      for (let dz = -2; dz <= 4; dz++) {
        for (let dx = -3; dx <= w + 2; dx++) {
          const top = Math.max(base, this.heightAt(x + dx, z + dz) + 1);
          for (let y = top; y <= top + 8; y++) {
            const id = this.localBlock(data, cx, cz, x + dx, y, z + dz);
            if (id === WOOD || id === LEAVES) this.putLocal(data, cx, cz, x + dx, y, z + dz, AIR);
          }
        }
      }
      for (let iy = 0; iy < hh; iy++) {
        for (let ix = 0; ix < w; ix++) {
          const edge = ix === 0 || iy === 0 || ix === w - 1 || iy === hh - 1;
          const bx = x + ix;
          const y = base + iy;
          if (!edge) {
            this.putLocal(data, cx, cz, bx, y, z, AIR);
            continue;
          }
          // break some frame blocks, more often on the top
          const r = rand2(bx * 7 + iy, z * 3 + ix, this.seed + 1204);
          const missing = iy === hh - 1 ? r < 0.6 : r < 0.25;
          if (missing && !(iy === 0)) this.putLocal(data, cx, cz, bx, y, z, AIR);
          else this.putLocal(data, cx, cz, bx, y, z, r > 0.85 ? NIGHTSTONE : PORTAL_FRAME);
        }
      }
      // light overgrowth on the very top only
      for (let ix = 0; ix < w; ix++) {
        if (rand2(x + ix, z, this.seed + 1205) > 0.7) this.putLocal(data, cx, cz, x + ix, base + hh, z, LEAVES);
      }
      // loot chest right beside the ruin, sitting on the ground there, plus a nightstone pile
      const chest = this.ruinChestSpot(x, z);
      const chestKey = `${chest.x},${chest.y},${chest.z}`;
      if (!this.openedGifts.has(chestKey)) {
        const below = this.heightAt(chest.x, chest.z);
        if (below < chest.y - 1) this.putLocal(data, cx, cz, chest.x, chest.y - 1, chest.z, below <= SEA ? SAND : GRASS);
        this.putLocal(data, cx, cz, chest.x, chest.y, chest.z, CHEST);
        this.putLocal(data, cx, cz, chest.x, chest.y + 1, chest.z, AIR);
        this.putLocal(data, cx, cz, chest.x, chest.y + 2, chest.z, AIR);
      }
      for (const [nx, nz, ny] of [[x - 2, z + 1, 0], [x - 2, z + 2, 0], [x - 2, z + 1, 1]]) {
        const gy = Math.max(base, this.heightAt(nx, nz) + 1);
        this.putLocal(data, cx, cz, nx, gy + ny, nz, NIGHTSTONE);
      }
    }
  }

  // The chest goes in front of the ruin (two blocks toward +z), on the ground of that column.
  ruinChestSpot(x, z) {
    const cxp = x + 2;
    const czp = z + 2;
    const g = this.heightAt(cxp, czp);
    return { x: cxp, y: Math.max(g, SEA) + 1, z: czp };
  }

  localBlock(data, cx, cz, x, y, z) {
    if (worldToChunk(x) !== cx || worldToChunk(z) !== cz) return -1;
    if (y <= 0 || y >= HEIGHT) return -1;
    return data[localIndex(worldToLocal(x), y, worldToLocal(z))];
  }


  // Villages: one possible village per 7x7 chunk cell, placed deterministically from the seed.
  villageInCell(gx, gz) {
    if (rand2(gx, gz, this.seed + 1601) < 0.42) return null;
    const span = 7 * CHUNK;
    const x = gx * span + 24 + Math.floor(rand2(gx, gz, this.seed + 1602) * 48);
    const z = gz * span + 24 + Math.floor(rand2(gx, gz, this.seed + 1603) * 48);
    if (Math.hypot(x, z) < 36) return null; // keep the spawn area clear
    const h = this.heightAt(x, z);
    if (h <= SEA + 1) return null;
    let lo = h, hi = h;
    for (const [dx, dz] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [0, 12], [12, 0], [-12, 0], [0, -12]]) {
      const hh = this.heightAt(x + dx, z + dz);
      lo = Math.min(lo, hh);
      hi = Math.max(hi, hh);
    }
    if (lo <= SEA + 1 || hi - lo > 7) return null;
    return { x, z, y: h, gx, gz };
  }

  villagesNear(cx, cz) {
    const out = [];
    const gx0 = Math.floor((cx * CHUNK) / (7 * CHUNK));
    const gz0 = Math.floor((cz * CHUNK) / (7 * CHUNK));
    for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) {
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
        const v = this.villageInCell(gx, gz);
        if (v) out.push(v);
      }
    }
    return out;
  }

  villageAt(x, z, radius = 17) {
    const gx0 = Math.floor(x / (7 * CHUNK));
    const gz0 = Math.floor(z / (7 * CHUNK));
    for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) {
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
        const v = this.villageInCell(gx, gz);
        if (v && Math.hypot(v.x - x, v.z - z) <= radius) return v;
      }
    }
    return null;
  }

  plantVillages(data, cx, cz) {
    for (const v of this.villagesNear(cx, cz)) {
      const x0 = cx * CHUNK, z0 = cz * CHUNK;
      if (v.x + 18 < x0 || v.x - 18 >= x0 + CHUNK || v.z + 18 < z0 || v.z - 18 >= z0 + CHUNK) continue;
      this.buildVillage(data, cx, cz, v);
    }
  }

  // Flatten a column to ground height g: fill below, clear above.
  flattenColumn(data, cx, cz, x, z, g, top = null) {
    if (top === null) top = this.biomeTop(this.biomeAt(x, z));
    for (let y = Math.max(1, g - 4); y < g; y++) {
      const id = this.localBlock(data, cx, cz, x, y, z);
      if (id === AIR || id === WATER || id === -1) this.putLocal(data, cx, cz, x, y, z, DIRT);
    }
    this.putLocal(data, cx, cz, x, g, z, top);
    for (let y = g + 1; y <= g + 9 && y < HEIGHT; y++) this.putLocal(data, cx, cz, x, y, z, AIR);
  }

  buildVillage(data, cx, cz, v) {
    const g = v.y;
    const R = 15;
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (Math.hypot(dx, dz) > R + 0.5) continue;
        this.flattenColumn(data, cx, cz, v.x + dx, v.z + dz, g);
      }
    }
    // paths from the well to each house
    const houses = [[-10, -9], [5, -10], [-9, 5], [5, 5]];
    for (const [hx, hz] of houses) {
      const tx = hx + 2, tz = hz + 5;
      let px = 0, pz = 0;
      while (px !== tx) { px += Math.sign(tx - px); this.putLocal(data, cx, cz, v.x + px, g, v.z + pz, COBBLE); }
      while (pz !== tz) { pz += Math.sign(tz - pz); this.putLocal(data, cx, cz, v.x + px, g, v.z + pz, COBBLE); }
    }
    // well
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const edge = Math.abs(dx) === 1 || Math.abs(dz) === 1;
        this.putLocal(data, cx, cz, v.x + dx, g, v.z + dz, edge ? COBBLE : WATER);
        if (edge && (dx === 0 || dz === 0)) this.putLocal(data, cx, cz, v.x + dx, g + 1, v.z + dz, COBBLE);
      }
    }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      this.putLocal(data, cx, cz, v.x + dx, g + 1, v.z + dz, WOOD);
      this.putLocal(data, cx, cz, v.x + dx, g + 2, v.z + dz, WOOD);
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.putLocal(data, cx, cz, v.x + dx, g + 3, v.z + dz, PLANKS);
    // houses
    for (const [hx, hz] of houses) this.buildHouse(data, cx, cz, v.x + hx, v.z + hz, g);
    // farm
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = 9; dx <= 13; dx++) {
        this.putLocal(data, cx, cz, v.x + dx, g, v.z + dz, dx === 11 ? WATER : DIRT);
      }
    }
    // farm crops: little leaf bushes on the soil
    for (let dz = 8; dz <= 13; dz++) {
      for (const dx of [9, 10, 12, 13]) {
        if ((dx + dz) % 2 === 0) this.putLocal(data, cx, cz, v.x + dx, g + 1, v.z + dz, LEAVES);
      }
    }
    // lamp posts
    for (const [dx, dz] of [[-3, 3], [3, -3]]) {
      this.putLocal(data, cx, cz, v.x + dx, g + 1, v.z + dz, WOOD);
      this.putLocal(data, cx, cz, v.x + dx, g + 2, v.z + dz, WOOD);
      this.putLocal(data, cx, cz, v.x + dx, g + 3, v.z + dz, GLOWSTONE);
    }
  }

  buildHouse(data, cx, cz, x, z, g) {
    const W = 5, D = 5, H = 4;
    for (let dz = 0; dz < D; dz++) {
      for (let dx = 0; dx < W; dx++) {
        this.putLocal(data, cx, cz, x + dx, g, z + dz, PLANKS);
        for (let iy = 1; iy < H; iy++) {
          const edge = dx === 0 || dz === 0 || dx === W - 1 || dz === D - 1;
          const corner = (dx === 0 || dx === W - 1) && (dz === 0 || dz === D - 1);
          let id = edge ? (corner ? WOOD : PLANKS) : AIR;
          const window = iy === 2 && edge && !corner && ((dx === 2) || (dz === 2));
          if (window) id = GLASS;
          const door = dz === D - 1 && dx === 2 && iy <= 2;
          if (door) id = AIR;
          this.putLocal(data, cx, cz, x + dx, g + iy, z + dz, id);
        }
      }
    }
    for (let dz = -1; dz <= D; dz++) for (let dx = -1; dx <= W; dx++) this.putLocal(data, cx, cz, x + dx, g + H, z + dz, WOOD);
    for (let dz = 0; dz < D; dz++) for (let dx = 0; dx < W; dx++) this.putLocal(data, cx, cz, x + dx, g + H + 1, z + dz, PLANKS);
    this.putLocal(data, cx, cz, x + 1, g + 1, z + 1, CRAFT_TABLE);
    this.putLocal(data, cx, cz, x + 3, g + 1, z + 1, GLOWSTONE);
  }

  dragonTowerSpot() {
    const x = 40 + Math.floor(rand2(1, 2, this.seed + 1400) * 30);
    const z = 40 + Math.floor(rand2(3, 4, this.seed + 1401) * 30);
    return { x, z };
  }

  plantDragonTower(data, cx, cz) {
    const { x, z } = this.dragonTowerSpot();
    if (Math.abs(worldToChunk(x) - cx) > 1 || Math.abs(worldToChunk(z) - cz) > 1) return;
    const h = Math.max(this.heightAt(x, z), SEA + 2);
    const base = h + 1;
    const R = 4;
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const edge = Math.max(Math.abs(dx), Math.abs(dz)) === R;
        for (let iy = -3; iy < 14; iy++) {
          const y = base + iy;
          if (iy < 0) {
            this.putLocal(data, cx, cz, x + dx, y, z + dz, REDROCK);
            continue;
          }
          if (edge) {
            const door = dz === R && Math.abs(dx) <= 1 && iy < 3;
            const window = iy > 4 && iy % 4 === 2 && (dx === 0 || dz === 0);
            this.putLocal(data, cx, cz, x + dx, y, z + dz, door || window ? AIR : BASALT);
          } else {
            this.putLocal(data, cx, cz, x + dx, y, z + dz, iy === 0 ? REDROCK : AIR);
          }
        }
        if (edge && (dx + dz) % 2 === 0) this.putLocal(data, cx, cz, x + dx, base + 14, z + dz, BASALT);
      }
    }
    // dragon gate inside the tower, facing the door
    const gx = x - 1;
    const gz = z;
    for (let iy = 0; iy < 5; iy++) {
      for (let ix = 0; ix < 4; ix++) {
        const edge = ix === 0 || iy === 0 || ix === 3 || iy === 4;
        this.putLocal(data, cx, cz, gx + ix, base + 1 + iy, gz, edge ? DRAGON_FRAME : DRAGON_PORTAL);
      }
    }
    this.putLocal(data, cx, cz, x + 2, base + 1, z + 2, GLOWSTONE);
    this.putLocal(data, cx, cz, x - 2, base + 1, z - 2, CHEST);
  }


  // Nether fortresses: only in עולם האש. One possible fortress per 6x6 chunk cell, built from dark bricks,
  // with a central hall, corridors and bridges reaching out over the lava.
  fortressInCell(gx, gz) {
    if (this.dimension !== "fire") return null;
    if (rand2(gx, gz, this.seed + 4001) < 0.3) return null;
    const span = 6 * CHUNK;
    const x = gx * span + 32 + Math.floor(rand2(gx, gz, this.seed + 4002) * 32);
    const z = gz * span + 32 + Math.floor(rand2(gx, gz, this.seed + 4003) * 32);
    const tower = this.dragonTowerSpot();
    if (Math.hypot(x - tower.x, z - tower.z) < 40) return null;
    const y = Math.max(30, Math.min(38, this.heightAt(x, z) + 8));
    return { x, z, y, gx, gz };
  }

  fortressesNear(cx, cz) {
    const out = [];
    const span = 6 * CHUNK;
    const gx0 = Math.floor((cx * CHUNK) / span);
    const gz0 = Math.floor((cz * CHUNK) / span);
    for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) {
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
        const f = this.fortressInCell(gx, gz);
        if (f) out.push(f);
      }
    }
    return out;
  }

  fortressAt(x, z, radius = 30) {
    if (this.dimension !== "fire") return null;
    const span = 6 * CHUNK;
    const gx0 = Math.floor(x / span);
    const gz0 = Math.floor(z / span);
    for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) {
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
        const f = this.fortressInCell(gx, gz);
        if (f && Math.hypot(f.x - x, f.z - z) <= radius) return f;
      }
    }
    return null;
  }

  plantFortresses(data, cx, cz) {
    for (const f of this.fortressesNear(cx, cz)) {
      const x0 = cx * CHUNK, z0 = cz * CHUNK;
      if (f.x + 32 < x0 || f.x - 32 >= x0 + CHUNK || f.z + 32 < z0 || f.z - 32 >= z0 + CHUNK) continue;
      this.buildFortress(data, cx, cz, f);
    }
  }

  fortPut(data, cx, cz, x, y, z, id) {
    // fortress blocks never replace bedrock, and chests already opened stay gone
    if (id === CHEST && this.openedGifts.has(x + "," + y + "," + z)) return;
    this.putLocal(data, cx, cz, x, y, z, id);
  }

  fortPillar(data, cx, cz, x, z, top) {
    for (let y = top; y >= 1; y--) {
      const id = this.localBlock(data, cx, cz, x, y, z);
      if (id !== AIR && id !== LAVA && id !== -1) break;
      if (id === -1) {
        // outside this chunk: still walk down using generated terrain height
        if (y <= this.heightAt(x, z)) break;
        continue;
      }
      this.putLocal(data, cx, cz, x, y, z, FORT_BRICK);
    }
  }

  buildFortress(data, cx, cz, f) {
    const B = FORT_BRICK;
    const y0 = f.y;
    const put = (x, y, z, id) => this.fortPut(data, cx, cz, f.x + x, y0 + y, f.z + z, id);
    // central hall: 11x11, 6 high, with arched windows
    for (let dz = -5; dz <= 5; dz++) {
      for (let dx = -5; dx <= 5; dx++) {
        put(dx, 0, dz, B);
        put(dx, 6, dz, B);
        const edge = Math.abs(dx) === 5 || Math.abs(dz) === 5;
        for (let iy = 1; iy <= 5; iy++) {
          let id = edge ? B : AIR;
          const corner = Math.abs(dx) === 5 && Math.abs(dz) === 5;
          if (edge && !corner && iy >= 2 && iy <= 3 && (dx + dz) % 2 === 0) id = AIR; // windows
          put(dx, iy, dz, id);
        }
      }
    }
    // battlements on the roof
    for (let d = -5; d <= 5; d++) {
      for (const [x, z] of [[d, -5], [d, 5], [-5, d], [5, d]]) if ((d + 5) % 2 === 0) put(x, 7, z, B);
    }
    // corner pillars down to the ground
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) this.fortPillar(data, cx, cz, f.x + dx, f.z + dz, y0 - 1);
    // treasure chest and glowing lights inside the hall
    put(0, 1, 0, CHEST);
    put(-3, 1, -3, GLOWSTONE);
    put(3, 1, 3, GLOWSTONE);
    // corridors / bridges in four directions, 3 wide, with low side walls
    const len = 24;
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 6; i <= len; i++) {
        for (let w = -1; w <= 1; w++) {
          const x = sx * i + (sx === 0 ? w : 0);
          const z = sz * i + (sz === 0 ? w : 0);
          put(x, 0, z, B);
          for (let iy = 1; iy <= 4; iy++) put(x, iy, z, AIR);
        }
        for (const w of [-2, 2]) {
          const x = sx * i + (sx === 0 ? w : 0);
          const z = sz * i + (sz === 0 ? w : 0);
          put(x, 0, z, B);
          put(x, 1, z, i % 3 === 0 ? B : AIR);
          for (let iy = 2; iy <= 4; iy++) put(x, iy, z, AIR);
        }
        if (i % 8 === 0) {
          for (const w of [-2, 2]) {
            const x = sx * i + (sx === 0 ? w : 0);
            const z = sz * i + (sz === 0 ? w : 0);
            this.fortPillar(data, cx, cz, f.x + x, f.z + z, y0 - 1);
          }
        }
        if (i % 7 === 3) {
          const x = sx * i + (sx === 0 ? 2 : 0);
          const z = sz * i + (sz === 0 ? 2 : 0);
          put(x, 2, z, FIRE);
        }
      }
      // small end room with a fire and a light
      const ex = sx * (len + 3);
      const ez = sz * (len + 3);
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          put(ex + dx, 0, ez + dz, B);
          const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
          for (let iy = 1; iy <= 4; iy++) put(ex + dx, iy, ez + dz, edge && iy < 4 ? B : AIR);
          put(ex + dx, 5, ez + dz, edge ? B : AIR);
        }
      }
      // doorway from the bridge into the end room
      const doorX = sx * (len + 1) + (sx === 0 ? 0 : 0);
      const doorZ = sz * (len + 1);
      void doorX; void doorZ;
      for (let k = len + 1; k <= len + 2; k++) {
        for (let w = -1; w <= 1; w++) {
          const x = sx * k + (sx === 0 ? w : 0);
          const z = sz * k + (sz === 0 ? w : 0);
          put(x, 0, z, B);
          put(x, 1, z, AIR);
          put(x, 2, z, AIR);
        }
      }
      for (let iy = 1; iy <= 3; iy++) {
        for (let w = -1; w <= 1; w++) {
          put(ex - sx * 3 + (sx === 0 ? w : 0), iy, ez - sz * 3 + (sz === 0 ? w : 0), AIR);
        }
      }
      put(ex, 1, ez, FIRE);
      put(ex + 2, 4, ez + 2, GLOWSTONE);
      for (const [dx, dz] of [[-3, -3], [3, 3]]) this.fortPillar(data, cx, cz, f.x + ex + dx, f.z + ez + dz, y0 - 1);
    }
    // openings from the hall to each corridor
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let w = -1; w <= 1; w++) {
        for (let iy = 1; iy <= 3; iy++) put(sx * 5 + (sx === 0 ? w : 0), iy, sz * 5 + (sz === 0 ? w : 0), AIR);
      }
    }
  }

  // Small veins of coal (most depths) and iron (deeper down) inside the rock.
  oreAt(x, y, z, h) {
    if (y < 2 || y > h - 3) return 0;
    const salt = this.dimension === "lava" ? 31 : this.dimension === "snow" ? 17 : 0;
    const coal = valueNoise3(x * 0.21 + 11, y * 0.23, z * 0.21 - 7, this.seed + 501 + salt);
    if (coal > 0.8) return COAL_ORE;
    if (y <= 16) {
      const iron = valueNoise3(x * 0.23 - 5, y * 0.25 + 3, z * 0.23 + 9, this.seed + 733 + salt);
      if (iron > 0.81) return IRON_ORE;
    }
    if (y <= 9 && this.dimension !== "fire") {
      const diamond = valueNoise3(x * 0.31 + 3, y * 0.33 - 2, z * 0.31 + 5, this.seed + 911 + salt);
      if (diamond > 0.845) return DIAMOND_ORE;
    }
    return 0;
  }

  blockAt(x, y, z, h, beach) {
    if (y === 0) return BEDROCK;
    const caveSeed = this.seed + (this.dimension === "lava" ? 70 : this.dimension === "snow" ? 40 : 7);
    if (this.dimension === "dragon") {
      if (h === 0 || y > h) return AIR;
      if (y === 0) return BEDROCK;
      return y > h - 4 ? SKYSTONE : STONE;
    }
    const biome = this.dimension === "meadow" ? this.biomeAt(x, z) : "plains";
    if (y > h) {
      if (y > SEA) return AIR;
      if (this.dimension === "snow" || biome === "snow") return y === SEA ? ICE : WATER;
      if (this.dimension === "lava" || this.dimension === "fire") return LAVA;
      return WATER;
    }
    if (this.dimension === "fire") {
      if (y === 0) return BEDROCK;
      if (y > h - 4) return REDROCK;
      const cave = valueNoise3(x * 0.08, y * 0.1, z * 0.08, this.seed + 130);
      return cave > 0.8 && y > 2 ? AIR : REDROCK;
    }
    if (this.dimension === "snow") {
      if (y === h) return beach ? ICE : SNOW;
      if (y > h - 3) return DIRT;
    } else if (this.dimension === "lava") {
      if (y === h) return beach ? ASH : REDROCK;
      if (y > h - 3) return ASH;
    } else if (biome === "snow") {
      if (y === h) return beach ? ICE : SNOW;
      if (y > h - 3) return DIRT;
    } else if (biome === "desert") {
      if (y >= h - 3) return SAND;
      if (y >= h - 6) return SANDSTONE;
    } else if (biome === "savanna") {
      if (y === h) return beach ? SAND : DRY_GRASS;
      if (y > h - 3) return beach ? SAND : DIRT;
    } else {
      if (y === h) return beach ? SAND : GRASS;
      if (y > h - 3) return beach ? SAND : DIRT;
    }
    const cave = valueNoise3(x * 0.08, y * 0.1, z * 0.08, caveSeed);
    const rock = this.dimension === "lava" ? BASALT : STONE;
    let id = cave > 0.78 && y > 2 && y < h - 2 ? AIR : rock;
    if (id === STONE && rand2(x, z + y * 13, this.seed + 3) > 0.97) id = COBBLE;
    if (id === STONE || id === BASALT) {
      const ore = this.oreAt(x, y, z, h);
      if (ore) id = ore;
    }
    return id;
  }

  plantGifts(data, cx, cz) {
    const rate = this.dimension === "meadow" ? 0.965 : 0.982;
    for (let lz = 1; lz < CHUNK - 1; lz++) {
      for (let lx = 1; lx < CHUNK - 1; lx++) {
        const x = cx * CHUNK + lx;
        const z = cz * CHUNK + lz;
        const h = this.heightAt(x, z);
        const giftY = h + 1;
        const giftKey = `${x},${giftY},${z}`;
        if (h > SEA + 1 && giftY < HEIGHT - 1 && !this.openedGifts.has(giftKey) && rand2(x, z, this.seed + 140) > rate) {
          const idx = localIndex(lx, giftY, lz);
          if (data[idx] === AIR) data[idx] = GIFT;
        }
        if (rand2(x, z, this.seed + 211) < 0.992) continue;
        for (let y = 4; y < h - 3; y++) {
          const key = `${x},${y},${z}`;
          if (this.openedGifts.has(key)) continue;
          const idx = localIndex(lx, y, lz);
          const below = localIndex(lx, y - 1, lz);
          if (data[idx] === AIR && data[below] !== AIR && isSolid(data[below])) {
            data[idx] = CHEST;
            break;
          }
        }
      }
    }
  }

  plantTree(data, lx, baseY, lz, leaf = LEAVES) {
    const trunk = 4 + ((lx + lz) % 3);
    for (let i = 0; i < trunk; i++) {
      const y = baseY + i;
      if (y >= HEIGHT) break;
      data[localIndex(lx, y, lz)] = WOOD;
    }
    const top = Math.min(HEIGHT - 2, baseY + trunk);
    for (let dy = -2; dy <= 2; dy++) {
      const y = top + dy;
      if (y < 1 || y >= HEIGHT) continue;
      const radius = dy >= 1 ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx === 0 && dz === 0 && dy < 1) continue;
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && dy !== 0) continue;
          const x = lx + dx;
          const z = lz + dz;
          if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK) continue;
          const idx = localIndex(x, y, z);
          if (data[idx] === AIR) data[idx] = leaf;
        }
      }
    }
  }

  ensureChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    if (this.chunks.has(key)) return this.chunks.get(key);
    const chunk = {
      cx,
      cz,
      data: this.generateChunk(cx, cz),
      dirty: true,
      meshes: [],
    };
    this.chunks.set(key, chunk);
    this.markDirty(cx - 1, cz);
    this.markDirty(cx + 1, cz);
    this.markDirty(cx, cz - 1);
    this.markDirty(cx, cz + 1);
    return chunk;
  }

  updateAround(px, pz) {
    const pcx = worldToChunk(Math.floor(px));
    const pcz = worldToChunk(Math.floor(pz));
    const r = this.renderDistance;
    const needed = new Set();
    for (let dz = -r - 1; dz <= r + 1; dz++) {
      for (let dx = -r - 1; dx <= r + 1; dx++) {
        this.ensureChunk(pcx + dx, pcz + dz);
      }
    }
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        needed.add(chunkKey(cx, cz));
        const chunk = this.chunks.get(chunkKey(cx, cz));
        if (chunk?.dirty) this.rebuildChunk(chunk);
      }
    }
    for (const [key, chunk] of this.chunks) {
      if (!needed.has(key) && Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz)) > r + 2) {
        this.disposeChunk(chunk);
        this.chunks.delete(key);
      }
    }
  }

  disposeChunk(chunk) {
    for (const mesh of chunk.meshes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    }
    chunk.meshes = [];
  }

  rebuildChunk(chunk) {
    this.disposeChunk(chunk);
    const buckets = {
      opaque: createBucket(),
      cutout: createBucket(),
      glass: createBucket(),
      water: createBucket(),
    };
    const photoBuckets = new Map();

    for (let y = 0; y < HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK; lz++) {
        for (let lx = 0; lx < CHUNK; lx++) {
          const id = chunk.data[localIndex(lx, y, lz)];
          if (id === AIR) continue;
          const wx = chunk.cx * CHUNK + lx;
          const wz = chunk.cz * CHUNK + lz;
          const def = BLOCKS[id];
          if (!def) continue;
          let bucket = def.liquid ? buckets.water : def.glass ? buckets.glass : def.cutout ? buckets.cutout : buckets.opaque;
          if (def.photo) {
            if (!photoBuckets.has(id)) photoBuckets.set(id, createBucket());
            bucket = photoBuckets.get(id);
          }
          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];
            const neighbor = this.getBlock(nx, ny, nz);
            if (!this.faceVisible(id, neighbor)) continue;
            if (def.photo) pushPhotoFace(bucket, wx, y, wz, face);
            else pushFace(bucket, wx, y, wz, face, tileFor(id, f), def.liquid && f === 2 ? 0.12 : 0, def.liquid ? null : this);
          }
        }
      }
    }

    this.addMesh(chunk, buckets.opaque, this.opaqueMat);
    this.addMesh(chunk, buckets.cutout, this.cutoutMat);
    this.addMesh(chunk, buckets.glass, this.glassMat);
    this.addMesh(chunk, buckets.water, this.waterMat);
    for (const [id, bucket] of photoBuckets) {
      const mat = this.photoMats.get(id);
      if (mat) this.addMesh(chunk, bucket, mat);
    }
    chunk.dirty = false;
  }

  faceVisible(id, neighbor) {
    if (neighbor === AIR) return true;
    if (isOpaque(neighbor)) return false;
    if (id === neighbor && (BLOCKS[id].liquid || BLOCKS[id].glass || BLOCKS[id].cutout)) return false;
    if (isLiquid(id) && isLiquid(neighbor)) return false;
    return true;
  }

  addMesh(chunk, bucket, material) {
    if (!bucket.indices.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(bucket.positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(bucket.normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(bucket.uvs, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(bucket.colors, 3));
    geo.setIndex(bucket.indices);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = true;
    this.scene.add(mesh);
    chunk.meshes.push(mesh);
  }

  findSpawn() {
    let fallback = null;
    for (let r = 0; r < 48; r++) {
      for (let z = -r; z <= r; z++) {
        for (let x = -r; x <= r; x++) {
          if (Math.max(Math.abs(x), Math.abs(z)) !== r) continue;
          const h = this.heightAt(x, z);
          if (h <= SEA + 1) continue;
          const y = h + 1;
          let open = isSolid(this.getBlock(x, h, z));
          for (let dy = 0; dy <= 3 && open; dy++) {
            const id = this.getBlock(x, y + dy, z);
            if (id !== AIR) open = false;
          }
          if (!open) continue;
          const flat =
            Math.abs(this.heightAt(x + 1, z) - h) <= 1 &&
            Math.abs(this.heightAt(x - 1, z) - h) <= 1 &&
            Math.abs(this.heightAt(x, z + 1) - h) <= 1 &&
            Math.abs(this.heightAt(x, z - 1) - h) <= 1;
          const spot = { x: x + 0.5, y: y + 0.01, z: z + 0.5 };
          if (flat) return spot;
          if (!fallback) fallback = spot;
        }
      }
    }
    return fallback || { x: 0.5, y: this.heightAt(0, 0) + 2, z: 0.5 };
  }

  serialize() {
    return {
      seed: this.seed,
      edits: [...this.edits.entries()],
    };
  }

  loadEdits(entries) {
    this.edits = new Map(entries || []);
  }

  loadOpened(entries) {
    this.openedGifts = new Set(entries || []);
  }
}

function pushPhotoFace(bucket, x, y, z, face) {
  const uvs = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const base = bucket.positions.length / 3;
  for (let i = 0; i < 4; i++) {
    const c = face.corners[i];
    bucket.positions.push(x + c[0], y + c[1], z + c[2]);
    bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
    bucket.uvs.push(uvs[i][0], uvs[i][1]);
    bucket.colors.push(face.shade, face.shade, face.shade);
  }
  bucket.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function createBucket() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

// Ambient occlusion: a corner darkens when blocks beside it (on the outer side of the face) are solid.
function cornerAO(world, x, y, z, face, corner) {
  const [dx, dy, dz] = face.dir;
  const bx = x + dx;
  const by = y + dy;
  const bz = z + dz;
  const axes = [0, 1, 2].filter((a) => face.dir[a] === 0);
  const offs = axes.map((a) => (corner[a] === 1 ? 1 : -1));
  const occ = (oa, ob) => {
    const p = [bx, by, bz];
    if (oa) p[axes[0]] += offs[0];
    if (ob) p[axes[1]] += offs[1];
    return isOpaque(world.getBlock(p[0], p[1], p[2])) ? 1 : 0;
  };
  const s1 = occ(true, false);
  const s2 = occ(false, true);
  const c = occ(true, true);
  const level = s1 && s2 ? 0 : 3 - (s1 + s2 + c);
  return [1, 0.82, 0.66, 0.52][3 - level];
}

function pushFace(bucket, x, y, z, face, tile, waterDrop, world = null) {
  const { u0, v0, u1, v1 } = tileUV(tile);
  const uvs = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
  const base = bucket.positions.length / 3;
  const ao = [];
  for (let i = 0; i < 4; i++) {
    const c = face.corners[i];
    const yy = c[1] === 1 ? y + 1 - waterDrop : y;
    bucket.positions.push(x + c[0], yy, z + c[2]);
    bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
    bucket.uvs.push(uvs[i][0], uvs[i][1]);
    const shade = world ? face.shade * cornerAO(world, x, y, z, face, c) : face.shade;
    ao.push(shade);
    bucket.colors.push(shade, shade, shade);
  }
  // Split the quad along the darker diagonal so the corner shading interpolates evenly.
  if (ao[0] + ao[2] < ao[1] + ao[3]) {
    bucket.indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  } else {
    bucket.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
