// Original blocky creatures for קובי דהן: passive animals, night monsters, and the dragon boss.
import * as THREE from "three";
import { AIR, HEIGHT, isSolid } from "./blocks.js";
import { FEATHER, MEAT, WOOL, BONE, ARROW, PORK_RAW, BEEF_RAW, MUTTON_RAW, CHICKEN_RAW, IRON_INGOT, SHADOW_PEARL, SIREN_SHARD, COAL_ORE } from "./items.js";

export const MOB_TYPES = {
  pig: { name: "חזירון", passive: true, hp: 8, w: 0.8, h: 0.9, speed: 1.4, drops: [[PORK_RAW, 1, 3]] },
  sheep: { name: "כבשון", passive: true, hp: 8, w: 0.8, h: 1.1, speed: 1.3, drops: [[WOOL, 1, 2], [MUTTON_RAW, 1, 2]] },
  cow: { name: "פרון", passive: true, hp: 10, w: 0.9, h: 1.3, speed: 1.2, drops: [[BEEF_RAW, 1, 3]] },
  chicken: { name: "תרנגולון", passive: true, hp: 4, w: 0.5, h: 0.7, speed: 1.6, drops: [[FEATHER, 1, 2], [CHICKEN_RAW, 1, 1]] },
  walker: { name: "הולך הלילה", hp: 20, w: 0.6, h: 1.9, speed: 2.2, damage: 3, drops: [[MEAT, 0, 1]] },
  boomer: { name: "מתפוצץ", hp: 16, w: 0.6, h: 1.7, speed: 2.4, damage: 0, drops: [] },
  archer: { name: "קשת העצמות", hp: 16, w: 0.6, h: 1.9, speed: 2.0, damage: 2, drops: [[BONE, 1, 2], [ARROW, 0, 2]] },
  shadow: { name: "צל גבוה", hp: 30, w: 0.6, h: 2.9, speed: 2.6, damage: 4, drops: [[SHADOW_PEARL, 1, 1]] },
  dragon: { name: "דרקון הסער", hp: 120, w: 4, h: 2, speed: 6, damage: 5, drops: [] },
  villager: { name: "כפרי", passive: true, friendly: true, hp: 20, w: 0.6, h: 1.9, speed: 1.1, drops: [] },
  golem: { name: "גולם הברזל", passive: true, friendly: true, hp: 60, w: 1.3, h: 2.7, speed: 1.5, damage: 8, drops: [[IRON_INGOT, 3, 5]] },
  ember: { name: "גחלון", hp: 14, w: 0.6, h: 1.4, speed: 2.3, damage: 3, fireproof: true, drops: [[COAL_ORE, 0, 1]] },
  hero: { name: "הירובריין", passive: true, friendly: true, legend: true, hp: 999, w: 0.6, h: 1.9, speed: 0, drops: [] },
  siren: { name: "רוס סירנה", hp: 26, w: 0.5, h: 3.6, speed: 2.9, damage: 4, drops: [[SIREN_SHARD, 1, 2]] },
  trader: { name: "ג'ון טלקס", passive: true, friendly: true, hp: 20, w: 0.6, h: 1.9, speed: 1.2, drops: [] },
};

function box(w, h, d, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  return mesh;
}

