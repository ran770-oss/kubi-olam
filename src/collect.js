import * as THREE from "three";
import { AIR, HEIGHT, isSolid } from "./blocks.js";
import { rand2 } from "./noise.js";

export const CHARACTERS = [
  { id: "fox", name: "שועלון", body: 0xd4783a, face: 0xf2c08a, ear: 0x8a3e1c },
  { id: "frog", name: "צפרדעון", body: 0x4caf62, face: 0xd7f0a4, ear: 0x2f7a40 },
  { id: "robot", name: "רובוט פח", body: 0x8aa0b4, face: 0xd5e4f0, ear: 0x4d6274 },
  { id: "owl", name: "ינשופון", body: 0x8a6232, face: 0xf0e0b8, ear: 0x5a3c1c },
  { id: "cat", name: "חתולון", body: 0xe0b15a, face: 0xffe6b0, ear: 0xa8742c },
  { id: "hog", name: "קיפודון", body: 0x6e5340, face: 0xe8d2b0, ear: 0x3e2c22 },
  { id: "golem", name: "גולמון", body: 0x7d858f, face: 0xc5ced6, ear: 0x4e555c },
  { id: "pup", name: "כלבלב", body: 0xc48a4a, face: 0xf6e2c4, ear: 0x7a4e24 },
];

const RARITY = {
  common: { color: 0xf0c14a, value: 1 },
  rare: { color: 0x5ad0ff, value: 3 },
  legendary: { color: 0xe07cff, value: 8 },
};

export function tokenSpots(world, cx, cz) {
  const spots = [];
  const rareWorld = world.dimension !== "meadow";
  const tries = rareWorld ? 2 : 4;
  for (let i = 0; i < tries; i++) {
    const lx = 1 + Math.floor(rand2(cx * 17 + i, cz * 13, world.seed + 300) * (world.constructor.CHUNK || 14));
    const lz = 1 + Math.floor(rand2(cx * 11, cz * 19 + i, world.seed + 301) * 14);
    const x = cx * 16 + (lx % 14) + 1;
    const z = cz * 16 + (lz % 14) + 1;
    const h = world.heightAt(x, z);
    const roll = rand2(x, z + i * 9, world.seed + 302);
    if (rareWorld && roll < 0.45) continue;
    const cave = roll > 0.72;
    let y = h + 1;
    if (cave) {
      y = 4 + Math.floor(rand2(x, z, world.seed + 303) * Math.max(2, h - 8));
      if (world.getBlock(x, y, z) !== AIR || !isSolid(world.getBlock(x, y - 1, z))) continue;
    } else if (h < 3) {
      continue;
    }
    const rarityRoll = rand2(x + 3, z, world.seed + 304);
    const rarity = rarityRoll > 0.97 ? "legendary" : rarityRoll > 0.86 ? "rare" : "common";
    const key = `${world.dimension}:${x},${y},${z}`;
    spots.push({ key, x: x + 0.5, y: y + 0.35, z: z + 0.5, rarity });
  }
  return spots;
}

export function characterSpot(world, cx, cz) {
  if (rand2(cx, cz, world.seed + 808) < (world.dimension === "meadow" ? 0.93 : 0.97)) return null;
  const x = cx * 16 + 4 + Math.floor(rand2(cx, cz, world.seed + 809) * 8);
  const z = cz * 16 + 4 + Math.floor(rand2(cz, cx, world.seed + 810) * 8);
  const h = world.heightAt(x, z);
  if (h < 4) return null;
  const index = Math.floor(rand2(x, z, world.seed + 811) * CHARACTERS.length);
  return { id: CHARACTERS[index].id, x: x + 0.5, y: h + 1.1, z: z + 0.5, wild: true };
}

function faceTexture(character) {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = `#${character.face.toString(16).padStart(6, "0")}`;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#1b1b1b";
  ctx.fillRect(4, 5, 2, 3);
  ctx.fillRect(10, 5, 2, 3);
  ctx.fillRect(6, 11, 4, 1);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

export function makeCharacterMesh(character, photoCanvas) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.7, 0.7),
    new THREE.MeshLambertMaterial({ color: character?.body || 0xffffff }),
  );
  body.position.y = 0.45;
  group.add(body);
  const faceMat = photoCanvas
    ? new THREE.MeshLambertMaterial({ map: photoTexture(photoCanvas) })
    : new THREE.MeshLambertMaterial({ map: faceTexture(character) });
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.08), faceMat);
  face.position.set(0, 0.48, 0.36);
  group.add(face);
  if (character?.ear) {
    const earMat = new THREE.MeshLambertMaterial({ color: character.ear });
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.12), earMat);
    const right = left.clone();
    left.position.set(-0.22, 0.9, 0);
    right.position.set(0.22, 0.9, 0);
    group.add(left, right);
  }
  return group;
}

function photoTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeTokenMesh(rarity) {
  const color = RARITY[rarity].color;
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22),
    new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45 }),
  );
  return mesh;
}

export function tokenValue(rarity) {
  return RARITY[rarity].value;
}

export function wanderStep(actor, dt, world) {
  actor.timer -= dt;
  if (actor.timer <= 0) {
    actor.timer = 1.2 + Math.random() * 1.8;
    actor.yaw = Math.random() * Math.PI * 2;
    actor.walking = Math.random() > 0.35;
  }
  if (!actor.walking) return;
  const nx = actor.x + Math.sin(actor.yaw) * dt * 0.7;
  const nz = actor.z + Math.cos(actor.yaw) * dt * 0.7;
  const gy = groundY(world, nx, nz, actor.y);
  if (gy == null) {
    actor.walking = false;
    return;
  }
  actor.x = nx;
  actor.z = nz;
  actor.y = gy;
}

function groundY(world, x, z, fromY) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const start = Math.min(HEIGHT - 2, Math.floor(fromY) + 2);
  for (let y = start; y >= 1; y--) {
    if (isSolid(world.getBlock(ix, y, iz)) && world.getBlock(ix, y + 1, iz) === AIR) return y + 1.01;
  }
  return null;
}

export function beep(freq = 660) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    osc.onended = () => ctx.close();
  } catch {
    // Audio is optional.
  }
}

export function burst(scene, x, y, z, color) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 12; i++) {
    positions.push(x, y, z);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.12 }));
  scene.add(points);
  const velocities = Array.from({ length: 12 }, () => [
    (Math.random() - 0.5) * 2,
    Math.random() * 2,
    (Math.random() - 0.5) * 2,
  ]);
  const start = performance.now();
  function tick(now) {
    const t = (now - start) / 1000;
    const attr = points.geometry.getAttribute("position");
    for (let i = 0; i < 12; i++) {
      attr.setXYZ(i, x + velocities[i][0] * t, y + velocities[i][1] * t - t * t, z + velocities[i][2] * t);
    }
    attr.needsUpdate = true;
    if (t < 0.45) requestAnimationFrame(tick);
    else {
      scene.remove(points);
      points.geometry.dispose();
      points.material.dispose();
    }
  }
  requestAnimationFrame(tick);
}
