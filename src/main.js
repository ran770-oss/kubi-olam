import * as THREE from "three";
import {
  AIR,
  BEDROCK,
  BLOCKS,
  CHEST,
  GIFT,
  GLASS,
  HOTBAR,
  ICE,
  KEY,
  LAVA,
  PLACEABLE,
  PORTAL,
  PORTAL_FRAME,
  REDROCK,
  CRAFT_TABLE,
  FURNACE,
  FIRE,
  WATER,
  isSolid,
  tileFor,
} from "./blocks.js";
import {
  DIAMOND,
  MEAT,
  HOTBAR_SIZE,
  WOOL,
  FEATHER,
  BONE,
  ARROW,
  BUCKET,
  DRAGON_EGG,
  IRON_INGOT,
  SHADOW_PEARL,
  SIREN_SHARD,
  PORK_COOKED,
  BEEF_COOKED,
  PICK_IRON,
  SWORD_IRON,
  INV_SIZE,
  ITEMS,
  RECIPES,
  addItem,
  consumeCraft,
  countItem,
  dropFor,
  isPhoto,
  isPlaceableItem,
  isTool,
  itemName,
  makeStack,
  matchRecipe,
  maxDurability,
  miningInfo,
  normalizeInventory,
  removeItem,
  stackLimit,
  wearTool,
} from "./items.js";
import {
  CHARACTERS,
  beep,
  burst,
  characterSpot,
  makeCharacterMesh,
  makeTokenMesh,
  tokenSpots,
  tokenValue,
  wanderStep,
} from "./collect.js";
import { Player, raycast } from "./player.js";
import { loadPhotoBlocks } from "./photos.js";
import { buildNightPortal, buildReturnPortal, fillDragonPortal, fillPortal, findDragonFrame, findFrame, portalAt } from "./portals.js";
import { MOB_TYPES, groundBelow, makeDragonMesh, makeMobMesh, makeVillagerMesh, rayBox, rollDrops } from "./mobs.js";
import { DRAGON_FRAME, DRAGON_PORTAL, NIGHTSTONE, GLOWSTONE } from "./blocks.js";
import { clearWorld, loadWorld, saveWorld } from "./save.js";
import { createAtlasCanvas, drawHotbarIcon } from "./textures.js";
import { World } from "./world.js";

const WORLD_INFO = {
  meadow: { name: "עולם הדשא", next: "snow" },
  snow: { name: "עולם השלג", next: "lava" },
  lava: { name: "עולם הלבה", next: "meadow" },
  fire: { name: "עולם האש", next: "meadow" },
  dragon: { name: "עולם הדרקון", next: "fire" },
};

const canvas = document.getElementById("game");
const startEl = document.getElementById("start");
const pauseEl = document.getElementById("pause");
const hudEl = document.getElementById("hud");
const hotbarEl = document.getElementById("hotbar");
const statusEl = document.getElementById("status");
const crosshairEl = document.getElementById("crosshair");
const touchEl = document.getElementById("touch");
const touchFlyEl = document.getElementById("touch-fly");
const flyBtn = document.getElementById("btn-fly");
const continueBtn = document.getElementById("btn-continue");

const keys = new Set();
const input = { x: 0, z: 0, jump: false, fly: false, ascend: false, descend: false, highJump: false };
const look = { dragging: false, lastX: 0, lastY: 0 };
const stick = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };

let renderer;
let scene;
let camera;
let world;
let player;
let highlight;
let sun;
let hemi;
let ambient;
let selected = 0;
let playing = false;
let paused = false;
let pointerLocked = false;
let hadPointerLock = false;
let lastTime = 0;
let dayTime = 0.22;
let saveTimer = 0;
let savedSnapshot = null;
let touchMode = false;
let breakHeld = false;
let placeHeld = false;
let pendingBreak = false;
let pendingPlace = false;
let pendingHighJump = false;
let actionCooldown = 0;
let lastSpaceTap = 0;
let ascendTouch = false;
let descendTouch = false;
let inv = normalizeInventory(null);
let mineTarget = null;
let mineProgress = 0;
let mineStage = -1;
let crackMesh = null;
let crackTextures = [];
let placeLatch = false;
let craftSize = 2;
let craftGrid = new Array(9).fill(null);
let cursorStack = null;
let photos = [];
let saveState = null;
let currentWorldId = "meadow";
let portalCooldown = 0;
let tokenMeshes = [];
let characterActors = [];
let overlay = null;
let placingCharacter = null;
let toastTimer = 0;
let lastCollectChunk = "";

function isTouchDevice() {
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function heldStack() {
  return inv[selected] || null;
}

function setupHotbar() {
  hotbarEl.innerHTML = "";
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot" + (i === selected ? " active" : "");
    const img = document.createElement("img");
    img.alt = "";
    const num = document.createElement("span");
    num.textContent = String(i + 1);
    const count = document.createElement("b");
    count.className = "count";
    const dur = document.createElement("i");
    dur.className = "dur";
    btn.append(img, num, count, dur);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectSlot(i);
    });
    hotbarEl.append(btn);
  }
  refreshHotbar();
}

function refreshHotbar() {
  [...hotbarEl.children].forEach((btn, i) => {
    const stack = inv[i];
    const img = btn.querySelector("img");
    const count = btn.querySelector(".count");
    const dur = btn.querySelector(".dur");
    btn.classList.toggle("active", i === selected);
    btn.classList.toggle("empty", !stack);
    if (!stack) {
      img.hidden = true;
      count.textContent = "";
      dur.hidden = true;
      btn.title = "";
      return;
    }
    img.hidden = false;
    img.src = iconFor(stack.id);
    img.alt = itemName(stack.id);
    btn.title = itemName(stack.id);
    count.textContent = isPhoto(stack.id) ? "∞" : stack.n > 1 ? String(stack.n) : "";
    if (isTool(stack.id)) {
      const ratio = Math.max(0, Math.min(1, (stack.d ?? maxDurability(stack.id)) / maxDurability(stack.id)));
      dur.hidden = false;
      dur.style.width = `${Math.round(ratio * 100)}%`;
      dur.style.background = ratio > 0.5 ? "#5fbf62" : ratio > 0.2 ? "#e0b15a" : "#d9534f";
    } else {
      dur.hidden = true;
    }
  });
}

function selectSlot(i) {
  selected = (i + HOTBAR_SIZE) % HOTBAR_SIZE;
  [...hotbarEl.children].forEach((el, idx) => el.classList.toggle("active", idx === selected));
  refreshStatus();
}

const itemIconCache = new Map();

function iconFor(id) {
  const photo = photos.find((item) => item.id === id);
  if (photo) return photo.icon;
  if (id === KEY) return keyIcon();
  if (ITEMS[id]) return itemIcon(id);
  return drawHotbarIcon(tileFor(id, 2), tileFor(id, 0));
}

function itemIcon(id) {
  if (itemIconCache.has(id)) return itemIconCache.get(id);
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  const def = ITEMS[id];
  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * 2, y * 2, w * 2, h * 2);
  };
  if (def.kind === "gem") {
    const rows = [[6, 4], [4, 8], [3, 10], [4, 8], [5, 6], [6, 4], [7, 2]];
    rows.forEach(([x, w], i) => px(x, 4 + i, w, 1, i < 2 ? "#b8fbff" : i < 5 ? "#4fd6e2" : "#2aa8b8"));
    px(6, 5, 2, 1, "#ffffff");
  } else if (def.kind === "food") {
    const meatColor = def.tint || "#b5563a";
    for (let y = 4; y < 12; y++) for (let x = 3; x < 12; x++) if ((x - 7) ** 2 / 20 + (y - 8) ** 2 / 14 < 1) px(x, y, 1, 1, meatColor);
    px(11, 10, 3, 2, "#f0e6d2");
    px(13, 11, 2, 2, "#f0e6d2");
    px(5, 6, 2, 1, "#d8806a");
  } else if (def.kind === "trophy") {
    for (let y = 2; y < 14; y++) for (let x = 4; x < 12; x++) if ((x - 8) ** 2 / 14 + (y - 8.5) ** 2 / 34 < 1) px(x, y, 1, 1, (x + y) % 3 === 0 ? "#3a2a5a" : "#5a3f86");
    px(6, 5, 2, 2, "#9dff7a");
  } else if (def.kind === "ingot") {
    px(3, 8, 10, 4, "#c8ccd2"); px(4, 6, 8, 2, "#e6e9ed"); px(3, 12, 10, 1, "#8a8f96"); px(5, 7, 3, 1, "#ffffff");
  } else if (def.kind === "pearl") {
    for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if ((x - 8) ** 2 + (y - 8) ** 2 < 24) px(x, y, 1, 1, (x + y) % 4 === 0 ? "#1f6a5a" : "#2f9a80");
    px(6, 5, 2, 2, "#b8ffe8");
  } else if (def.kind === "shard") {
    for (let i = 0; i < 9; i++) px(4 + Math.floor(i / 2), 12 - i, 3, 1, i % 2 ? "#e0303a" : "#f0606a");
    px(6, 5, 1, 3, "#ffffff");
  } else if (id === WOOL) {
    for (let y = 4; y < 12; y++) for (let x = 3; x < 13; x++) px(x, y, 1, 1, (x * 3 + y) % 4 === 0 ? "#d8d8d8" : "#f4f4f4");
  } else if (id === FEATHER) {
    for (let i = 0; i < 10; i++) { px(4 + i, 12 - i, 1, 1, "#ffffff"); px(5 + i, 12 - i, 1, 1, "#dfe6ee"); }
  } else if (id === BONE) {
    px(4, 10, 8, 2, "#efe8d0"); px(3, 9, 2, 2, "#efe8d0"); px(3, 11, 2, 2, "#efe8d0"); px(11, 9, 2, 2, "#efe8d0"); px(11, 11, 2, 2, "#efe8d0");
  } else if (id === BUCKET) {
    px(4, 5, 8, 8, "#9aa2ab");
    px(5, 6, 6, 6, "#3a86d8");
    px(3, 4, 10, 1, "#c8ced6");
  } else if (id === ARROW) {
    for (let i = 0; i < 10; i++) px(3 + i, 12 - i, 1, 1, "#9a6840");
    px(12, 2, 2, 2, "#c8ced6"); px(3, 11, 2, 1, "#ffffff");
  } else if (def.kind === "material") {
    // stick
    for (let i = 0; i < 11; i++) {
      px(3 + i, 12 - i, 1, 1, i % 3 === 0 ? "#6e4526" : "#9a6840");
      px(4 + i, 12 - i, 1, 1, "#b98a4a");
    }
  } else if (def.icon.shape === "pick") {
    for (let i = 0; i < 10; i++) {
      px(3 + i, 13 - i, 1, 1, "#7a5230");
      px(4 + i, 13 - i, 1, 1, "#9a6840");
    }
    const c = def.icon.color;
    for (let i = 0; i < 9; i++) {
      const y = 1 + Math.round(Math.abs(i - 4) * 0.7);
      px(4 + i, y, 1, 2, c);
    }
    px(3, 4, 1, 2, c);
    px(13, 4, 1, 2, c);
  } else if (def.icon.shape === "sword") {
    const c = def.icon.color;
    for (let i = 0; i < 9; i++) {
      px(11 - i, 2 + i, 1, 1, c);
      px(12 - i, 2 + i, 1, 1, "#ffffff");
    }
    for (let i = 0; i < 5; i++) px(3 + i, 8 + i, 1, 1, "#5a3a1c");
    px(2, 9, 4, 1, "#d7c27a");
    px(5, 12, 1, 4, "#d7c27a");
  }
  const url = canvas.toDataURL();
  itemIconCache.set(id, url);
  return url;
}

function keyIcon() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d7c27a";
  ctx.fillRect(6, 12, 18, 6);
  ctx.fillRect(18, 8, 8, 14);
  ctx.fillStyle = "#1b3a4b";
  ctx.fillRect(21, 12, 3, 3);
  return canvas.toDataURL();
}

function refreshStatus() {
  const held = heldStack();
  const name = held ? itemName(held.id) + (isTool(held.id) ? ` (${held.d}/${maxDurability(held.id)})` : "") : "יד ריקה";
  const worldName = WORLD_INFO[currentWorldId]?.name || "";
  const fly = player?.flying ? " · תעופה" : "";
  statusEl.textContent = `${worldName} · ${name}${fly}`;
  const tokenEl = document.getElementById("token-count");
  if (tokenEl) tokenEl.textContent = `טוקנים: ${saveState?.tokens || 0}`;
}

function syncFlightUi() {
  const flying = !!player?.flying;
  if (touchFlyEl) touchFlyEl.hidden = !flying || !touchMode;
  if (flyBtn) {
    flyBtn.classList.toggle("active", flying);
    flyBtn.setAttribute("aria-pressed", flying ? "true" : "false");
  }
  refreshStatus();
}

function setFlying(on) {
  if (!player) return;
  player.flying = !!on;
  player.vy = 0;
  input.fly = player.flying;
  syncFlightUi();
}

function toggleFlight() {
  if (!playing || paused || !player) return;
  setFlying(!player.flying);
}

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x87b7d8, 28, 78);
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 180);

  hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6a5a3a, 0.85);
  ambient = new THREE.AmbientLight(0xffffff, 0.18);
  sun = new THREE.DirectionalLight(0xfff1d0, 1.05);
  scene.add(hemi, ambient, sun);

  const atlas = createAtlasCanvas();
  const texture = new THREE.CanvasTexture(atlas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01));
  highlight = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xfff4c2 }));
  highlight.visible = false;
  scene.add(highlight);
  setupCracks();

  return texture;
}

