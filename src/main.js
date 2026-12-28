import * as THREE from "three";
import { AIR, BEDROCK, BLOCKS, HOTBAR, WATER, isSolid, tileFor } from "./blocks.js";
import { Player, raycast } from "./player.js";
import { clearWorld, loadWorld, saveWorld } from "./save.js";
import { createAtlasCanvas, drawHotbarIcon } from "./textures.js";
import { World } from "./world.js";

const canvas = document.getElementById("game");
const startEl = document.getElementById("start");
const pauseEl = document.getElementById("pause");
const hudEl = document.getElementById("hud");
const hotbarEl = document.getElementById("hotbar");
const statusEl = document.getElementById("status");
const crosshairEl = document.getElementById("crosshair");
const touchEl = document.getElementById("touch");
const continueBtn = document.getElementById("btn-continue");

const keys = new Set();
const input = { x: 0, z: 0, jump: false };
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
let actionCooldown = 0;

function isTouchDevice() {
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function setupHotbar() {
  hotbarEl.innerHTML = "";
  HOTBAR.forEach((id, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot" + (i === selected ? " active" : "");
    btn.title = BLOCKS[id].name;
    const img = document.createElement("img");
    img.alt = BLOCKS[id].name;
    img.src = drawHotbarIcon(tileFor(id, 2));
    const num = document.createElement("span");
    num.textContent = String(i + 1);
    btn.append(img, num);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectSlot(i);
    });
    hotbarEl.append(btn);
  });
}

function selectSlot(i) {
  selected = (i + HOTBAR.length) % HOTBAR.length;
  [...hotbarEl.children].forEach((el, idx) => el.classList.toggle("active", idx === selected));
  statusEl.textContent = BLOCKS[HOTBAR[selected]].name;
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

  return texture;
}

function applyDayNight(dt) {
  dayTime = (dayTime + dt / 180) % 1;
  const angle = dayTime * Math.PI * 2;
  const sunY = Math.sin(angle);
  const sunX = Math.cos(angle);
  sun.position.set(sunX * 60, Math.max(8, sunY * 70), 24);
  const day = THREE.MathUtils.clamp(sunY * 0.7 + 0.35, 0.08, 1);
  const sky = new THREE.Color().setHSL(0.58, 0.45, 0.18 + day * 0.42);
  if (sunY < 0.15) sky.lerp(new THREE.Color(0xf0a36a), THREE.MathUtils.clamp(0.15 - sunY, 0, 0.35));
  if (sunY < -0.05) sky.set(0x0b1424);
  scene.background = sky;
  scene.fog.color.copy(sky);
  sun.intensity = 0.15 + day * 0.95;
  hemi.intensity = 0.25 + day * 0.7;
  ambient.intensity = 0.08 + day * 0.16;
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

  if (world) {
    for (const chunk of world.chunks.values()) world.disposeChunk(chunk);
    world.chunks.clear();
  }

  let seed = (Math.random() * 1e9) | 0;
  let savedPlayer = null;
  const atlas = createAtlasCanvas();
  const texture = new THREE.CanvasTexture(atlas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  world = new World(scene, texture, seed);

  if (!fresh) {
    const saved = savedSnapshot || (await loadWorld());
    if (saved?.seed) {
      seed = saved.seed;
      world.seed = seed;
      world.loadEdits(saved.edits);
      savedPlayer = saved.player || null;
    }
  } else {
    await clearWorld();
    savedSnapshot = null;
  }

  world.updateAround(0, 0);
  const spawn = world.findSpawn();
  player = new Player(savedPlayer || spawn);
  if (savedPlayer) {
    player.yaw = savedPlayer.yaw || 0;
    player.pitch = savedPlayer.pitch || 0;
  }
  world.updateAround(player.x, player.z);
  selectSlot(selected);
  lastTime = performance.now();
  if (!touchMode) canvas.requestPointerLock?.();
  requestAnimationFrame(loop);
}

function currentSave() {
  return {
    ...world.serialize(),
    player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
  };
}

async function persist() {
  if (!world || !player) return;
  savedSnapshot = currentSave();
  await saveWorld(savedSnapshot);
}

function loop(now) {
  if (!playing) return;
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  if (!paused) {
    applyDayNight(dt);
    updateInput();
    player.update(dt, input, world);
    world.updateAround(player.x, player.z);
    updateCamera();
    updateTarget(dt);
    saveTimer += dt;
    if (saveTimer > 4) {
      saveTimer = 0;
      persist();
    }
  }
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
  input.jump = keys.has("Space") || input.jumpTouch;
}

function updateCamera() {
  const eye = player.eye();
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(player.yaw);
  camera.rotateX(-player.pitch);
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
  if (actionCooldown > 0) return;
  if ((breakHeld || pendingBreak) && hit && hit.id !== BEDROCK) {
    world.setBlock(hit.x, hit.y, hit.z, AIR);
    pendingBreak = false;
    actionCooldown = touchMode ? 0.18 : 0.12;
    persist();
  } else if ((placeHeld || pendingPlace) && hit) {
    pendingPlace = false;
    const id = HOTBAR[selected];
    const tx = hit.nx;
    const ty = hit.ny;
    const tz = hit.nz;
    const current = world.getBlock(tx, ty, tz);
    if ((current === AIR || current === WATER) && !player.intersectsBlock(tx, ty, tz) && isSolid(id)) {
      world.setBlock(tx, ty, tz, id);
      actionCooldown = touchMode ? 0.18 : 0.12;
      persist();
    }
  }
}

function lookBy(dx, dy) {
  player.yaw -= dx * 0.0024;
  player.pitch += dy * 0.0024;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
}

function showPause() {
  if (!playing) return;
  paused = true;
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
  startEl.hidden = false;
  continueBtn.hidden = !savedSnapshot;
  document.exitPointerLock?.();
}

function bindDesktop() {
  window.addEventListener("keydown", (e) => {
    if (!playing) return;
    keys.add(e.code);
    if (e.code === "Escape") {
      if (paused) resumeGame();
      else showPause();
    }
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= HOTBAR.length) selectSlot(n - 1);
    }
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
    if (!playing || paused) return;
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
  jumpBtn.addEventListener("pointerup", () => {
    input.jumpTouch = false;
  });
  breakBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    breakHeld = true;
    pendingBreak = true;
  });
  breakBtn.addEventListener("pointerup", () => {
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
  document.getElementById("btn-pause-touch").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    showPause();
  });
}

function bindUi() {
  document.getElementById("btn-play").addEventListener("click", () => startGame({ fresh: !savedSnapshot }));
  continueBtn.addEventListener("click", () => startGame({ fresh: false }));
  document.getElementById("btn-new").addEventListener("click", () => startGame({ fresh: true }));
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-menu").addEventListener("click", backToMenu);
  window.addEventListener("resize", () => {
    if (!renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener("beforeunload", () => {
    if (world && player) {
      const data = currentSave();
      localStorage.setItem("kubiolam-world", JSON.stringify(data));
    }
  });
}

async function boot() {
  setupHotbar();
  bindDesktop();
  bindTouch();
  bindUi();
  savedSnapshot = await loadWorld();
  continueBtn.hidden = !savedSnapshot;
  initThree();
  applyDayNight(0);
  renderer.render(scene, camera);
}

boot();