function part(group, w, h, d, color, x, y, z) {
  const m = box(w, h, d, color);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function eyes(group, y, z, spread, color = 0x111111, size = 0.1) {
  part(group, size, size, 0.04, color, -spread, y, z);
  part(group, size, size, 0.04, color, spread, y, z);
}

export function makeMobMesh(type) {
  const g = new THREE.Group();
  const legs = [];
  const leg = (x, y, z, w, h, color) => {
    const m = part(g, w, h, w, color, x, y + h / 2, z);
    // pivot at top
    m.geometry.translate(0, -h / 2, 0);
    m.position.y = y + h;
    legs.push(m);
    return m;
  };
  if (type === "pig") {
    part(g, 0.8, 0.55, 1.1, 0xf0a0b0, 0, 0.55, 0);
    part(g, 0.55, 0.5, 0.5, 0xf4aebc, 0, 0.75, -0.7);
    part(g, 0.3, 0.18, 0.1, 0xd8788c, 0, 0.68, -0.98);
    eyes(g, 0.85, -0.96, 0.15);
    for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) leg(x, 0, z, 0.22, 0.3, 0xe08a9a);
  } else if (type === "sheep") {
    part(g, 0.85, 0.75, 1.15, 0xf2f0ea, 0, 0.75, 0);
    part(g, 0.45, 0.45, 0.4, 0xd8c2a8, 0, 0.95, -0.72);
    eyes(g, 1.02, -0.93, 0.13);
    for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) leg(x, 0, z, 0.2, 0.4, 0xc8b098);
  } else if (type === "cow") {
    part(g, 0.9, 0.8, 1.3, 0x6b4630, 0, 0.85, 0);
    part(g, 0.4, 0.3, 0.05, 0xf2efe6, 0.26, 0.95, 0.2);
    part(g, 0.3, 0.25, 0.05, 0xf2efe6, -0.3, 0.7, -0.3);
    part(g, 0.5, 0.5, 0.45, 0x5a3a28, 0, 1.1, -0.82);
    part(g, 0.34, 0.18, 0.08, 0xd8b0a0, 0, 0.98, -1.06);
    part(g, 0.12, 0.18, 0.1, 0xeee6cc, -0.3, 1.38, -0.82);
    part(g, 0.12, 0.18, 0.1, 0xeee6cc, 0.3, 1.38, -0.82);
    eyes(g, 1.2, -1.05, 0.15);
    for (const [x, z] of [[-0.28, -0.42], [0.28, -0.42], [-0.28, 0.42], [0.28, 0.42]]) leg(x, 0, z, 0.22, 0.45, 0x4e3222);
  } else if (type === "chicken") {
    part(g, 0.4, 0.4, 0.55, 0xf6f2e8, 0, 0.45, 0);
    part(g, 0.28, 0.3, 0.28, 0xf6f2e8, 0, 0.78, -0.3);
    part(g, 0.1, 0.08, 0.14, 0xf0a830, 0, 0.74, -0.5);
    part(g, 0.08, 0.1, 0.12, 0xd8402c, 0, 0.96, -0.3);
    eyes(g, 0.84, -0.45, 0.09, 0x111111, 0.06);
    leg(-0.1, 0, 0, 0.06, 0.25, 0xf0a830);
    leg(0.1, 0, 0, 0.06, 0.25, 0xf0a830);
  } else if (type === "walker") {
    part(g, 0.6, 0.75, 0.32, 0x3f7a6a, 0, 1.12, 0);
    part(g, 0.5, 0.5, 0.5, 0x4f9a72, 0, 1.75, 0);
    eyes(g, 1.8, -0.26, 0.12, 0x101810);
    const a1 = part(g, 0.18, 0.18, 0.7, 0x4f9a72, -0.4, 1.35, -0.35);
    const a2 = part(g, 0.18, 0.18, 0.7, 0x4f9a72, 0.4, 1.35, -0.35);
    g.userData.arms = [a1, a2];
    leg(-0.15, 0, 0, 0.24, 0.75, 0x344a6a);
    leg(0.15, 0, 0, 0.24, 0.75, 0x344a6a);
  } else if (type === "boomer") {
    part(g, 0.6, 1.1, 0.4, 0x6ccf5a, 0, 0.85, 0);
    part(g, 0.5, 0.5, 0.5, 0x7adf66, 0, 1.62, 0);
    eyes(g, 1.68, -0.26, 0.12, 0x0a0a0a);
    part(g, 0.2, 0.12, 0.04, 0x0a0a0a, 0, 1.52, -0.26);
    for (const [x, z] of [[-0.18, -0.2], [0.18, -0.2], [-0.18, 0.2], [0.18, 0.2]]) leg(x, 0, z, 0.2, 0.3, 0x4aa83e);
  } else if (type === "archer") {
    part(g, 0.45, 0.75, 0.22, 0xd8d4c4, 0, 1.12, 0);
    part(g, 0.48, 0.48, 0.48, 0xe8e4d4, 0, 1.74, 0);
    eyes(g, 1.78, -0.25, 0.12, 0x222222);
    part(g, 0.14, 0.14, 0.7, 0xd8d4c4, -0.32, 1.35, -0.35);
    part(g, 0.14, 0.14, 0.7, 0xd8d4c4, 0.32, 1.35, -0.35);
    part(g, 0.06, 0.9, 0.06, 0x8a6232, 0.32, 1.35, -0.72);
    leg(-0.12, 0, 0, 0.16, 0.75, 0xc8c4b4);
    leg(0.12, 0, 0, 0.16, 0.75, 0xc8c4b4);
  } else if (type === "shadow") {
    part(g, 0.5, 1.3, 0.28, 0x14101c, 0, 1.95, 0);
    part(g, 0.46, 0.5, 0.46, 0x1a1424, 0, 2.85, 0);
    eyes(g, 2.88, -0.24, 0.12, 0xc070ff, 0.09);
    part(g, 0.14, 1.2, 0.14, 0x14101c, -0.34, 1.9, 0);
    part(g, 0.14, 1.2, 0.14, 0x14101c, 0.34, 1.9, 0);
    leg(-0.13, 0, 0, 0.16, 1.3, 0x100c18);
    leg(0.13, 0, 0, 0.16, 1.3, 0x100c18);
  } else if (type === "golem") {
    // גולם הברזל: big iron body, long heavy arms, a single brow and a vine or two
    const iron = 0xd8d4cc;
    const dark = 0xb4b0a8;
    part(g, 1.3, 1.1, 0.8, iron, 0, 1.75, 0);
    part(g, 0.5, 0.25, 0.1, 0x6a9a3a, 0.3, 1.95, -0.41);
    part(g, 0.2, 0.4, 0.1, 0x5a8a30, -0.4, 1.5, -0.41);
    part(g, 0.7, 0.6, 0.7, dark, 0, 2.6, -0.05);
    part(g, 0.16, 0.3, 0.16, dark, 0, 2.45, -0.45);
    eyes(g, 2.68, -0.41, 0.18, 0x3a2a1a, 0.1);
    part(g, 0.7, 0.1, 0.08, 0x6a6660, 0, 2.82, -0.41);
    const a1 = part(g, 0.36, 1.6, 0.4, dark, -0.86, 1.45, 0);
    const a2 = part(g, 0.36, 1.6, 0.4, dark, 0.86, 1.45, 0);
    a1.geometry.translate(0, -0.6, 0);
    a2.geometry.translate(0, -0.6, 0);
    a1.position.y = 2.05;
    a2.position.y = 2.05;
    g.userData.arms = [a1, a2];
    leg(-0.32, 0, 0, 0.42, 1.2, dark);
    leg(0.32, 0, 0, 0.42, 1.2, dark);
  } else if (type === "ember") {
    // גחלון: a small fire creature from the fortresses
    part(g, 0.6, 0.8, 0.45, 0xd8481a, 0, 0.75, 0);
    part(g, 0.5, 0.45, 0.45, 0xf07820, 0, 1.35, 0);
    part(g, 0.2, 0.35, 0.2, 0xffd060, 0, 1.72, 0);
    eyes(g, 1.4, -0.24, 0.12, 0xfff4b0, 0.1);
    part(g, 0.14, 0.5, 0.14, 0xf07820, -0.38, 0.85, 0);
    part(g, 0.14, 0.5, 0.14, 0xf07820, 0.38, 0.85, 0);
    leg(-0.15, 0, 0, 0.18, 0.35, 0x8a2a10);
    leg(0.15, 0, 0, 0.18, 0.35, 0x8a2a10);
  } else if (type === "hero") {
    // הירובריין: a quiet player-shaped figure with glowing white eyes
    part(g, 0.6, 0.72, 0.32, 0x2aa8b8, 0, 1.1, 0);
    part(g, 0.5, 0.5, 0.5, 0xc89878, 0, 1.72, 0);
    part(g, 0.54, 0.16, 0.54, 0x4a3020, 0, 1.98, 0);
    part(g, 0.54, 0.3, 0.06, 0x4a3020, 0, 1.82, 0.24);
    eyes(g, 1.74, -0.26, 0.12, 0xffffff, 0.11);
    part(g, 0.2, 0.72, 0.3, 0x2aa8b8, -0.41, 1.1, 0);
    part(g, 0.2, 0.72, 0.3, 0x2aa8b8, 0.41, 1.1, 0);
    leg(-0.15, 0, 0, 0.26, 0.74, 0x3a3a8a);
    leg(0.15, 0, 0, 0.26, 0.74, 0x3a3a8a);
  } else if (type === "siren") {
    // רוס סירנה: very tall and thin, with a siren-horn head
    const skin = 0xe8e4dc;
    part(g, 0.42, 1.3, 0.26, skin, 0, 2.25, 0);
    part(g, 0.34, 0.34, 0.34, skin, 0, 3.08, 0);
    // siren horn on top of the head, red with a dark rim
    part(g, 0.3, 0.22, 0.3, 0xc8202a, 0, 3.36, 0);
    part(g, 0.46, 0.16, 0.46, 0xe0303a, 0, 3.54, 0);
    part(g, 0.5, 0.05, 0.5, 0x401014, 0, 3.64, 0);
    eyes(g, 3.1, -0.18, 0.09, 0x202020, 0.07);
    const a1 = part(g, 0.1, 1.5, 0.1, skin, -0.28, 2.1, 0);
    const a2 = part(g, 0.1, 1.5, 0.1, skin, 0.28, 2.1, 0);
    g.userData.arms = [a1, a2];
    leg(-0.11, 0, 0, 0.12, 1.6, 0x3a3a44);
    leg(0.11, 0, 0, 0.12, 1.6, 0x3a3a44);
  } else if (type === "trader") {
    // ג'ון טלקס: a friendly wandering traveler with a backpack and a wide hat
    part(g, 0.6, 0.72, 0.34, 0x3f8a4a, 0, 1.08, 0);
    part(g, 0.62, 0.12, 0.36, 0x6b4a2a, 0, 0.78, 0);
    part(g, 0.5, 0.5, 0.5, 0xd8a878, 0, 1.68, 0);
    part(g, 0.8, 0.08, 0.8, 0xc8a050, 0, 1.95, 0);
    part(g, 0.46, 0.22, 0.46, 0xb89040, 0, 2.08, 0);
    eyes(g, 1.72, -0.26, 0.12, 0x2a4a8a);
    part(g, 0.3, 0.1, 0.06, 0x6b4a2a, 0, 1.56, -0.27);
    part(g, 0.46, 0.6, 0.26, 0x8a5a2a, 0, 1.15, 0.3);
    part(g, 0.5, 0.12, 0.3, 0xa8703a, 0, 1.48, 0.3);
    part(g, 0.18, 0.7, 0.3, 0x3f8a4a, -0.4, 1.08, 0);
    part(g, 0.18, 0.7, 0.3, 0x3f8a4a, 0.4, 1.08, 0);
    leg(-0.15, 0, 0, 0.24, 0.72, 0x4a3a2a);
    leg(0.15, 0, 0, 0.24, 0.72, 0x4a3a2a);
  }
  g.userData.legs = legs;
  return g;
}