function applyDayNight(dt) {
  dayTime = (dayTime + dt / 180) % 1;
  const angle = dayTime * Math.PI * 2;
  const sunY = Math.sin(angle);
  const sunX = Math.cos(angle);
  sun.position.set(sunX * 60, Math.max(8, sunY * 70), 24);
  const day = THREE.MathUtils.clamp(sunY * 0.7 + 0.35, 0.08, 1);
  let sky = new THREE.Color().setHSL(0.58, 0.45, 0.18 + day * 0.42);
  if (currentWorldId === "snow") sky = new THREE.Color().setHSL(0.55, 0.25, 0.55 + day * 0.25);
  if (currentWorldId === "lava") sky = new THREE.Color().setHSL(0.02, 0.55, 0.08 + day * 0.12);
  if (currentWorldId === "fire") sky = new THREE.Color(0x3a0c0c);
  if (currentWorldId === "dragon") sky = new THREE.Color(0x070512);
  if (currentWorldId === "meadow" && sunY < 0.15) sky.lerp(new THREE.Color(0xf0a36a), THREE.MathUtils.clamp(0.15 - sunY, 0, 0.35));
  if (sunY < -0.05 && currentWorldId !== "lava" && currentWorldId !== "fire" && currentWorldId !== "dragon") sky.set(currentWorldId === "snow" ? 0x152033 : 0x0b1424);
  if (currentWorldId === "fire") sky = new THREE.Color(0x5a1612);
  if (currentWorldId === "dragon") sky = new THREE.Color(0x120c24);
  scene.background = sky;
  scene.fog.color.copy(sky);
  const dim = currentWorldId === "fire" || currentWorldId === "dragon";
  sun.intensity = currentWorldId === "lava" ? 0.35 + day * 0.4 : dim ? 0.55 : 0.15 + day * 0.95;
  hemi.intensity = dim ? 0.7 : 0.25 + day * 0.7;
  ambient.intensity = currentWorldId === "lava" ? 0.22 : dim ? 0.28 : 0.08 + day * 0.16;
}

async function startGame({ fresh }) {
  if (!renderer) initThree();
  playing = true;
  paused = false;
  startEl.hidden = true;
  pauseEl.hidden = true;
  hudEl.hidden = false;
  crosshairEl.hidden = false;
  touchMode = isTouchDevice();
  touchEl.hidden = !touchMode;
  const hudMenu = document.getElementById("hud-menu");
  if (hudMenu) hudMenu.hidden = touchMode;
  lastCollectChunk = "";
  portalCooldown = 0;

  clearActors();
  disposeWorld();

  if (fresh) {
    await clearWorld();
    savedSnapshot = null;
    saveState = freshState((Math.random() * 1e9) | 0);
  } else {
    saveState = migrateSave(savedSnapshot || (await loadWorld()) || freshState((Math.random() * 1e9) | 0));
  }

  currentWorldId = saveState.currentWorld || "meadow";
  inv = normalizeInventory(saveState.inv);
  selected = Math.max(0, Math.min(HOTBAR_SIZE - 1, saveState.selected || 0));
  craftGrid = new Array(9).fill(null);
  cursorStack = null;
  resetMining();
  setupHotbar();
  if (saveState.migratedToSurvival) {
    saveState.migratedToSurvival = false;
    setTimeout(() => showToast("מצב הישרדות: חוצבים בלוקים כדי לאסוף אותם, ויוצרים כלים במלאי (E)"), 800);
  }
  loadDimension(currentWorldId);
  const savedPlayer = saveState.player;
  world.updateAround(savedPlayer?.x || 0, savedPlayer?.z || 0);
  const spawn = world.findSpawn();
  player = new Player(savedPlayer?.world === currentWorldId || !savedPlayer?.world ? savedPlayer || spawn : spawn);
  if (savedPlayer) {
    player.yaw = savedPlayer.yaw || 0;
    player.pitch = savedPlayer.pitch || 0;
  }
  world.updateAround(player.x, player.z);
  setFlying(false);
  selectSlot(selected);
  refreshCollectibles();
  lastTime = performance.now();
  if (!touchMode) canvas.requestPointerLock?.();
  requestAnimationFrame(loop);
}

function freshState(seed) {
  return {
    version: 2,
    seed,
    currentWorld: "meadow",
    worlds: {},
    player: null,
    tokens: 0,
    characters: [],
    frames: 16,
    keys: 1,
    hotbar: HOTBAR.slice(),
    selected: 0,
    inv: normalizeInventory(null),
  };
}

// Old saves had an unlimited creative hotbar. Keep those block types as stacks of 64,
// and turn saved portal frames into inventory stacks, so nothing is lost.
function migrateInventory(state, hadInventory = Array.isArray(state.inv)) {
  if (hadInventory) {
    state.inv = normalizeInventory(state.inv);
    return;
  }
  const next = normalizeInventory(null);
  const oldBar = Array.isArray(state.hotbar) && state.hotbar.length ? state.hotbar : HOTBAR;
  oldBar.slice(0, HOTBAR_SIZE).forEach((id, i) => {
    if (BLOCKS[id]?.placeable) next[i] = makeStack(id, 64);
  });
  const frames = Math.max(0, Math.floor(state.frames || 0));
  if (frames > 0) addItem(next, PORTAL_FRAME, frames);
  state.inv = next;
  state.migratedToSurvival = true;
}

function migrateSave(saved) {
  if (saved?.version === 2) {
    saved.worlds ||= {};
    saved.characters ||= [];
    saved.tokens ||= 0;
    saved.frames ??= 16;
    saved.keys ??= 1;
    migrateInventory(saved);
    return saved;
  }
  const state = freshState(saved?.seed || ((Math.random() * 1e9) | 0));
  migrateInventory(state, Array.isArray(saved?.inv));
  if (!saved?.seed) state.migratedToSurvival = false;
  if (saved?.seed) {
    state.worlds.meadow = { edits: saved.edits || [], takenTokens: [], openedGifts: [], placed: [], portals: [] };
    state.player = saved.player ? { ...saved.player, world: "meadow" } : null;
  }
  return state;
}

function worldSlice(id) {
  saveState.worlds[id] ||= { edits: [], takenTokens: [], openedGifts: [], placed: [], portals: [] };
  return saveState.worlds[id];
}

function disposeWorld() {
  if (!world) return;
  for (const chunk of world.chunks.values()) world.disposeChunk(chunk);
  world.chunks.clear();
}

function loadDimension(id) {
  currentWorldId = id;
  if (typeof clearMobs === "function") clearMobs();
  const atlas = createAtlasCanvas();
  const texture = new THREE.CanvasTexture(atlas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  world = new World(scene, texture, saveState.seed, id, photos);
  const slice = worldSlice(id);
  world.loadEdits(slice.edits);
  world.loadOpened(slice.openedGifts);
}

function stashWorld() {
  if (!world || !saveState) return;
  const slice = worldSlice(currentWorldId);
  slice.edits = [...world.edits.entries()];
  slice.openedGifts = [...world.openedGifts];
  slice.placed = characterActors.filter((actor) => !actor.wild).map((actor) => ({ id: actor.id, x: actor.x, y: actor.y, z: actor.z }));
  saveState.currentWorld = currentWorldId;
  saveState.inv = inv.map((s) => (s ? { ...s } : null));
  saveState.frames = countItem(inv, PORTAL_FRAME);
  saveState.selected = selected;
  if (player) saveState.player = { world: currentWorldId, x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch };
}

function currentSave() {
  stashWorld();
  return saveState;
}

async function persist() {
  if (!world || !player) return;
  savedSnapshot = currentSave();
  await saveWorld(savedSnapshot);
}

function loop(now) {
  if (!playing) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000 || 0.016));
  lastTime = now;
  if (playing && overlay === "furnace") updateFurnaces(dt);
  if (!paused) {
    applyDayNight(dt);
    updateFurnaces(dt);
    updateInput();
    player.update(dt, input, world);
    world.updateAround(player.x, player.z);
    updateCamera();
    updateTarget(dt);
    updateCollectibles(dt);
    updateMobs(dt);
    maybeTravel(dt);
    const chunkKey = `${Math.floor(player.x / 16)},${Math.floor(player.z / 16)},${currentWorldId}`;
    if (chunkKey !== lastCollectChunk) {
      lastCollectChunk = chunkKey;
      refreshCollectibles();
    }
    saveTimer += dt;
    if (saveTimer > 4) {
      saveTimer = 0;
      persist();
    }
  }
  syncInventoryButton();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

function updateInput() {
  let x = 0;
  let z = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) z += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) z -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  if (stick.active) {
    x += stick.dx;
    z += -stick.dy;
  }
  input.x = THREE.MathUtils.clamp(x, -1, 1);
  input.z = THREE.MathUtils.clamp(z, -1, 1);
  const flying = !!player?.flying;
  input.fly = flying;
  const up = keys.has("Space") || input.jumpTouch || ascendTouch;
  input.jump = !flying && up;
  input.ascend = flying && up;
  input.descend = flying && (keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyC") || descendTouch);
  input.highJump = pendingHighJump && !flying;
  pendingHighJump = false;
}

function updateCamera() {
  const eye = player.eye();
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(player.yaw);
  camera.rotateX(-player.pitch);
}

function sameTarget(a, b) {
  return a && b && a.x === b.x && a.y === b.y && a.z === b.z && a.id === b.id;
}

function isBreakable(id) {
  if (id === AIR || id === WATER || id === LAVA || id === PORTAL) return false;
  return Number.isFinite(BLOCKS[id]?.hardness ?? 1);
}

