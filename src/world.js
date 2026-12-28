import * as THREE from "three";
import {
  AIR,
  BEDROCK,
  BLOCKS,
  CHUNK,
  COBBLE,
  DIRT,
  GRASS,
  HEIGHT,
  LEAVES,
  SAND,
  SEA,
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
  constructor(scene, atlasTexture, seed = 1337) {
    this.scene = scene;
    this.seed = seed;
    this.chunks = new Map();
    this.edits = new Map();
    this.atlas = atlasTexture;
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
    const n = fbm2(x * 0.018, z * 0.018, this.seed, 5);
    const ridge = fbm2(x * 0.045, z * 0.045, this.seed + 19, 3);
    const hills = Math.pow(n, 1.15);
    return Math.max(2, Math.min(HEIGHT - 8, Math.floor(8 + hills * 22 + ridge * 6)));
  }

  generateChunk(cx, cz) {
    const data = new Uint8Array(CHUNK * HEIGHT * CHUNK);
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const x = cx * CHUNK + lx;
        const z = cz * CHUNK + lz;
        const h = this.heightAt(x, z);
        const beach = h <= SEA + 1;
        for (let y = 0; y < HEIGHT; y++) {
          let id = AIR;
          if (y === 0) id = BEDROCK;
          else if (y > h) id = y <= SEA ? WATER : AIR;
          else if (y === h) id = beach ? SAND : GRASS;
          else if (y > h - 3) id = beach ? SAND : DIRT;
          else {
            const cave = valueNoise3(x * 0.08, y * 0.1, z * 0.08, this.seed + 7);
            id = cave > 0.78 && y > 2 && y < h - 2 ? AIR : STONE;
            if (id === STONE && rand2(x, z + y * 13, this.seed + 3) > 0.97) id = COBBLE;
          }
          data[localIndex(lx, y, lz)] = id;
        }
      }
    }

    for (let lz = 2; lz < CHUNK - 2; lz++) {
      for (let lx = 2; lx < CHUNK - 2; lx++) {
        const x = cx * CHUNK + lx;
        const z = cz * CHUNK + lz;
        const h = this.heightAt(x, z);
        if (h <= SEA + 1) continue;
        if (rand2(x, z, this.seed + 91) < 0.975) continue;
        this.plantTree(data, lx, h + 1, lz);
      }
    }

    for (const [key, id] of this.edits) {
      const [x, y, z] = key.split(",").map(Number);
      if (worldToChunk(x) === cx && worldToChunk(z) === cz && y > 0 && y < HEIGHT) {
        data[localIndex(worldToLocal(x), y, worldToLocal(z))] = id;
      }
    }

    return data;
  }

  plantTree(data, lx, baseY, lz) {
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
          if (data[idx] === AIR) data[idx] = LEAVES;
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

    for (let y = 0; y < HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK; lz++) {
        for (let lx = 0; lx < CHUNK; lx++) {
          const id = chunk.data[localIndex(lx, y, lz)];
          if (id === AIR) continue;
          const wx = chunk.cx * CHUNK + lx;
          const wz = chunk.cz * CHUNK + lz;
          const def = BLOCKS[id];
          const bucket = def.liquid ? buckets.water : def.glass ? buckets.glass : def.cutout ? buckets.cutout : buckets.opaque;
          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];
            const neighbor = this.getBlock(nx, ny, nz);
            if (!this.faceVisible(id, neighbor)) continue;
            pushFace(bucket, wx, y, wz, face, tileFor(id, f), def.liquid && f === 2 ? 0.12 : 0);
          }
        }
      }
    }

    this.addMesh(chunk, buckets.opaque, this.opaqueMat);
    this.addMesh(chunk, buckets.cutout, this.cutoutMat);
    this.addMesh(chunk, buckets.glass, this.glassMat);
    this.addMesh(chunk, buckets.water, this.waterMat);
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
}

function createBucket() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function pushFace(bucket, x, y, z, face, tile, waterDrop) {
  const { u0, v0, u1, v1 } = tileUV(tile);
  const uvs = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
  const base = bucket.positions.length / 3;
  for (let i = 0; i < 4; i++) {
    const c = face.corners[i];
    const yy = c[1] === 1 ? y + 1 - waterDrop : y;
    bucket.positions.push(x + c[0], yy, z + c[2]);
    bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
    bucket.uvs.push(uvs[i][0], uvs[i][1]);
    bucket.colors.push(face.shade, face.shade, face.shade);
  }
  bucket.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