export function makeVillagerMesh() {
  const g = new THREE.Group();
  const legs = [];
  const robe = 0x3f7fbf;
  part(g, 0.6, 0.75, 0.36, robe, 0, 1.05, 0);
  part(g, 0.66, 0.22, 0.42, 0x8a5a2a, 0, 0.72, 0);
  part(g, 0.5, 0.5, 0.5, 0xe0b48a, 0, 1.68, 0);
  part(g, 0.54, 0.14, 0.54, 0x6b4a2a, 0, 1.95, 0);
  part(g, 0.12, 0.16, 0.16, 0xd8a67c, 0, 1.64, -0.32);
  eyes(g, 1.74, -0.26, 0.12, 0x2a6a3a);
  part(g, 0.3, 0.3, 0.12, 0xc8b48a, -0.2, 1.62, 0.24);
  const arms = part(g, 0.7, 0.2, 0.24, robe, 0, 1.2, -0.26);
  void arms;
  for (const x of [-0.15, 0.15]) {
    const m = part(g, 0.22, 0.68, 0.24, 0x3a3a5a, x, 0.34, 0);
    m.geometry.translate(0, -0.34, 0);
    m.position.y = 0.68;
    legs.push(m);
  }
  g.userData.legs = legs;
  return g;
}

export function makeDragonMesh() {
  const g = new THREE.Group();
  const body = 0x6b3fa0;
  const belly = 0xc9a6f0;
  part(g, 2.2, 1.4, 4.2, body, 0, 0, 0);
  part(g, 1.6, 0.3, 3.6, belly, 0, -0.75, 0);
  part(g, 1.0, 0.9, 1.6, body, 0, 0.4, -2.7);
  part(g, 1.3, 1.0, 1.4, body, 0, 0.6, -4.0);
  part(g, 0.9, 0.5, 0.9, 0x7d52b5, 0, 0.35, -5.0);
  eyes(g, 0.85, -4.71, 0.4, 0xffe060, 0.22);
  part(g, 0.2, 0.6, 0.2, 0xd8d0c0, -0.4, 1.3, -3.8);
  part(g, 0.2, 0.6, 0.2, 0xd8d0c0, 0.4, 1.3, -3.8);
  const wingL = new THREE.Group();
  const wingR = new THREE.Group();
  part(wingL, 5, 0.15, 2.4, 0x8d63c4, -2.5, 0, 0.2);
  part(wingR, 5, 0.15, 2.4, 0x8d63c4, 2.5, 0, 0.2);
  wingL.position.set(-1.1, 0.6, -0.4);
  wingR.position.set(1.1, 0.6, -0.4);
  g.add(wingL, wingR);
  for (let i = 0; i < 5; i++) part(g, 0.6 - i * 0.1, 0.5 - i * 0.08, 1.2, body, 0, 0, 2.6 + i * 1.1);
  for (let i = 0; i < 6; i++) part(g, 0.25, 0.5, 0.5, 0x6a5a80, 0, 0.9, -1.8 + i * 0.8);
  g.userData.wings = [wingL, wingR];
  return g;
}

export function groundBelow(world, x, z, fromY) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const start = Math.min(HEIGHT - 2, Math.floor(fromY) + 2);
  for (let y = start; y >= 1; y--) {
    if (isSolid(world.getBlock(ix, y, iz))) return y + 1;
  }
  return null;
}

export function isOpen(world, x, y, z) {
  return !isSolid(world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)));
}

export function rollDrops(type) {
  const out = [];
  for (const [id, min, max] of MOB_TYPES[type].drops || []) {
    const n = min + Math.floor(Math.random() * (max - min + 1));
    if (n > 0) out.push([id, n]);
  }
  return out;
}

// Ray vs axis-aligned box. Returns distance or null.
export function rayBox(origin, dir, box, maxDist) {
  let tmin = 0;
  let tmax = maxDist;
  for (const axis of ["x", "y", "z"]) {
    const o = origin[axis];
    const d = dir[axis];
    const min = box["min" + axis.toUpperCase()];
    const max = box["max" + axis.toUpperCase()];
    if (Math.abs(d) < 1e-8) {
      if (o < min || o > max) return null;
    } else {
      let t1 = (min - o) / d;
      let t2 = (max - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

export { AIR };