function setupCracks() {
  crackTextures = [];
  for (let stage = 0; stage < 8; stage++) {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext("2d");
    let seed = 7 + stage;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const lines = 2 + stage * 2;
    for (let i = 0; i < lines; i++) {
      let x = 8 + (rand() - 0.5) * 4;
      let y = 8 + (rand() - 0.5) * 4;
      const steps = 3 + stage;
      for (let k = 0; k < steps; k++) {
        const nx = Math.max(0, Math.min(15, x + (rand() - 0.5) * 6));
        const ny = Math.max(0, Math.min(15, y + (rand() - 0.5) * 6));
        ctx.strokeStyle = "rgba(0,0,0,0.75)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y + 0.5);
        ctx.lineTo(nx + 0.5, ny + 0.5);
        ctx.stroke();
        x = nx;
        y = ny;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    crackTextures.push(tex);
  }
  crackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.004, 1.004, 1.004),
    new THREE.MeshBasicMaterial({ map: crackTextures[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  crackMesh.visible = false;
  scene.add(crackMesh);
}

function resetMining() {
  mineTarget = null;
  mineProgress = 0;
  mineStage = -1;
  if (crackMesh) crackMesh.visible = false;
  const bar = document.getElementById("mine-bar");
  if (bar) bar.hidden = true;
}

function showMining(target, ratio) {
  const stage = Math.min(7, Math.floor(ratio * 8));
  if (crackMesh) {
    crackMesh.visible = ratio > 0.02;
    crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
    if (stage !== mineStage) {
      mineStage = stage;
      crackMesh.material.map = crackTextures[stage];
      crackMesh.material.needsUpdate = true;
    }
  }
  const bar = document.getElementById("mine-bar");
  if (bar) {
    bar.hidden = false;
    bar.firstElementChild.style.width = `${Math.round(ratio * 100)}%`;
  }
}

function finishMining(target) {
  const held = heldStack();
  const info = miningInfo(target.id, held?.id);
  if (target.id === CHEST) {
    // A mined treasure chest opens and gives its prize.
    world.openedGifts.add(`${target.x},${target.y},${target.z}`);
    world.setBlock(target.x, target.y, target.z, AIR);
    openGift({ ...target }, true);
    return;
  }
  if (target.id === FURNACE && saveState.furnaces) {
    const key = `${currentWorldId}:${target.x},${target.y},${target.z}`;
    const f = saveState.furnaces[key];
    if (f) {
      if (f.input) addItem(inv, f.input.id, f.input.n);
      if (f.output) addItem(inv, f.output.id, f.output.n);
      delete saveState.furnaces[key];
    }
  }
  if (target.id === GIFT) world.openedGifts.add(`${target.x},${target.y},${target.z}`);
  if (target.id === PORTAL_FRAME) removePortalAt(target.x, target.y, target.z);
  world.setBlock(target.x, target.y, target.z, AIR);
  burst(scene, target.x + 0.5, target.y + 0.5, target.z + 0.5, 0xd8c8a0);
  const drop = info.drops ? dropFor(target.id) : null;
  if (drop != null) {
    const left = addItem(inv, drop, 1);
    if (left > 0) showToast("המלאי מלא! הפריט אבד");
  } else if (info.needsTool) {
    showToast((BLOCKS[target.id]?.needs || 0) >= 2 ? "צריך מכוש אבן או ברזל כדי לאסוף את הבלוק הזה" : "צריך מכוש כדי לאסוף את הבלוק הזה");
  }
  if (held && isTool(held.id)) {
    if (wearTool(inv, selected)) {
      showToast(`${itemName(held.id)} נשבר!`);
      beep(220);
    }
  }
  refreshHotbar();
  refreshStatus();
  persist();
}

function updateMining(dt, hit) {
  if ((breakHeld || pendingBreak) && !paused && !overlay && tryAttack()) {
    pendingBreak = false;
    resetMining();
    return;
  }
  const holding = breakHeld || pendingBreak;
  if (!holding || !hit || paused || overlay) {
    if (mineTarget || mineProgress) resetMining();
    pendingBreak = false;
    return;
  }
  if (!isBreakable(hit.id)) {
    if (hit.id === BEDROCK && pendingBreak) showToast("סלע יסוד אי אפשר לשבור");
    pendingBreak = false;
    resetMining();
    return;
  }
  pendingBreak = false;
  if (!sameTarget(mineTarget, hit)) {
    mineTarget = { x: hit.x, y: hit.y, z: hit.z, id: hit.id };
    mineProgress = 0;
    mineStage = -1;
  }
  const held = heldStack();
  const info = miningInfo(hit.id, held?.id);
  mineProgress += dt / Math.max(0.05, info.time);
  if (mineProgress >= 1) {
    finishMining(mineTarget);
    resetMining();
    return;
  }
  showMining(mineTarget, mineProgress);
}

function updateTarget(dt) {
  actionCooldown = Math.max(0, actionCooldown - dt);
  const hit = raycast(world, player.eye(), player.yaw, player.pitch, 6);
  if (hit) {
    highlight.visible = true;
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else {
    highlight.visible = false;
  }
  updateMining(dt, hit);
  if (!(placeHeld || pendingPlace)) {
    placeLatch = false;
    return;
  }
  // One action per press for opening things and using the crafting table.
  const fresh = !placeLatch || pendingPlace;
  pendingPlace = false;
  if (hit && (hit.id === GIFT || hit.id === CHEST)) {
    placeLatch = true;
    if (fresh) openGift(hit);
    return;
  }
  if (hit && placingCharacter) {
    placeLatch = true;
    if (fresh) placeCharacter(hit);
    return;
  }
  if (fresh && tryTalkToVillager()) {
    placeLatch = true;
    return;
  }
  if (fresh && heldStack()?.id === SHADOW_PEARL) {
    placeLatch = true;
    throwPearl();
    return;
  }
  if (fresh && hit && hit.id === FURNACE) {
    placeLatch = true;
    openFurnace(hit);
    return;
  }
  if (fresh && tryEat()) {
    placeLatch = true;
    return;
  }
  if (hit && hit.id === CRAFT_TABLE) {
    placeLatch = true;
    if (fresh) openOverlay("table");
    return;
  }
  if (fresh && (tryActivateAlongLook() || (hit && tryActivatePortal(hit)))) {
    placeLatch = true;
    actionCooldown = 0.3;
    return;
  }
  if (actionCooldown > 0 || !hit) return;
  const stack = heldStack();
  if (!stack) return;
  const id = stack.id;
  if (id === BUCKET) {
    const bx = hit.nx;
    const by = hit.ny;
    const bz = hit.nz;
    const cur = world.getBlock(bx, by, bz);
    if (cur === AIR || cur === WATER) {
      if (cur === AIR) world.setBlock(bx, by, bz, WATER);
      convertLavaNear(bx, by, bz);
      actionCooldown = 0.3;
      persist();
    }
    return;
  }
  if (!isPlaceableItem(id)) return;
  const tx = hit.nx;
  const ty = hit.ny;
  const tz = hit.nz;
  const current = world.getBlock(tx, ty, tz);
  if ((current === AIR || current === WATER || current === LAVA) && !player.intersectsBlock(tx, ty, tz) && isSolid(id)) {
    world.setBlock(tx, ty, tz, id);
    if (id === WATER || id === LAVA) convertLavaNear(tx, ty, tz);
    if (!isPhoto(id)) {
      stack.n -= 1;
      if (stack.n <= 0) inv[selected] = null;
    }
    const photo = photos.find((item) => item.id === id);
    if (photo && !saveState.characters.includes(photo.key)) saveState.characters.push(photo.key);
    actionCooldown = touchMode ? 0.18 : 0.12;
    refreshHotbar();
    persist();
  }
}

function lookBy(dx, dy) {
  player.yaw -= dx * 0.0024;
  player.pitch += dy * 0.0024;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
}

function syncInventoryButton() {
  const btn = document.getElementById("btn-inventory-main");
  if (!btn) return;
  const pauseShown = !pauseEl.hidden;
  btn.hidden = !playing || pauseShown || overlay === "collection" || overlay === "worlds" || overlay === "table";
  btn.classList.toggle("open", overlay === "inventory");
  btn.classList.toggle("touch", touchMode);
  btn.setAttribute("aria-pressed", overlay === "inventory" ? "true" : "false");
}

function showPause() {
  if (!playing) return;
  paused = true;
  input.jumpTouch = false;
  ascendTouch = false;
  descendTouch = false;
  pauseEl.hidden = false;
  persist();
}

function resumeGame() {
  paused = false;
  pauseEl.hidden = true;
  if (!touchMode) canvas.requestPointerLock?.();
}

function backToMenu() {
  persist();
  playing = false;
  paused = false;
  pauseEl.hidden = true;
  hudEl.hidden = true;
  crosshairEl.hidden = true;
  touchEl.hidden = true;
  if (touchFlyEl) touchFlyEl.hidden = true;
  ascendTouch = false;
  descendTouch = false;
  startEl.hidden = false;
  continueBtn.hidden = !savedSnapshot;
  document.exitPointerLock?.();
  syncInventoryButton();
}

function bindDesktop() {
  window.addEventListener("keydown", (e) => {
    if (!playing) return;
    if (e.code === "Space" || e.code === "KeyF" || e.code === "KeyQ") e.preventDefault();
    keys.add(e.code);
    if (e.code === "Escape") {
      if (overlay) closeOverlay();
      else if (paused) resumeGame();
      else showPause();
    }
    if (overlay) {
      if (!e.repeat && (e.code === "KeyE" || e.code === "KeyB" || e.code === "KeyM")) closeOverlay();
      return;
    }
    if (!paused && !e.repeat && e.code === "Space") {
      const now = performance.now();
      if (now - lastSpaceTap < 320) {
        toggleFlight();
        lastSpaceTap = 0;
      } else {
        lastSpaceTap = now;
      }
    }
    if (!paused && !e.repeat && e.code === "KeyF") toggleFlight();
    if (!paused && !e.repeat && e.code === "KeyQ") pendingHighJump = true;
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= HOTBAR_SIZE) selectSlot(n - 1);
    }
    if (!paused && !e.repeat && e.code === "KeyE") openOverlay("inventory");
    if (!paused && !e.repeat && e.code === "KeyB") openOverlay("collection");
    if (!paused && !e.repeat && e.code === "KeyM") openOverlay("worlds");
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("wheel", (e) => {
    if (!playing || paused) return;
    selectSlot(selected + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });

  document.addEventListener("mousemove", (e) => {
    if (!playing || paused || touchMode) return;
    if (pointerLocked || document.pointerLockElement !== canvas) lookBy(e.movementX, e.movementY);
  });
  document.addEventListener("pointerlockchange", () => {
    pointerLocked = document.pointerLockElement === canvas;
    if (pointerLocked) hadPointerLock = true;
    if (playing && !touchMode && hadPointerLock && !pointerLocked && !paused) showPause();
  });
  canvas.addEventListener("mousedown", (e) => {
    if (!playing || paused || overlay) return;
    if (!touchMode && !pointerLocked) canvas.requestPointerLock?.();
    if (e.button === 0) {
      breakHeld = true;
      pendingBreak = true;
    }
    if (e.button === 2) {
      placeHeld = true;
      pendingPlace = true;
    }
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) breakHeld = false;
    if (e.button === 2) placeHeld = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}

function bindTouch() {
  const stickEl = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const stickZone = document.getElementById("stick-zone");
  const lookZone = document.getElementById("look-zone");

  const setKnob = (dx, dy) => {
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  stickZone.addEventListener("pointerdown", (e) => {
    if (!playing || paused) return;
    stick.active = true;
    stick.id = e.pointerId;
    const rect = stickEl.getBoundingClientRect();
    stick.cx = rect.left + rect.width / 2;
    stick.cy = rect.top + rect.height / 2;
    stickZone.setPointerCapture(e.pointerId);
  });
  stickZone.addEventListener("pointermove", (e) => {
    if (!stick.active || e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.cx;
    let dy = e.clientY - stick.cy;
    const max = 42;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    stick.dx = dx / max;
    stick.dy = dy / max;
    setKnob(dx, dy);
  });
  const endStick = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.active = false;
    stick.id = null;
    stick.dx = 0;
    stick.dy = 0;
    setKnob(0, 0);
  };
  stickZone.addEventListener("pointerup", endStick);
  stickZone.addEventListener("pointercancel", endStick);

  lookZone.addEventListener("pointerdown", (e) => {
    if (!playing || paused) return;
    look.dragging = true;
    look.id = e.pointerId;
    look.lastX = e.clientX;
    look.lastY = e.clientY;
    lookZone.setPointerCapture(e.pointerId);
  });
  lookZone.addEventListener("pointermove", (e) => {
    if (!look.dragging || e.pointerId !== look.id || !player) return;
    lookBy(e.clientX - look.lastX, e.clientY - look.lastY);
    look.lastX = e.clientX;
    look.lastY = e.clientY;
  });
  const endLook = (e) => {
    if (e.pointerId !== look.id) return;
    look.dragging = false;
  };
  lookZone.addEventListener("pointerup", endLook);
  lookZone.addEventListener("pointercancel", endLook);

  const jumpBtn = document.getElementById("btn-jump");
  const breakBtn = document.getElementById("btn-break");
  const placeBtn = document.getElementById("btn-place");
  jumpBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    input.jumpTouch = true;
  });
  const endJump = () => {
    input.jumpTouch = false;
  };
  jumpBtn.addEventListener("pointerup", endJump);
  jumpBtn.addEventListener("pointercancel", endJump);
  breakBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    breakHeld = true;
    pendingBreak = true;
  });
  breakBtn.addEventListener("pointerup", () => {
    breakHeld = false;
  });
  breakBtn.addEventListener("pointercancel", () => {
    breakHeld = false;
  });
  placeBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    placeHeld = true;
    pendingPlace = true;
  });
  placeBtn.addEventListener("pointerup", () => {
    placeHeld = false;
  });
  placeBtn.addEventListener("pointercancel", () => {
    placeHeld = false;
  });
  document.getElementById("btn-pause-touch").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    showPause();
  });

  flyBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    toggleFlight();
  });
  document.getElementById("btn-highjump").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!player?.flying) pendingHighJump = true;
  });

  const holdButton = (id, setHeld) => {
    const btn = document.getElementById(id);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      setHeld(true);
    });
    const release = () => setHeld(false);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
  };
  holdButton("btn-up", (held) => {
    ascendTouch = held;
  });
  holdButton("btn-down", (held) => {
    descendTouch = held;
  });
}

function bindUi() {
  document.getElementById("btn-play").addEventListener("click", () => startGame({ fresh: !savedSnapshot }));
  continueBtn.addEventListener("click", () => startGame({ fresh: false }));
  document.getElementById("btn-new").addEventListener("click", () => startGame({ fresh: true }));
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-menu").addEventListener("click", backToMenu);
  document.getElementById("btn-collection").addEventListener("click", () => openOverlay("collection"));
  document.getElementById("btn-worlds").addEventListener("click", () => openOverlay("worlds"));
  document.getElementById("btn-close-overlay").addEventListener("click", closeOverlay);
  const invBtn = document.getElementById("btn-inventory-main");
  // Same as E: open the inventory, or close it if it is already open.
  invBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  invBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!playing) return;
    if (overlay === "inventory") {
      closeOverlay();
      return;
    }
    if (overlay) closeOverlay();
    if (paused && !pauseEl.hidden) {
      pauseEl.hidden = true;
      paused = false;
    }
    openOverlay("inventory");
  });
  document.getElementById("btn-collection-touch").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    openOverlay("collection");
  });
  window.addEventListener("resize", () => {
    if (!renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener("beforeunload", () => {
    if (world && player) {
      const data = currentSave();
      localStorage.setItem("kubidan-world", JSON.stringify(data));
    }
  });
}

function showToast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.hidden = false;
  toastTimer = 2.4;
}

function activateFrame(frame) {
  const slice = worldSlice(currentWorldId);
  const already = slice.portals.find((portal) => portal.ox === frame.ox && portal.oy === frame.oy && portal.oz === frame.oz && portal.axis === frame.axis);
  if (already) {
    showToast("השער כבר פתוח");
    return true;
  }
  const cells = fillPortal(world, frame);
  let dest = WORLD_INFO[currentWorldId].next;
  if (frame.night > 0) dest = currentWorldId === "fire" ? "meadow" : "fire";
  else if (currentWorldId === "fire" || currentWorldId === "dragon") dest = "meadow";
  slice.portals.push({ ...frame, cells, dest });
  showToast(`השער נפתח אל ${WORLD_INFO[dest].name}`);
  beep(520);
  persist();
  return true;
}

function tryActivatePortal(hit) {
  const probes = [
    [hit.x, hit.y, hit.z],
    [hit.nx, hit.ny, hit.nz],
  ];
  for (const [x, y, z] of probes) {
    const dragon = findDragonFrame((bx, by, bz) => world.getBlock(bx, by, bz), x, y, z);
    if (dragon) {
      fillDragonPortal(world, dragon);
      showToast("שער הדרקון נפתח! היכנסו בזהירות");
      beep(420);
      persist();
      return true;
    }
    const frame = findFrame((bx, by, bz) => world.getBlock(bx, by, bz), x, y, z);
    if (frame) return activateFrame(frame);
  }
  return false;
}

function tryActivateAlongLook() {
  const eye = player.eye();
  const dx = -Math.sin(player.yaw) * Math.cos(player.pitch);
  const dy = -Math.sin(player.pitch);
  const dz = -Math.cos(player.yaw) * Math.cos(player.pitch);
  for (let t = 0.4; t <= 6; t += 0.35) {
    const x = Math.floor(eye.x + dx * t);
    const y = Math.floor(eye.y + dy * t);
    const z = Math.floor(eye.z + dz * t);
    const frame = findFrame((bx, by, bz) => world.getBlock(bx, by, bz), x, y, z);
    if (frame) return activateFrame(frame);
  }
  return false;
}

function removePortalAt(x, y, z) {
  const slice = worldSlice(currentWorldId);
  slice.portals = slice.portals.filter((portal) => {
    const hit = portal.cells.some((cell) => Math.abs(cell[0] - x) <= portal.w && Math.abs(cell[2] - z) <= portal.w && Math.abs(cell[1] - y) <= portal.h);
    if (!hit) return true;
    for (const cell of portal.cells) world.setBlock(cell[0], cell[1], cell[2], AIR);
    return false;
  });
}

function maybeTravel(dt) {
  portalCooldown = Math.max(0, portalCooldown - dt);
  if (portalCooldown > 0 || !player || !world) return;
  const slice = worldSlice(currentWorldId);
  for (const dy of [0.15, 0.9, 1.45]) {
    const x = Math.floor(player.x);
    const y = Math.floor(player.y + dy);
    const z = Math.floor(player.z);
    const id = world.getBlock(x, y, z);
    if (id !== PORTAL && id !== DRAGON_PORTAL) continue;
    if (id === DRAGON_PORTAL) {
      travelTo(currentWorldId === "dragon" ? "fire" : "dragon");
      return;
    }
    const portal = portalAt(slice.portals || [], x, y, z);
    travelTo(portal?.dest || WORLD_INFO[currentWorldId].next);
    return;
  }
}

function travelTo(dest) {
  const from = currentWorldId;
  stashWorld();
  clearActors();
  disposeWorld();
  loadDimension(dest);
  world.updateAround(0, 0);
  const spawn = world.findSpawn();
  const slice = worldSlice(dest);
  if (dest === "dragon") {
    const spot = dragonIslandSpawn();
    if (saveState.dragonDefeated) buildDragonExit();
    player.x = spot.x;
    player.y = spot.y;
    player.z = spot.z;
    player.vx = player.vy = player.vz = 0;
    world.updateAround(player.x, player.z);
    portalCooldown = 2.2;
    lastCollectChunk = "";
    refreshCollectibles();
    refreshStatus();
    showToast("הגעת אל עולם הדרקון! היזהרו מהדרקון");
    persist();
    return;
  }
  if (!slice.portals.length) {
    const px = Math.floor(spawn.x);
    const pz = Math.floor(spawn.z) + 3;
    const py = world.heightAt(px, pz) + 1;
    if (dest === "fire" || from === "fire") {
      const built = buildNightPortal(world, px, py, pz);
      slice.portals.push({ ...built, dest: dest === "fire" ? "meadow" : from, night: 1 });
    } else {
      const built = buildReturnPortal(world, px, py, pz);
      slice.portals.push({ ...built, dest: from });
    }
  }
  const back = slice.portals[0];
  player.x = back.ox + 1.5;
  player.y = back.oy + 1.01;
  player.z = back.oz + 2.2;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  world.updateAround(player.x, player.z);
  portalCooldown = 2.2;
  lastCollectChunk = "";
  refreshCollectibles();
  refreshStatus();
  showToast(`הגעת אל ${WORLD_INFO[dest].name}`);
  persist();
}

function previousWorld(dest) {
  if (dest === "snow") return "meadow";
  if (dest === "lava") return "snow";
  return "lava";
}

function openGift(hit, alreadyRemoved = false) {
  const key = `${hit.x},${hit.y},${hit.z}`;
  world.openedGifts.add(key);
  if (!alreadyRemoved) world.setBlock(hit.x, hit.y, hit.z, AIR);
  const roll = Math.random();
  let message = "";
  if (roll < 0.34) {
    const gain = 2 + Math.floor(Math.random() * 5);
    saveState.tokens += gain;
    message = `המתנה נפתחה: ${gain} טוקנים`;
  } else if (roll < 0.58) {
    addItem(inv, PORTAL_FRAME, 4);
    refreshHotbar();
    message = "המתנה נפתחה: 4 מסגרות שער";
  } else if (roll < 0.78) {
    const rare = currentWorldId === "lava" ? REDROCK : currentWorldId === "snow" ? ICE : GLASS;
    addItem(inv, rare, 4);
    refreshHotbar();
    message = `המתנה נפתחה: ${BLOCKS[rare].name}`;
  } else {
    const missing = CHARACTERS.find((character) => !saveState.characters.includes(character.id));
    if (missing) {
      saveState.characters.push(missing.id);
      message = `המתנה נפתחה: ${missing.name}`;
    } else {
      saveState.tokens += 6;
      message = "המתנה נפתחה: 6 טוקנים";
    }
  }
  if (hit.id === CHEST) {
    const bonus = [];
    if (currentWorldId === "fire") {
      addItem(inv, GLOWSTONE, 3);
      bonus.push("3 אבנים זוהרות");
    } else {
      addItem(inv, NIGHTSTONE, 3);
      addItem(inv, PORTAL_FRAME, 4);
      bonus.push("3 אבני לילה ו־4 מסגרות שער");
      if (Math.random() < 0.35) {
        addItem(inv, DIAMOND, 1);
        bonus.push("יהלום");
      }
    }
    addItem(inv, MEAT, 2);
    refreshHotbar();
    message += ` + ${bonus.join(", ")} ואוכל`;
  }
  burst(scene, hit.x + 0.5, hit.y + 0.6, hit.z + 0.5, 0xf2d36b);
  beep(740);
  showToast(message);
  refreshStatus();
  persist();
}

function clearActors() {
  for (const token of tokenMeshes) {
    scene.remove(token.mesh);
    token.mesh.geometry.dispose();
    token.mesh.material.dispose();
  }
  tokenMeshes = [];
  for (const actor of characterActors) scene.remove(actor.mesh);
  characterActors = [];
}

function refreshCollectibles() {
  if (!world || !scene || !player) return;
  if (saveState) {
    worldSlice(currentWorldId).placed = characterActors
      .filter((actor) => !actor.wild)
      .map((actor) => ({ id: actor.id, x: actor.x, y: actor.y, z: actor.z }));
  }
  clearActors();
  const slice = worldSlice(currentWorldId);
  const taken = new Set(slice.takenTokens || []);
  const pcx = Math.floor(player.x / 16);
  const pcz = Math.floor(player.z / 16);
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      for (const spot of tokenSpots(world, pcx + dx, pcz + dz)) {
        if (taken.has(spot.key)) continue;
        const mesh = makeTokenMesh(spot.rarity);
        mesh.position.set(spot.x, spot.y, spot.z);
        scene.add(mesh);
        tokenMeshes.push({ ...spot, mesh });
      }
      const wild = characterSpot(world, pcx + dx, pcz + dz);
      if (wild && !saveState.characters.includes(wild.id) && !characterActors.some((actor) => actor.id === wild.id && actor.wild)) {
        spawnCharacter(wild, true);
      }
    }
  }
  for (const placed of slice.placed || []) spawnCharacter(placed, false);
}

function spawnCharacter(info, wild) {
  const photo = photos.find((item) => item.key === info.id);
  const def = CHARACTERS.find((item) => item.id === info.id) || { id: info.id, name: photo?.name || info.id, body: 0xffffff };
  const mesh = makeCharacterMesh(photo ? null : def, photo?.canvas);
  mesh.position.set(info.x, info.y, info.z);
  scene.add(mesh);
  characterActors.push({ id: info.id, x: info.x, y: info.y, z: info.z, yaw: 0, timer: 1, walking: false, wild, mesh });
}

function updateCollectibles(dt) {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) document.getElementById("toast").hidden = true;
  }
  for (const token of tokenMeshes) {
    token.mesh.rotation.y += dt * 2.2;
    token.mesh.position.y = token.y + Math.sin(performance.now() / 280 + token.x) * 0.08;
    const dx = token.mesh.position.x - player.x;
    const dy = token.mesh.position.y - (player.y + 0.8);
    const dz = token.mesh.position.z - player.z;
    if (dx * dx + dy * dy + dz * dz < 1.3) collectToken(token);
  }
  tokenMeshes = tokenMeshes.filter((token) => token.mesh.parent);
  for (const actor of characterActors) {
    wanderStep(actor, dt, world);
    actor.mesh.position.set(actor.x, actor.y, actor.z);
    actor.mesh.rotation.y = actor.yaw;
    if (actor.wild) {
      const dx = actor.x - player.x;
      const dz = actor.z - player.z;
      if (dx * dx + dz * dz < 1.6) {
        if (!saveState.characters.includes(actor.id)) saveState.characters.push(actor.id);
        actor.wild = false;
        showToast(`נמצאה דמות: ${CHARACTERS.find((item) => item.id === actor.id)?.name || actor.id}`);
        beep(880);
        persist();
      }
    }
  }
}

function collectToken(token) {
  const slice = worldSlice(currentWorldId);
  slice.takenTokens ||= [];
  if (slice.takenTokens.includes(token.key)) return;
  slice.takenTokens.push(token.key);
  saveState.tokens += tokenValue(token.rarity);
  scene.remove(token.mesh);
  burst(scene, token.x, token.y, token.z, token.rarity === "legendary" ? 0xe07cff : token.rarity === "rare" ? 0x5ad0ff : 0xf0c14a);
  beep(token.rarity === "legendary" ? 980 : 660);
  refreshStatus();
  persist();
}

function placeCharacter(hit) {
  const spot = { id: placingCharacter, x: hit.nx + 0.5, y: hit.ny + 1.01, z: hit.nz + 0.5 };
  spawnCharacter(spot, false);
  placingCharacter = null;
  showToast("הדמות הוצבה בעולם");
  persist();
}

function openOverlay(kind) {
  if (!playing) return;
  overlay = kind;
  paused = true;
  document.exitPointerLock?.();
  const panel = document.getElementById("overlay");
  const body = document.getElementById("overlay-body");
  panel.hidden = false;
  if (kind === "inventory" || kind === "table") {
    craftSize = kind === "table" ? 3 : 2;
    renderInventory(body);
    panel.querySelector(".panel").scrollTop = 0;
  }
  if (kind === "collection") renderCollection(body);
  if (kind === "worlds") renderWorlds(body);
  if (kind === "trade") renderTrade(body);
  if (kind === "furnace") renderFurnace(body);
}

function closeOverlay() {
  if (overlay === "inventory" || overlay === "table") returnCraftItems();
  overlay = null;
  breakHeld = false;
  placeHeld = false;
  pendingBreak = false;
  pendingPlace = false;
  document.getElementById("overlay").hidden = true;
  paused = false;
  if (!touchMode) canvas.requestPointerLock?.();
}

// ---------- Inventory and crafting UI ----------
// Click/tap a slot to pick up its stack, click another slot to put it down or swap.
// Right click (desktop) picks up half or puts down one item.

function slotHtml(stack, attrs) {
  if (!stack) return `<button type="button" class="islot" ${attrs}></button>`;
  let extra = "";
  if (isPhoto(stack.id)) extra = `<b class="count">∞</b>`;
  else if (stack.n > 1) extra = `<b class="count">${stack.n}</b>`;
  let dur = "";
  if (isTool(stack.id)) {
    const ratio = Math.max(0, Math.min(1, (stack.d ?? maxDurability(stack.id)) / maxDurability(stack.id)));
    const color = ratio > 0.5 ? "#5fbf62" : ratio > 0.2 ? "#e0b15a" : "#d9534f";
    dur = `<i class="dur" style="width:${Math.round(ratio * 100)}%;background:${color}"></i>`;
  }
  return `<button type="button" class="islot" ${attrs} title="${itemName(stack.id)}"><img alt="${itemName(stack.id)}" src="${iconFor(stack.id)}">${extra}${dur}</button>`;
}

function getSlot(area, i) {
  if (area === "inv") return inv[i];
  if (area === "craft") return craftGrid[i];
  return null;
}

function setSlot(area, i, stack) {
  if (area === "inv") inv[i] = stack;
  else if (area === "craft") craftGrid[i] = stack;
}

function canMerge(a, b) {
  return a && b && a.id === b.id && !isTool(a.id) && a.n < stackLimit(a.id);
}

function clickSlot(area, i, right) {
  const slot = getSlot(area, i);
  if (!cursorStack) {
    if (!slot) return;
    if (right && slot.n > 1 && !isTool(slot.id)) {
      const half = Math.ceil(slot.n / 2);
      cursorStack = { id: slot.id, n: half };
      slot.n -= half;
      if (slot.n <= 0) setSlot(area, i, null);
    } else {
      cursorStack = slot;
      setSlot(area, i, null);
    }
    return;
  }
  if (!slot) {
    // Tapping an empty crafting cell puts down a single item, so recipes work with taps on phones.
    if ((right || area === "craft") && cursorStack.n > 1) {
      setSlot(area, i, { ...cursorStack, n: 1 });
      cursorStack.n -= 1;
    } else {
      setSlot(area, i, cursorStack);
      cursorStack = null;
    }
    return;
  }
  if (canMerge(slot, cursorStack)) {
    const room = stackLimit(slot.id) - slot.n;
    const move = right ? Math.min(1, room, cursorStack.n) : Math.min(room, cursorStack.n);
    slot.n += move;
    cursorStack.n -= move;
    if (cursorStack.n <= 0) cursorStack = null;
    return;
  }
  if (right) return;
  setSlot(area, i, cursorStack);
  cursorStack = slot;
}

function takeCraftResult(all) {
  let guard = 0;
  do {
    const recipe = matchRecipe(craftGrid, craftSize);
    if (!recipe) break;
    const [id, n] = recipe.out;
    if (cursorStack && cursorStack.id === id && !isTool(id) && cursorStack.n + n <= stackLimit(id)) {
      cursorStack.n += n;
    } else if (!cursorStack) {
      cursorStack = makeStack(id, n);
    } else {
      // Hands are holding something else: put the crafted item straight into the inventory.
      const left = addItem(inv, id, n);
      if (left > 0) {
        if (guard === 0) showToast("המלאי מלא");
        break;
      }
    }
    consumeCraft(craftGrid, craftSize);
    beep(620);
    guard++;
  } while (all && guard < 64);
}

function returnCraftItems() {
  for (let i = 0; i < 9; i++) {
    const s = craftGrid[i];
    if (!s) continue;
    const left = addItem(inv, s.id, s.n, s.d);
    craftGrid[i] = left > 0 ? { ...s, n: left } : null;
  }
  if (cursorStack) {
    const left = addItem(inv, cursorStack.id, cursorStack.n, cursorStack.d);
    if (left > 0) showToast("המלאי מלא");
    cursorStack = null;
  }
  refreshHotbar();
  persist();
}

function recipeBookHtml() {
  return RECIPES.map((recipe) => {
    let cells = "";
    if (recipe.shapeless) {
      cells = recipe.shapeless.map((id) => `<span class="rcell"><img alt="" src="${iconFor(id)}"></span>`).join("");
    } else {
      const rows = recipe.shaped;
      const cols = Math.max(...rows.map((r) => r.length));
      cells = `<span class="rshape" style="grid-template-columns:repeat(${cols},18px)">`;
      for (const row of rows) {
        for (let c = 0; c < cols; c++) {
          const ch = row[c] || ".";
          const id = ch === "." ? 0 : recipe.key[ch];
          cells += `<span class="rcell">${id ? `<img alt="${itemName(id)}" src="${iconFor(id)}">` : ""}</span>`;
        }
      }
      cells += "</span>";
    }
    const needsTable = recipe.shaped && (recipe.shaped.length > 2 || recipe.shaped.some((r) => r.length > 2));
    return `<li class="recipe"><span class="rout"><img alt="" src="${iconFor(recipe.out[0])}"><b>${itemName(recipe.out[0])}${recipe.out[1] > 1 ? ` ×${recipe.out[1]}` : ""}</b></span><span class="rfrom">${cells}</span><span class="rtext">${recipe.text}${needsTable ? " (רק בשולחן יצירה)" : ""}</span></li>`;
  }).join("");
}

function renderInventory(body) {
  const table = craftSize === 3;
  let craft = "";
  for (let r = 0; r < craftSize; r++) {
    for (let c = 0; c < craftSize; c++) {
      const i = r * craftSize + c;
      craft += slotHtml(craftGrid[i], `data-area="craft" data-i="${i}"`);
    }
  }
  const result = matchRecipe(craftGrid, craftSize);
  const resultStack = result ? makeStack(result.out[0], result.out[1]) : null;
  let bag = "";
  for (let i = HOTBAR_SIZE; i < INV_SIZE; i++) bag += slotHtml(inv[i], `data-area="inv" data-i="${i}"`);
  let bar = "";
  for (let i = 0; i < HOTBAR_SIZE; i++) bar += slotHtml(inv[i], `data-area="inv" data-i="${i}"`);
  let photoRow = "";
  if (photos.length) {
    photoRow = `<h3>בלוקי תמונה</h3><div class="photo-row">${photos
      .map((p) => `<button type="button" class="islot" data-photo="${p.id}" title="${p.name}"><img alt="${p.name}" src="${p.icon}"><b class="count">∞</b></button>`)
      .join("")}</div>`;
  }
  body.innerHTML = `
    <h2>${table ? "שולחן יצירה" : "מלאי"}</h2>
    <p class="inv-help">לחצו על משבצת כדי להרים פריט, ולחצו על משבצת אחרת כדי להניח אותו. לחיצה על משבצת ריקה ברשת היצירה מניחה פריט אחד (וגם לחיצה ימנית מניחה פריט אחד). ${table ? "" : "ליצירת מכושים וחרבות צריך שולחן יצירה."}</p>
    <div class="craft-area">
      <div class="craft-grid size-${craftSize}">${craft}</div>
      <div class="craft-arrow">←</div>
      <div class="craft-result">${slotHtml(resultStack, `data-area="result"`)}</div>
      <div class="cursor-box">${cursorStack ? slotHtml(cursorStack, `data-area="cursor"`) : `<span>ביד: כלום</span>`}${cursorStack ? `<span>ביד: ${itemName(cursorStack.id)}</span>` : ""}</div>
    </div>
    <h3>תיק</h3>
    <div class="bag-grid">${bag}</div>
    <h3>סרגל מהיר</h3>
    <div class="bag-grid hotbar-grid">${bar}</div>
    ${photoRow}
    <p class="inv-counts">מסגרות שער: ${countItem(inv, PORTAL_FRAME)} · מפתחות: ${saveState.keys}</p>
    <button type="button" id="btn-craft">יצירת מסגרת שער</button>
    <details class="recipe-book" ${table ? "open" : ""}>
      <summary>📖 ספר מתכונים</summary>
      <ul class="recipes">${recipeBookHtml()}</ul>
      <h4>רמזים להרפתקה</h4>
      <ul class="recipes adventure-hints">
        <li>💎 יהלומים: עפרת יהלום נמצאת עמוק מתחת לאדמה, וצריך מכוש ברזל כדי לחצוב אותה. מיהלומים יוצרים מכוש וחרב יהלום, שהם מהירים ועמידים יותר.</li>
        <li>🌑 אבן לילה: נמצאת ליד שערי תהודה הרוסים בשדות, או נוצרת כששופכים מים מדלי מים ליד לבה.</li>
        <li>🔥 עולם האש: משלימים שער הרוס עם אבני לילה או מסגרות שער, ומפעילים אותו. בצד השני יש שער חזרה.</li>
        <li>🐉 עולם הדרקון: בעולם האש יש מגדל עם שער דרקון. עוברים בו ונלחמים בדרקון הסער עם חרב. אחרי הניצחון מקבלים את ביצת הדרקון ונפתח שער הביתה.</li>
        <li>🐷 חיות: חזירון, כבשון, פרון ותרנגולון מסתובבים בשדות ומשאירים אוכל, צמר ונוצות.</li>
        <li>💧 הצל הגבוה נפגע ממים ומשתגר משם, וכדאי לברוח למים כשהוא רודף.</li>
        <li>🧰 ליד כל שער הרוס מחכה תיבת אוצר.</li>
        <li>🔥 תנור: 8 חלוקי אבן מסביב. מכניסים בשר נא ומקבלים בשר צלוי.</li>
        <li>🏘️ כפרים: מחפשים בתים ובאר. לוחצים לחיצה ימנית על כפרי כדי לסחור בטוקנים תמורת אוכל, כלים ויהלומים.</li>
        <li>🌙 לילה: בלילה מופיעים הולך הלילה, המתפוצץ, קשת העצמות והצל הגבוה. ביום הם נשרפים. אוכלים אוכל בלחיצה ימנית כדי למלא לבבות.</li>
      </ul>
    </details>`;

  body.querySelector("#btn-craft").addEventListener("click", () => {
    const left = addItem(inv, PORTAL_FRAME, 1);
    showToast(left ? "המלאי מלא" : "נוצרה מסגרת שער");
    refreshHotbar();
    renderInventory(body);
    persist();
  });

  body.querySelectorAll("[data-photo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.photo);
      cursorStack = { id, n: 1 };
      renderInventory(body);
    });
  });

  body.querySelectorAll("[data-area]").forEach((btn) => {
    const area = btn.dataset.area;
    const i = Number(btn.dataset.i);
    const act = (right) => {
      if (area === "result") takeCraftResult(right);
      else if (area === "cursor") return;
      else clickSlot(area, i, right);
      refreshHotbar();
      renderInventory(body);
    };
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      act(false);
    });
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      act(true);
    });
  });
}

function renderCollection(body) {
  body.innerHTML = `<h2>אוסף</h2><div class="inv-grid"></div>`;
  const grid = body.querySelector(".inv-grid");
  const entries = [
    ...CHARACTERS.map((character) => ({ id: character.id, name: character.name, found: saveState.characters.includes(character.id) })),
    ...photos.map((photo) => ({ id: photo.key, name: photo.name, found: saveState.characters.includes(photo.key) })),
  ];
  for (const entry of entries) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "inv-item";
    btn.textContent = entry.found ? entry.name : "???";
    btn.disabled = !entry.found;
    btn.addEventListener("click", () => {
      placingCharacter = entry.id;
      showToast("לחצו על בלוק כדי להציב את הדמות");
      closeOverlay();
    });
    grid.append(btn);
  }
}

function renderWorlds(body) {
  const entries = Object.entries(WORLD_INFO);
  const known = entries.filter(([id]) => id === currentWorldId || saveState.worlds[id] || id === "meadow" || id === "snow" || id === "lava");
  const rows = known
    .map(([id, info]) => `<li>${info.name}${id === currentWorldId ? " — כאן" : saveState.worlds[id] ? " — ביקרתם" : ""}</li>`)
    .join("");
  const hidden = entries.length - known.length;
  body.innerHTML = `<h2>עולמות</h2><p>אתם נמצאים ב${WORLD_INFO[currentWorldId].name}.</p><ul>${rows}</ul>${hidden ? `<p>יש עוד ${hidden} עולמות שעדיין לא גיליתם…</p>` : ""}<p>מעבר בין עולמות נעשה דרך שערי תהודה. שער עם אבן לילה מוביל אל עולם האש, ושער הדרקון במגדל שבעולם האש מוביל אל עולם הדרקון.</p>`;
}

// ---------- Health, food, creatures, night monsters and the dragon ----------
const MAX_HP = 20;
let mobs = [];
let projectiles = [];
let dragon = null;
let attackCooldown = 0;
let hurtCooldown = 0;
let spawnTimer = 0;
let regenTimer = 0;
let mobSeq = 1;

function isNight() {
  const sunY = Math.sin(dayTime * Math.PI * 2);
  return sunY < -0.05;
}

function hp() {
  if (!saveState) return MAX_HP;
  if (!Number.isFinite(saveState.hp)) saveState.hp = MAX_HP;
  return saveState.hp;
}

function renderHearts() {
  const el = document.getElementById("hearts");
  if (!el) return;
  const value = hp();
  let html = "";
  for (let i = 0; i < 10; i++) {
    const v = value - i * 2;
    html += `<span class="heart ${v >= 2 ? "full" : v === 1 ? "half" : "empty"}">♥</span>`;
  }
  el.innerHTML = html;
  el.hidden = !playing;
  const clock = document.getElementById("day-clock");
  if (clock) {
    clock.textContent = currentWorldId === "dragon" ? "🌌 שמיים אפלים" : currentWorldId === "fire" ? "🔥 עולם האש" : isNight() ? "🌙 לילה" : "☀️ יום";
    clock.hidden = !playing;
  }
}

function hurtPlayer(amount, sourceX, sourceZ) {
  if (!player || hurtCooldown > 0 || hp() <= 0) return;
  saveState.hp = Math.max(0, hp() - amount);
  hurtCooldown = 0.8;
  beep(180);
  const flash = document.getElementById("hurt-flash");
  if (flash) {
    flash.hidden = false;
    setTimeout(() => { flash.hidden = true; }, 180);
  }
  if (sourceX !== undefined) {
    const dx = player.x - sourceX;
    const dz = player.z - sourceZ;
    const len = Math.hypot(dx, dz) || 1;
    player.x += (dx / len) * 0.6;
    player.z += (dz / len) * 0.6;
    player.vy = Math.max(player.vy, 4);
  }
  renderHearts();
  if (saveState.hp <= 0) respawnPlayer();
}

function respawnPlayer() {
  showToast("נפלתם! חוזרים לנקודת ההתחלה");
  if (currentWorldId !== "meadow") {
    travelTo("meadow");
  }
  world.updateAround(0, 0);
  const spawn = world.findSpawn();
  player.x = spawn.x;
  player.y = spawn.y;
  player.z = spawn.z;
  player.vy = 0;
  saveState.hp = MAX_HP;
  clearMobs();
  renderHearts();
  persist();
}

function heldDamage() {
  const held = heldStack();
  const def = held && ITEMS[held.id];
  return def?.tool === "sword" ? def.damage : 1;
}

function mobBox(m) {
  const def = MOB_TYPES[m.type];
  if (m.type === "dragon") {
    return { minX: m.x - 2.2, maxX: m.x + 2.2, minY: m.y - 1.2, maxY: m.y + 1.4, minZ: m.z - 5.2, maxZ: m.z + 5.2 };
  }
  return { minX: m.x - def.w / 2, maxX: m.x + def.w / 2, minY: m.y, maxY: m.y + def.h, minZ: m.z - def.w / 2, maxZ: m.z + def.w / 2 };
}

function lookDir() {
  return {
    x: -Math.sin(player.yaw) * Math.cos(player.pitch),
    y: -Math.sin(player.pitch),
    z: -Math.cos(player.yaw) * Math.cos(player.pitch),
  };
}

function mobInSight(maxDist = 4) {
  const eye = player.eye();
  const dir = lookDir();
  const blockHit = raycast(world, eye, player.yaw, player.pitch, maxDist);
  let blockDist = maxDist;
  if (blockHit) blockDist = Math.hypot(blockHit.x + 0.5 - eye.x, blockHit.y + 0.5 - eye.y, blockHit.z + 0.5 - eye.z) - 0.5;
  let best = null;
  let bestD = Math.min(maxDist, blockDist + 0.6);
  const candidates = dragon && !dragon.dead ? [...mobs, dragon] : mobs;
  for (const m of candidates) {
    if (m.dead) continue;
    const d = rayBox(eye, dir, mobBox(m), maxDist + 3);
    if (d !== null && d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

function hitMob(m) {
  if (m.type === "hero") {
    vanishHero(m, true);
    return;
  }
  if (m.type === "trader") {
    showToast("ג'ון טלקס: היי! לחצו עליי לחיצה ימנית (או הנחה) כדי לקבל מתנה");
    return;
  }
  if (m.type === "golem") m.angry = true;
  if (m.type === "villager") {
    showToast("הכפרי ידידותי! לחצו לחיצה ימנית כדי לסחור איתו");
    return;
  }
  const dmg = heldDamage();
  m.hp -= dmg;
  m.hurt = 0.25;
  m.flee = 3;
  const dx = m.x - player.x;
  const dz = m.z - player.z;
  const len = Math.hypot(dx, dz) || 1;
  m.kx = (dx / len) * 5;
  m.kz = (dz / len) * 5;
  m.vy = Math.max(m.vy || 0, 3);
  beep(300);
  const held = heldStack();
  if (held && isTool(held.id)) {
    if (wearTool(inv, selected)) showToast(`${itemName(held.id)} נשבר!`);
    refreshHotbar();
  }
  if (m.type === "shadow" && Math.random() < 0.5) teleportShadow(m);
  if (m.hp <= 0) killMob(m);
  if (m.type === "dragon") updateDragonBar();
}

function killMob(m) {
  m.dead = true;
  burst(scene, m.x, m.y + 0.8, m.z, 0xffffff);
  if (m.type === "dragon") {
    defeatDragon();
    return;
  }
  for (const [id, n] of rollDrops(m.type)) addItem(inv, id, n);
  refreshHotbar();
}

function removeMobMesh(m) {
  if (!m.mesh) return;
  scene.remove(m.mesh);
  m.mesh.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
}

function clearMobs() {
  for (const m of mobs) removeMobMesh(m);
  mobs = [];
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles = [];
  if (dragon) {
    removeMobMesh(dragon);
    dragon = null;
  }
  updateDragonBar();
}

function spawnMob(type, x, y, z) {
  const mesh = type === "dragon" ? makeDragonMesh() : type === "villager" ? makeVillagerMesh() : makeMobMesh(type);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const m = { id: mobSeq++, type, x, y, z, yaw: Math.random() * Math.PI * 2, hp: MOB_TYPES[type].hp, vy: 0, timer: Math.random() * 2, mesh, hurt: 0, kx: 0, kz: 0, attack: 0, fuse: 0, age: 0 };
  if (type === "dragon") dragon = m;
  else mobs.push(m);
  return m;
}

function surfaceSpot(minR, maxR) {
  for (let tries = 0; tries < 8; tries++) {
    const a = Math.random() * Math.PI * 2;
    const r = minR + Math.random() * (maxR - minR);
    const x = player.x + Math.cos(a) * r;
    const z = player.z + Math.sin(a) * r;
    const y = groundBelow(world, x, z, player.y + 4);
    if (y === null) continue;
    const ground = world.getBlock(Math.floor(x), y - 1, Math.floor(z));
    if (ground === WATER || ground === LAVA) continue;
    if (world.getBlock(Math.floor(x), y, Math.floor(z)) !== AIR) continue;
    return { x, y, z };
  }
  return null;
}

function trySpawnMobs(dt) {
  spawnTimer -= dt;
  if (spawnTimer > 0) return;
  spawnTimer = 3;
  if (currentWorldId === "dragon") return;
  const passive = mobs.filter((m) => MOB_TYPES[m.type].passive && m.type !== "villager").length;
  const hostile = mobs.filter((m) => !MOB_TYPES[m.type].passive).length;
  updateVillagersSpawn();
  const meadowLike = currentWorldId === "meadow" || currentWorldId === "snow";
  if (meadowLike && !isNight() && passive < 6) {
    const spot = surfaceSpot(10, 28);
    if (spot) {
      const types = ["pig", "sheep", "cow", "chicken"];
      spawnMob(types[Math.floor(Math.random() * types.length)], spot.x, spot.y, spot.z);
    }
  }
  updateGolems();
  updateLegends(dt);
  const nightOk = isNight() || currentWorldId === "fire";
  if (nightOk && hostile < 6) {
    const spot = surfaceSpot(12, 26);
    if (spot && !(world.villageAt && world.villageAt(spot.x, spot.z, 19))) {
      const fort = currentWorldId === "fire" && world.fortressAt ? world.fortressAt(spot.x, spot.z, 30) : null;
      const types = fort ? ["ember", "ember", "walker", "shadow"] : currentWorldId === "fire" ? ["walker", "boomer", "shadow"] : ["walker", "walker", "boomer", "archer", "shadow"];
      spawnMob(types[Math.floor(Math.random() * types.length)], spot.x, spot.y, spot.z);
    }
  }
}

function moveMob(m, dt, speed) {
  const def = MOB_TYPES[m.type];
  const nx = m.x + Math.sin(m.yaw) * speed * dt + m.kx * dt;
  const nz = m.z + Math.cos(m.yaw) * speed * dt + m.kz * dt;
  m.kx *= 0.85;
  m.kz *= 0.85;
  const gy = groundBelow(world, nx, nz, m.y);
  if (m.type === "shadow" && gy !== null && (waterAt(nx, gy, nz) || waterAt(nx, gy - 1, nz))) {
    // הצל הגבוה avoids water: turn away instead of stepping in
    m.yaw += Math.PI * (0.5 + Math.random() * 0.5);
    return;
  }
  if (gy !== null && gy - m.y <= 1.05 && gy > m.y - 4) {
    m.x = nx;
    m.z = nz;
    if (gy > m.y) m.y = gy;
  }
  // gravity
  const below = groundBelow(world, m.x, m.z, m.y);
  if (below !== null && m.y > below) {
    m.vy -= 24 * dt;
    m.y = Math.max(below, m.y + m.vy * dt);
  } else if (below !== null) {
    m.y = below;
    m.vy = 0;
  }
  void def;
}

function faceTowards(m, x, z) {
  m.yaw = Math.atan2(x - m.x, z - m.z);
}

function waterAt(x, y, z) {
  return world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) === WATER;
}

function shadowInWater(m) {
  return waterAt(m.x, m.y, m.z) || waterAt(m.x, m.y + 1, m.z) || waterAt(m.x, m.y - 0.2, m.z);
}

function teleportShadow(m) {
  for (let i = 0; i < 10; i++) {
    const x = m.x + (Math.random() - 0.5) * 16;
    const z = m.z + (Math.random() - 0.5) * 16;
    const y = groundBelow(world, x, z, m.y);
    if (y === null) continue;
    if (waterAt(x, y, z) || waterAt(x, y - 1, z) || world.getBlock(Math.floor(x), y - 1, Math.floor(z)) === LAVA) continue;
    burst(scene, m.x, m.y + 1.5, m.z, 0xc070ff);
    m.x = x;
    m.y = y;
    m.z = z;
    return;
  }
}

function explode(x, y, z, radius) {
  burst(scene, x, y, z, 0xffa040);
  beep(90);
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (dx * dx + dy * dy + dz * dz > radius * radius + 0.5) continue;
        const bx = Math.floor(x) + dx;
        const by = Math.floor(y) + dy;
        const bz = Math.floor(z) + dz;
        const id = world.getBlock(bx, by, bz);
        if (id === AIR || id === BEDROCK || id === DRAGON_FRAME || !Number.isFinite(BLOCKS[id]?.hardness ?? 1)) continue;
        world.setBlock(bx, by, bz, AIR);
      }
    }
  }
  const d = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
  if (d < radius + 2.5) hurtPlayer(Math.round(10 * (1 - d / (radius + 2.5))) + 1, x, z);
  persist();
}

function shootArrow(m) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.6), new THREE.MeshBasicMaterial({ color: 0xd8c8a0 }));
  const sx = m.x;
  const sy = m.y + 1.5;
  const sz = m.z;
  const tx = player.x;
  const ty = player.y + 1.0;
  const tz = player.z;
  const dx = tx - sx;
  const dy = ty - sy;
  const dz = tz - sz;
  const len = Math.hypot(dx, dy, dz) || 1;
  const speed = 16;
  mesh.position.set(sx, sy, sz);
  mesh.lookAt(tx, ty, tz);
  scene.add(mesh);
  projectiles.push({ mesh, x: sx, y: sy, z: sz, vx: (dx / len) * speed, vy: (dy / len) * speed + len * 0.15, vz: (dz / len) * speed, life: 4 });
  beep(700);
}

function updateProjectiles(dt) {
  for (const p of projectiles) {
    p.life -= dt;
    p.vy -= 6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.mesh.position.set(p.x, p.y, p.z);
    if (isSolid(world.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))) p.life = 0;
    if (Math.abs(p.x - player.x) < 0.5 && Math.abs(p.z - player.z) < 0.5 && p.y > player.y && p.y < player.y + 1.8) {
      hurtPlayer(2, p.x - p.vx, p.z - p.vz);
      p.life = 0;
    }
  }
  projectiles = projectiles.filter((p) => {
    if (p.life > 0) return true;
    scene.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mesh.material.dispose();
    return false;
  });
}

// Villagers live in villages: keep up to 3 per nearby village, walking around the well.
function updateVillagersSpawn() {
  if (currentWorldId !== "meadow" || !world.villagesNear) return;
  const pcx = Math.floor(player.x / 16);
  const pcz = Math.floor(player.z / 16);
  const near = world.villagesNear(pcx, pcz).filter((v) => Math.hypot(v.x - player.x, v.z - player.z) < 60);
  for (const v of near) {
    const here = mobs.filter((m) => m.type === "villager" && m.village && m.village.x === v.x && m.village.z === v.z);
    if (here.length >= 3) continue;
    const a = Math.random() * Math.PI * 2;
    const x = v.x + 0.5 + Math.cos(a) * (3 + Math.random() * 4);
    const z = v.z + 0.5 + Math.sin(a) * (3 + Math.random() * 4);
    const y = groundBelow(world, x, z, v.y + 4);
    if (y === null) continue;
    if (world.getBlock(Math.floor(x), y, Math.floor(z)) !== AIR) continue;
    const m = spawnMob("villager", x, y, z);
    m.village = { x: v.x, z: v.z, y: v.y };
  }
  for (const m of mobs) {
    if (m.type === "villager" && Math.hypot(m.x - player.x, m.z - player.z) > 70) m.dead = true;
  }
}

function updateVillager(m, dt) {
  m.timer -= dt;
  let speed = 0;
  if (m.timer <= 0) {
    m.timer = 2 + Math.random() * 4;
    m.walking = Math.random() > 0.3;
    m.yaw = Math.random() * Math.PI * 2;
  }
  const home = m.village;
  if (home && Math.hypot(m.x - home.x, m.z - home.z) > 12) faceTowards(m, home.x, home.z);
  // look at a nearby player sometimes
  const pd = Math.hypot(player.x - m.x, player.z - m.z);
  if (pd < 3.5) {
    faceTowards(m, player.x, player.z);
    speed = 0;
  } else if (m.walking) {
    speed = MOB_TYPES.villager.speed;
  }
  moveMob(m, dt, speed);
  m.mesh.position.set(m.x, m.y, m.z);
  m.mesh.rotation.y = m.yaw + Math.PI;
  const legs = m.mesh.userData.legs || [];
  m.walkPhase = (m.walkPhase || 0) + dt * speed * 4;
  legs.forEach((l, i) => { l.rotation.x = speed > 0 ? Math.sin(m.walkPhase + (i % 2) * Math.PI) * 0.5 : 0; });
}

function updateMobs(dt) {
  attackCooldown = Math.max(0, attackCooldown - dt);
  hurtCooldown = Math.max(0, hurtCooldown - dt);
  if (!player || !world) return;
  trySpawnMobs(dt);
  const day = !isNight() && currentWorldId !== "fire" && currentWorldId !== "dragon";
  for (const m of mobs) {
    m.age += dt;
    m.hurt = Math.max(0, m.hurt - dt);
    m.attack = Math.max(0, m.attack - dt);
    const def = MOB_TYPES[m.type];
    const dx = player.x - m.x;
    const dz = player.z - m.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 60 || m.y < -5) {
      m.dead = true;
      continue;
    }
    if (m.type === "shadow" && shadowInWater(m)) {
      m.wet = (m.wet || 0) + dt;
      if (!m.wasWet || m.wet > 0.5) {
        m.wasWet = true;
        m.wet = 0;
        m.hp -= 2;
        m.hurt = 0.25;
        teleportShadow(m);
        if (m.hp <= 0) {
          killMob(m);
          continue;
        }
      }
    }
    if (hazardDamageMob(m, dt)) continue;
    if (m.type === "villager" || m.type === "trader") {
      updateVillager(m, dt);
      continue;
    }
    if (m.type === "hero") {
      updateHero(m, dt);
      continue;
    }
    if (m.type === "golem") {
      updateGolem(m, dt);
      continue;
    }
    if (!def.passive && day && m.type !== "ember") {
      // night monsters burn away in daylight
      m.burn = (m.burn || 0) + dt;
      if (m.burn > 2.5) {
        burst(scene, m.x, m.y + 1, m.z, 0xff8030);
        m.dead = true;
        continue;
      }
    }
    let speed = 0;
    if (def.passive) {
      m.flee = Math.max(0, (m.flee || 0) - dt);
      if (m.flee > 0) {
        faceTowards(m, m.x - dx, m.z - dz);
        speed = def.speed * 1.8;
      } else {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = 2 + Math.random() * 4;
          m.walking = Math.random() > 0.35;
          m.yaw = Math.random() * Math.PI * 2;
        }
        speed = m.walking ? def.speed : 0;
      }
    } else if (m.type === "archer") {
      if (dist > 9) {
        faceTowards(m, player.x, player.z);
        speed = def.speed;
      } else if (dist < 5) {
        faceTowards(m, m.x - dx, m.z - dz);
        speed = def.speed * 0.8;
      } else {
        faceTowards(m, player.x, player.z);
      }
      if (dist < 14 && m.attack <= 0) {
        m.attack = 2.2;
        shootArrow(m);
      }
    } else if (m.type === "boomer") {
      faceTowards(m, player.x, player.z);
      speed = def.speed;
      if (dist < 2.6) {
        m.fuse += dt;
        if (m.fuse > 1.4) {
          m.dead = true;
          explode(m.x, m.y + 0.8, m.z, 2);
          continue;
        }
      } else {
        m.fuse = Math.max(0, m.fuse - dt * 2);
      }
      if (dist > 24) speed = 0;
    } else {
      // walker, shadow, ember and siren chase
      if (m.type === "siren") {
        m.sirenTimer = (m.sirenTimer || 0) - dt;
        if (m.sirenTimer <= 0 && dist < 40) {
          m.sirenTimer = 2.6;
          sirenSound();
        }
      }
      if (dist < 28) {
        faceTowards(m, player.x, player.z);
        speed = def.speed;
      }
      if (m.type === "shadow") {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = 4 + Math.random() * 4;
          if (dist > 6) teleportShadow(m);
        }
      }
      if (dist > 28) speed = 0;
    }
    moveMob(m, dt, speed);
    if (!def.passive && m.type !== "archer" && m.type !== "boomer" && dist < 1.5 && Math.abs(player.y - m.y) < 2.2 && m.attack <= 0) {
      m.attack = 1.2;
      hurtPlayer(def.damage, m.x, m.z);
    }
    m.mesh.position.set(m.x, m.y, m.z);
    m.mesh.rotation.y = m.yaw + Math.PI;
    const legs = m.mesh.userData.legs || [];
    m.walkPhase = (m.walkPhase || 0) + dt * speed * 4;
    legs.forEach((l, i) => { l.rotation.x = speed > 0 ? Math.sin(m.walkPhase + (i % 2) * Math.PI) * 0.6 : 0; });
    const flash = m.hurt > 0;
    const puff = m.type === "boomer" && m.fuse > 0 ? 1 + Math.sin(performance.now() / 50) * 0.08 + m.fuse * 0.15 : 1;
    m.mesh.scale.setScalar(puff);
    m.mesh.traverse((obj) => {
      if (obj.material && obj.material.emissive) obj.material.emissive.setHex(flash ? 0xaa2222 : m.type === "boomer" && m.fuse > 0 && Math.floor(performance.now() / 120) % 2 ? 0x888888 : 0x000000);
    });
  }
  for (const m of mobs) if (m.dead) removeMobMesh(m);
  mobs = mobs.filter((m) => !m.dead);
  updateProjectiles(dt);
  updateDragon(dt);

  // health regeneration
  if (hp() < MAX_HP && hp() > 0) {
    regenTimer += dt;
    if (regenTimer > 6) {
      regenTimer = 0;
      saveState.hp = Math.min(MAX_HP, hp() + 1);
    }
  }
  renderHearts();

  // lava and fire hurt the player
  const feetId = world.getBlock(Math.floor(player.x), Math.floor(player.y + 0.1), Math.floor(player.z));
  const bodyId = world.getBlock(Math.floor(player.x), Math.floor(player.y + 0.9), Math.floor(player.z));
  if (feetId === LAVA || bodyId === LAVA) hurtPlayer(2);
  else if (feetId === FIRE || bodyId === FIRE) hurtPlayer(1);
  updateBiomeNotice();

  // fall off the dragon island
  if (currentWorldId === "dragon" && player.y < 2) {
    const spot = dragonIslandSpawn();
    player.x = spot.x;
    player.y = spot.y;
    player.z = spot.z;
    player.vy = 0;
    hurtPlayer(2);
  }
}

function dragonIslandSpawn() {
  world.updateAround(0, 30);
  const y = groundBelow(world, 0.5, 30.5, 50) || 26;
  return { x: 0.5, y: y + 0.1, z: 30.5 };
}

function updateDragonBar() {
  const bar = document.getElementById("boss-bar");
  if (!bar) return;
  if (!dragon || dragon.dead || currentWorldId !== "dragon") {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  bar.querySelector("div").style.width = `${Math.max(0, (dragon.hp / MOB_TYPES.dragon.hp) * 100)}%`;
}

function ensureDragon() {
  if (currentWorldId !== "dragon" || dragon || saveState.dragonDefeated) return;
  spawnMob("dragon", 0, 36, -10);
  dragon.angle = 0;
  dragon.mode = "circle";
  dragon.modeTimer = 6;
  updateDragonBar();
}

function updateDragon(dt) {
  if (currentWorldId !== "dragon") {
    if (dragon) {
      removeMobMesh(dragon);
      dragon = null;
    }
    updateDragonBar();
    return;
  }
  ensureDragon();
  if (!dragon) return;
  const d = dragon;
  d.hurt = Math.max(0, d.hurt - dt);
  d.modeTimer -= dt;
  const px = player.x;
  const pz = player.z;
  if (d.mode === "circle") {
    d.angle += dt * 0.45;
    const tx = Math.cos(d.angle) * 24;
    const tz = Math.sin(d.angle) * 24;
    d.x += (tx - d.x) * Math.min(1, dt * 1.5);
    d.z += (tz - d.z) * Math.min(1, dt * 1.5);
    d.y += (36 + Math.sin(d.angle * 2) * 2 - d.y) * Math.min(1, dt * 2);
    d.yaw = Math.atan2(-Math.sin(d.angle), Math.cos(d.angle)) + Math.PI;
    if (d.modeTimer <= 0) {
      d.mode = "swoop";
      d.modeTimer = 4;
      d.swooped = false;
      showToast("הדרקון צולל!");
    }
  } else {
    const tx = px;
    const ty = player.y + 1.5;
    const tz = pz;
    const dx = tx - d.x;
    const dy = ty - d.y;
    const dz = tz - d.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const speed = 11;
    d.x += (dx / len) * speed * dt;
    d.y += (dy / len) * speed * dt;
    d.z += (dz / len) * speed * dt;
    d.yaw = Math.atan2(dx, dz) + Math.PI;
    if (!d.swooped && len < 3.5) {
      d.swooped = true;
      hurtPlayer(MOB_TYPES.dragon.damage, d.x, d.z);
    }
    if (d.modeTimer <= 0 || (d.swooped && len < 3)) {
      d.mode = "circle";
      d.modeTimer = 7;
      d.angle = Math.atan2(d.z, d.x);
    }
  }
  // knockback from hits
  d.x += d.kx * dt;
  d.z += d.kz * dt;
  d.kx *= 0.85;
  d.kz *= 0.85;
  d.mesh.position.set(d.x, d.y, d.z);
  d.mesh.rotation.y = d.yaw;
  const flap = Math.sin(performance.now() / 160) * 0.5;
  const wings = d.mesh.userData.wings;
  wings[0].rotation.z = flap;
  wings[1].rotation.z = -flap;
  d.mesh.traverse((obj) => {
    if (obj.material && obj.material.emissive) obj.material.emissive.setHex(d.hurt > 0 ? 0xaa2222 : 0x000000);
  });
  updateDragonBar();
}

function defeatDragon() {
  saveState.dragonDefeated = true;
  addItem(inv, DRAGON_EGG, 1);
  saveState.tokens += 50;
  refreshHotbar();
  refreshStatus();
  showToast("ניצחתם את הדרקון! קיבלתם את ביצת הדרקון ו־50 טוקנים. שער הביתה נפתח");
  beep(880);
  buildDragonExit();
  if (dragon) {
    removeMobMesh(dragon);
    dragon = null;
  }
  updateDragonBar();
  persist();
}

function buildDragonExit() {
  if (currentWorldId !== "dragon") return;
  const slice = worldSlice("dragon");
  if (slice.dragonExit) return;
  const x = -1;
  const z = 22;
  const y = (groundBelow(world, 0, z, 50) || 24);
  for (let iy = 0; iy < 5; iy++) {
    for (let ix = 0; ix < 4; ix++) {
      const edge = ix === 0 || iy === 0 || ix === 3 || iy === 4;
      world.setBlock(x + ix, y + iy, z, edge ? DRAGON_FRAME : DRAGON_PORTAL);
    }
  }
  slice.dragonExit = true;
}

// Attack instead of mining when a creature is under the crosshair.
function tryAttack() {
  if (!playing || paused || overlay || !player) return false;
  const m = mobInSight(currentWorldId === "dragon" ? 6 : 4);
  if (!m) return false;
  if (attackCooldown <= 0) {
    attackCooldown = 0.35;
    hitMob(m);
  }
  return true;
}

function villagerInSight() {
  const eye = player.eye();
  const dir = lookDir();
  let best = null;
  let bestD = 4.5;
  for (const m of mobs) {
    if (m.type !== "villager" || m.dead) continue;
    const d = rayBox(eye, dir, mobBox(m), 5);
    if (d !== null && d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

function tryTalkToVillager() {
  const trader = traderInSight();
  if (trader) {
    const day = Math.floor(dayTime + 0.5);
    if (traderGiftDay === day || trader.gifted) {
      showToast("ג'ון טלקס: כבר קיבלת ממני מתנה היום! תחזור מחר 😊");
      return true;
    }
    trader.gifted = true;
    traderGiftDay = day;
    const gifts = [[IRON_INGOT, 2, "2 מטילי ברזל"], [MEAT, 3, "3 אוכל"], [SHADOW_PEARL, 1, "פנינת הצל"], [ARROW, 4, "4 חצים"]];
    const [id, n, label] = gifts[Math.floor(Math.random() * gifts.length)];
    addItem(inv, id, n);
    saveState.tokens += 1;
    refreshHotbar();
    refreshStatus();
    beep(820);
    showToast("ג'ון טלקס נתן לכם מתנה: " + label + " וטוקן אחד!");
    persist();
    return true;
  }
  if (!villagerInSight()) return false;
  openOverlay("trade");
  return true;
}

// Trades use the tokens the player already collects.
const TRADES = [
  { give: [[WOOL, 2]], tokens: 2, text: "2 צמר ← 2 טוקנים" },
  { give: [[FEATHER, 3]], tokens: 2, text: "3 נוצות ← 2 טוקנים" },
  { give: [[BONE, 2]], tokens: 3, text: "2 עצמות ← 3 טוקנים" },
  { tokens: 3, get: [[PORK_COOKED, 2]], text: "3 טוקנים ← 2 בשר חזירון צלוי" },
  { tokens: 3, get: [[BEEF_COOKED, 2]], text: "3 טוקנים ← 2 בשר פרון צלוי" },
  { tokens: 4, get: [[BUCKET, 1]], text: "4 טוקנים ← דלי מים" },
  { tokens: 6, get: [[PICK_IRON, 1]], text: "6 טוקנים ← מכוש ברזל" },
  { tokens: 6, get: [[SWORD_IRON, 1]], text: "6 טוקנים ← חרב ברזל" },
  { tokens: 5, get: [[NIGHTSTONE, 2]], text: "5 טוקנים ← 2 אבני לילה" },
  { tokens: 4, get: [[PORTAL_FRAME, 4]], text: "4 טוקנים ← 4 מסגרות שער" },
  { tokens: 12, get: [[DIAMOND, 1]], text: "12 טוקנים ← יהלום" },
];

function renderTrade(body) {
  const rows = TRADES.map((t, i) => `<li><button type="button" class="trade-btn" data-trade="${i}">${t.text}</button></li>`).join("");
  body.innerHTML = `<h2>🧑‍🌾 הכפרי</h2><p>שלום! אפשר לסחור איתי. יש לכם ${saveState.tokens} טוקנים.</p><ul class="trade-list">${rows}</ul>`;
  body.querySelectorAll("[data-trade]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = TRADES[Number(btn.dataset.trade)];
      for (const [id, n] of t.give || []) {
        if (countItem(inv, id) < n) {
          showToast("אין לכם מספיק פריטים לעסקה הזו");
          return;
        }
      }
      if (t.tokens < 0 || (t.get && saveState.tokens < t.tokens)) {
        showToast("אין לכם מספיק טוקנים");
        return;
      }
      for (const [id, n] of t.give || []) removeItem(inv, id, n);
      if (t.get) saveState.tokens -= t.tokens;
      else saveState.tokens += t.tokens;
      for (const [id, n] of t.get || []) addItem(inv, id, n);
      refreshHotbar();
      refreshStatus();
      beep(620);
      showToast(`עסקה בוצעה: ${t.text}`);
      renderTrade(body);
      persist();
    });
  });
}

// ---------- Furnace ----------
let furnaceKey = null;
const COOK_TIME = 5;

function furnaceState(key) {
  saveState.furnaces ||= {};
  saveState.furnaces[key] ||= { input: null, output: null, progress: 0 };
  return saveState.furnaces[key];
}

function openFurnace(hit) {
  furnaceKey = `${currentWorldId}:${hit.x},${hit.y},${hit.z}`;
  furnaceState(furnaceKey);
  openOverlay("furnace");
}

function cookResult(stack) {
  return stack ? ITEMS[stack.id]?.cook || 0 : 0;
}

function updateFurnaces(dt) {
  if (!saveState?.furnaces) return;
  for (const f of Object.values(saveState.furnaces)) {
    const out = cookResult(f.input);
    if (!out) {
      f.progress = 0;
      continue;
    }
    if (f.output && (f.output.id !== out || f.output.n >= 64)) continue;
    f.progress += dt;
    if (f.progress >= COOK_TIME) {
      f.progress = 0;
      f.input.n -= 1;
      if (f.input.n <= 0) f.input = null;
      if (f.output) f.output.n += 1;
      else f.output = { id: out, n: 1 };
      if (overlay === "furnace") renderFurnace(document.getElementById("overlay-body"));
    }
  }
}

function cookSlotHtml(stack, label) {
  if (!stack) return `<span class="furnace-slot empty">${label}</span>`;
  return `<span class="furnace-slot"><img src="${itemIcon(stack.id)}" alt="${itemName(stack.id)}"><b>${stack.n}</b></span>`;
}

function renderFurnace(body) {
  const f = furnaceState(furnaceKey);
  const pct = Math.round((f.progress / COOK_TIME) * 100);
  body.innerHTML = `<h2>🔥 תנור</h2><p>מכניסים בשר נא, מחכים כמה שניות, ומוציאים בשר צלוי שממלא יותר לבבות.</p>
    <div class="furnace-row">${cookSlotHtml(f.input, "ריק")} <span class="furnace-arrow">←</span> ${cookSlotHtml(f.output, "ריק")}</div>
    <div class="furnace-progress"><div style="width:${pct}%"></div></div>
    <div class="furnace-actions">
      <button type="button" id="furnace-put">להכניס את הפריט שביד</button>
      <button type="button" id="furnace-take-in">להחזיר את מה שבפנים</button>
      <button type="button" id="furnace-take-out">לקחת את הצלוי</button>
    </div>`;
  body.querySelector("#furnace-put").addEventListener("click", () => {
    const held = heldStack();
    if (!held || !ITEMS[held.id]?.cook) {
      showToast("אפשר לצלות רק בשר נא או עוף נא");
      return;
    }
    if (f.input && f.input.id !== held.id) {
      showToast("בתנור כבר יש סוג אחר של בשר");
      return;
    }
    if (f.input) f.input.n += held.n;
    else f.input = { id: held.id, n: held.n };
    inv[selected] = null;
    refreshHotbar();
    renderFurnace(body);
    persist();
  });
  body.querySelector("#furnace-take-in").addEventListener("click", () => {
    if (f.input) addItem(inv, f.input.id, f.input.n);
    f.input = null;
    refreshHotbar();
    renderFurnace(body);
    persist();
  });
  body.querySelector("#furnace-take-out").addEventListener("click", () => {
    if (f.output) addItem(inv, f.output.id, f.output.n);
    f.output = null;
    refreshHotbar();
    renderFurnace(body);
    persist();
  });
}

function tryEat() {
  const held = heldStack();
  if (!held || ITEMS[held.id]?.kind !== "food") return false;
  if (hp() >= MAX_HP) {
    showToast("אתם כבר שבעים");
    return true;
  }
  saveState.hp = Math.min(MAX_HP, hp() + ITEMS[held.id].food);
  held.n -= 1;
  if (held.n <= 0) inv[selected] = null;
  refreshHotbar();
  renderHearts();
  beep(520);
  showToast("יאמי! החיים התמלאו קצת");
  persist();
  return true;
}

// Water placed next to lava (or lava next to water) turns the lava into nightstone.
function convertLavaNear(x, y, z) {
  let changed = 0;
  for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const bx = x + dx;
    const by = y + dy;
    const bz = z + dz;
    if (world.getBlock(bx, by, bz) !== LAVA) continue;
    let touchingWater = false;
    for (const [ax, ay, az] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (world.getBlock(bx + ax, by + ay, bz + az) === WATER) touchingWater = true;
    }
    if (touchingWater) {
      world.setBlock(bx, by, bz, NIGHTSTONE);
      changed++;
    }
  }
  if (changed) showToast("הלבה התקררה והפכה לאבן לילה!");
}


// ---------- Lava and fire hurt every creature ----------
function hazardAt(x, y, z) {
  const a = world.getBlock(Math.floor(x), Math.floor(y + 0.1), Math.floor(z));
  const b = world.getBlock(Math.floor(x), Math.floor(y + 0.9), Math.floor(z));
  if (a === LAVA || b === LAVA) return LAVA;
  if (a === FIRE || b === FIRE) return FIRE;
  return 0;
}

// Returns true if the mob died.
function hazardDamageMob(m, dt) {
  const hz = hazardAt(m.x, m.y, m.z);
  if (!hz) {
    m.hazardTimer = 0;
    return false;
  }
  if (hz === FIRE && MOB_TYPES[m.type].fireproof) return false;
  if (m.type === "hero") return false;
  m.hazardTimer = (m.hazardTimer || 0) + dt;
  if (m.hazardTimer < 0.5) return false;
  m.hazardTimer = 0;
  m.hp -= hz === LAVA ? 3 : 1;
  m.hurt = 0.25;
  if (hz === LAVA) m.vy = Math.max(m.vy || 0, 4);
  if (m.hp <= 0) {
    killMob(m);
    return true;
  }
  return false;
}

// ---------- Iron golem ----------
const HOSTILE_FOR_GOLEM = new Set(["walker", "boomer", "archer", "shadow", "siren", "ember"]);

function updateGolems() {
  if (currentWorldId !== "meadow" || !world.villagesNear || !player) return;
  const pcx = Math.floor(player.x / 16);
  const pcz = Math.floor(player.z / 16);
  const near = world.villagesNear(pcx, pcz).filter((v) => Math.hypot(v.x - player.x, v.z - player.z) < 60);
  for (const v of near) {
    const here = mobs.filter((m) => m.type === "golem" && m.village && m.village.x === v.x && m.village.z === v.z);
    if (here.length >= 1) continue;
    const x = v.x + 3.5;
    const z = v.z + 3.5;
    const y = groundBelow(world, x, z, v.y + 4);
    if (y === null) continue;
    const m = spawnMob("golem", x, y, z);
    m.village = { x: v.x, z: v.z, y: v.y };
  }
  for (const m of mobs) {
    if (m.type === "golem" && Math.hypot(m.x - player.x, m.z - player.z) > 80) m.dead = true;
  }
}

function golemStrike(m, target) {
  target.hp -= MOB_TYPES.golem.damage;
  target.hurt = 0.25;
  const dx = target.x - m.x;
  const dz = target.z - m.z;
  const len = Math.hypot(dx, dz) || 1;
  target.kx = (dx / len) * 7;
  target.kz = (dz / len) * 7;
  target.vy = Math.max(target.vy || 0, 7);
  beep(140);
  if (target.hp <= 0) killMob(target);
}

function updateGolem(m, dt) {
  let target = null;
  let best = 18;
  for (const o of mobs) {
    if (o.dead || !HOSTILE_FOR_GOLEM.has(o.type)) continue;
    const d = Math.hypot(o.x - m.x, o.z - m.z);
    if (d < best) {
      best = d;
      target = o;
    }
  }
  const pd = Math.hypot(player.x - m.x, player.z - m.z);
  let speed = 0;
  if (target) {
    faceTowards(m, target.x, target.z);
    speed = MOB_TYPES.golem.speed * 1.5;
    if (best < 2.2 && Math.abs(target.y - m.y) < 3 && m.attack <= 0) {
      m.attack = 1.0;
      golemStrike(m, target);
    }
  } else if (m.angry && hp() > 0) {
    faceTowards(m, player.x, player.z);
    speed = MOB_TYPES.golem.speed * 1.4;
    if (pd < 2.4 && Math.abs(player.y - m.y) < 3 && m.attack <= 0) {
      m.attack = 1.1;
      hurtPlayer(MOB_TYPES.golem.damage, m.x, m.z);
    }
    if (pd > 30) m.angry = false;
  } else {
    m.timer -= dt;
    if (m.timer <= 0) {
      m.timer = 3 + Math.random() * 4;
      m.walking = Math.random() > 0.4;
      m.yaw = Math.random() * Math.PI * 2;
    }
    const home = m.village;
    if (home && Math.hypot(m.x - home.x, m.z - home.z) > 14) faceTowards(m, home.x, home.z);
    speed = m.walking ? MOB_TYPES.golem.speed * 0.7 : 0;
  }
  moveMob(m, dt, speed);
  m.mesh.position.set(m.x, m.y, m.z);
  m.mesh.rotation.y = m.yaw + Math.PI;
  const legs = m.mesh.userData.legs || [];
  m.walkPhase = (m.walkPhase || 0) + dt * speed * 4;
  legs.forEach((l, i) => { l.rotation.x = speed > 0 ? Math.sin(m.walkPhase + (i % 2) * Math.PI) * 0.5 : 0; });
  const arms = m.mesh.userData.arms || [];
  arms.forEach((a, i) => { a.rotation.x = m.attack > 0.6 ? -1.2 : speed > 0 ? Math.sin(m.walkPhase + i * Math.PI) * 0.3 : 0; });
  const flash = m.hurt > 0;
  m.mesh.traverse((obj) => {
    if (obj.material && obj.material.emissive) obj.material.emissive.setHex(flash ? 0xaa2222 : 0x000000);
  });
}

// ---------- Legends: הירובריין, רוס סירנה, ג'ון טלקס ----------
let legendTimer = 6;
let heroCooldown = 20;
let sirenCooldown = 45;
let traderGiftDay = -1;

function isDuskOrNight() {
  const sunY = Math.sin(dayTime * Math.PI * 2);
  return sunY < 0.25;
}

function sirenSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    const t = ctx.currentTime;
    osc.frequency.setValueAtTime(500, t);
    osc.frequency.linearRampToValueAtTime(1100, t + 0.6);
    osc.frequency.linearRampToValueAtTime(500, t + 1.2);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1.35);
    osc.onended = () => ctx.close();
  } catch {
    // Audio is optional.
  }
}

function vanishHero(m, puffed = true) {
  if (m.dead) return;
  m.dead = true;
  if (puffed) burst(scene, m.x, m.y + 1, m.z, 0xffffff);
  heroCooldown = 60 + Math.random() * 90;
}

function updateHero(m) {
  const d = Math.hypot(player.x - m.x, player.z - m.z);
  faceTowards(m, player.x, player.z);
  m.mesh.rotation.y = m.yaw + Math.PI;
  m.mesh.position.set(m.x, m.y, m.z);
  // glowing white eyes
  m.mesh.traverse((obj) => {
    if (obj.material && obj.material.emissive && obj.material.color && obj.material.color.getHex() === 0xffffff) obj.material.emissive.setHex(0xffffff);
  });
  if (d < 14 || !isDuskOrNight() || m.age > 75 || d > 70) vanishHero(m);
}

function updateLegends(dt) {
  legendTimer -= dt;
  heroCooldown -= dt;
  sirenCooldown -= dt;
  if (legendTimer > 0) return;
  legendTimer = 5;
  if (currentWorldId !== "meadow" || !player) return;

  // הירובריין: rarely, far away, at dusk or night
  if (heroCooldown <= 0 && isDuskOrNight() && !mobs.some((m) => m.type === "hero")) {
    heroCooldown = 25;
    if (Math.random() < 0.3) {
      const spot = surfaceSpot(30, 44);
      if (spot) spawnMob("hero", spot.x, spot.y, spot.z);
    }
  }
  for (const m of mobs) if (m.type === "hero" && (!isDuskOrNight())) vanishHero(m);

  // רוס סירנה: rare night hunter
  if (sirenCooldown <= 0 && isNight() && !mobs.some((m) => m.type === "siren")) {
    sirenCooldown = 40;
    if (Math.random() < 0.35) {
      const spot = surfaceSpot(22, 34);
      if (spot) {
        spawnMob("siren", spot.x, spot.y, spot.z);
        sirenSound();
        showToast("📢 שומעים צופר מרחוק... רוס סירנה בסביבה!");
      }
    }
  }

  // ג'ון טלקס: a friendly traveler who wanders near villages
  if (world.villagesNear && !mobs.some((m) => m.type === "trader")) {
    const pcx = Math.floor(player.x / 16);
    const pcz = Math.floor(player.z / 16);
    const v = world.villagesNear(pcx, pcz).find((vv) => Math.hypot(vv.x - player.x, vv.z - player.z) < 70);
    if (v) {
      const x = v.x + 6.5;
      const z = v.z - 5.5;
      const y = groundBelow(world, x, z, v.y + 4);
      if (y !== null) {
        const m = spawnMob("trader", x, y, z);
        m.village = { x: v.x, z: v.z, y: v.y };
      }
    }
  }
  for (const m of mobs) if (m.type === "trader" && Math.hypot(m.x - player.x, m.z - player.z) > 90) m.dead = true;
}

function traderInSight() {
  const eye = player.eye();
  const dir = lookDir();
  for (const m of mobs) {
    if (m.type !== "trader" || m.dead) continue;
    const d = rayBox(eye, dir, mobBox(m), 5);
    if (d !== null) return m;
  }
  return null;
}

// ---------- פנינת הצל: throw to teleport ----------
function throwPearl() {
  const stack = heldStack();
  if (!stack || stack.id !== SHADOW_PEARL) return;
  const eye = player.eye();
  const dir = lookDir();
  let last = null;
  for (let t = 0.6; t <= 26; t += 0.4) {
    const x = eye.x + dir.x * t;
    const y = eye.y + dir.y * t - 0.012 * t * t;
    const z = eye.z + dir.z * t;
    if (y < 1 || y >= 55) break;
    const id = world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
    if (isSolid(id)) break;
    last = { x, y, z };
  }
  if (!last) {
    showToast("פנינת הצל לא מצאה לאן להגיע");
    return;
  }
  world.updateAround(last.x, last.z);
  let fy = Math.floor(last.y);
  // drop down to the ground if thrown into the air, and step up out of floors
  for (let i = 0; i < 3 && isSolid(world.getBlock(Math.floor(last.x), fy, Math.floor(last.z))); i++) fy++;
  for (let i = 0; i < 40 && fy > 1 && !isSolid(world.getBlock(Math.floor(last.x), fy - 1, Math.floor(last.z))); i++) fy--;
  const ground = world.getBlock(Math.floor(last.x), fy - 1, Math.floor(last.z));
  burst(scene, player.x, player.y + 1, player.z, 0x9a60ff);
  player.x = Math.floor(last.x) + 0.5;
  player.z = Math.floor(last.z) + 0.5;
  player.y = fy + 0.01;
  player.vy = 0;
  burst(scene, player.x, player.y + 1, player.z, 0x9a60ff);
  beep(900);
  stack.n -= 1;
  if (stack.n <= 0) inv[selected] = null;
  refreshHotbar();
  showToast("פנינת הצל שיגרה אתכם!");
  if (ground === LAVA) hurtPlayer(2);
  persist();
}

// ---------- Biome notice ----------
let lastBiome = "";
const BIOME_NAMES = { plains: "🌿 מישורי דשא", snow: "❄️ ביום שלג", desert: "🏜️ ביום מדבר", savanna: "🌾 ביום סוואנה" };
function updateBiomeNotice() {
  if (currentWorldId !== "meadow" || !world.biomeAt || !player) return;
  const b = world.biomeAt(Math.floor(player.x), Math.floor(player.z));
  if (b !== lastBiome) {
    if (lastBiome) showToast(BIOME_NAMES[b] || b);
    lastBiome = b;
  }
}

async function boot() {
  photos = await loadPhotoBlocks();
  setupHotbar();
  bindDesktop();
  bindTouch();
  bindUi();
  savedSnapshot = await loadWorld();
  continueBtn.hidden = !savedSnapshot;
  initThree();
  applyDayNight(0);
  renderer.render(scene, camera);
  if (location.hostname === "127.0.0.1") {
    window.__kubidan = {
      get player() { return player; },
      get world() { return world; },
      get state() { return saveState; },
      get inv() { return inv; },
      selectSlot,
      openOverlay,
      closeOverlay,
      travelTo,
      get mobs() { return mobs.map((m) => ({ type: m.type, x: m.x, y: m.y, z: m.z, hp: m.hp })); },
      get dragon() { return dragon ? { hp: dragon.hp, mode: dragon.mode } : null; },
      setDay(t) { dayTime = t; },
      spawnMob,
      get mobList() { return mobs; },
      biomeAt: (x, z) => world.biomeAt(x, z),
      fortressesNear: (cx, cz) => world.fortressesNear(cx, cz),
      addItem: (id, n) => addItem(inv, id, n),
      hurtPlayer,
      killMob,
      findFrame: () => findFrame((x, y, z) => world.getBlock(x, y, z), Math.floor(player.x), Math.floor(player.y), Math.floor(player.z)),
    };
  }
}

boot();
