// Items, tools, inventory stacks and crafting recipes for קובי דהן.
import {
  BLOCKS,
  COAL_ORE,
  COBBLE,
  CRAFT_TABLE,
  IRON_ORE,
  DIAMOND_BLOCK,
  PHOTO_BASE,
  FURNACE,
  PLANKS,
  WOOD,
} from "./blocks.js";

export const STICK = 200;
export const PICK_WOOD = 201;
export const PICK_STONE = 202;
export const PICK_IRON = 203;
export const SWORD_WOOD = 204;
export const SWORD_STONE = 205;
export const SWORD_IRON = 206;
export const DIAMOND = 207;
export const PICK_DIAMOND = 208;
export const SWORD_DIAMOND = 209;
export const MEAT = 210;
export const WOOL = 211;
export const FEATHER = 212;
export const BONE = 213;
export const DRAGON_EGG = 214;
export const ARROW = 215;
export const BUCKET = 216;
export const PORK_RAW = 217;
export const BEEF_RAW = 218;
export const MUTTON_RAW = 219;
export const CHICKEN_RAW = 220;
export const PORK_COOKED = 221;
export const BEEF_COOKED = 222;
export const MUTTON_COOKED = 223;
export const CHICKEN_COOKED = 224;
export const IRON_INGOT = 225;
export const SHADOW_PEARL = 226;
export const SIREN_SHARD = 227;

export const STACK_MAX = 64;
export const INV_SIZE = 36;
export const HOTBAR_SIZE = 9;

// tier: 1 wood, 2 stone, 3 iron. speed: mining multiplier on the matching block family.
export const ITEMS = {
  [STICK]: { name: "מקל", kind: "material" },
  [PICK_WOOD]: { name: "מכוש עץ", kind: "tool", tool: "pickaxe", tier: 1, speed: 2.5, durability: 60, icon: { shape: "pick", color: "#b98a4a" } },
  [PICK_STONE]: { name: "מכוש אבן", kind: "tool", tool: "pickaxe", tier: 2, speed: 4, durability: 132, icon: { shape: "pick", color: "#8d959e" } },
  [PICK_IRON]: { name: "מכוש ברזל", kind: "tool", tool: "pickaxe", tier: 3, speed: 6, durability: 250, icon: { shape: "pick", color: "#e2e6ea" } },
  [SWORD_WOOD]: { name: "חרב עץ", kind: "tool", tool: "sword", tier: 1, speed: 2, damage: 4, durability: 60, icon: { shape: "sword", color: "#b98a4a" } },
  [SWORD_STONE]: { name: "חרב אבן", kind: "tool", tool: "sword", tier: 2, speed: 2.5, damage: 5, durability: 132, icon: { shape: "sword", color: "#8d959e" } },
  [SWORD_IRON]: { name: "חרב ברזל", kind: "tool", tool: "sword", tier: 3, speed: 3, damage: 6, durability: 250, icon: { shape: "sword", color: "#e2e6ea" } },
  [DIAMOND]: { name: "יהלום", kind: "gem" },
  [PICK_DIAMOND]: { name: "מכוש יהלום", kind: "tool", tool: "pickaxe", tier: 4, speed: 8, durability: 600, icon: { shape: "pick", color: "#5fe3ee" } },
  [SWORD_DIAMOND]: { name: "חרב יהלום", kind: "tool", tool: "sword", tier: 4, speed: 3.5, damage: 8, durability: 600, icon: { shape: "sword", color: "#5fe3ee" } },
  [MEAT]: { name: "אוכל", kind: "food", food: 6 },
  [WOOL]: { name: "צמר", kind: "material" },
  [FEATHER]: { name: "נוצה", kind: "material" },
  [BONE]: { name: "עצם", kind: "material" },
  [DRAGON_EGG]: { name: "ביצת הדרקון", kind: "trophy" },
  [ARROW]: { name: "חץ", kind: "material" },
  [BUCKET]: { name: "דלי מים", kind: "bucket" },
  [PORK_RAW]: { name: "בשר חזירון נא", kind: "food", food: 3, cook: PORK_COOKED, tint: "#f0a0a8" },
  [BEEF_RAW]: { name: "בשר פרון נא", kind: "food", food: 3, cook: BEEF_COOKED, tint: "#d8605a" },
  [MUTTON_RAW]: { name: "בשר כבשון נא", kind: "food", food: 3, cook: MUTTON_COOKED, tint: "#e88a8a" },
  [CHICKEN_RAW]: { name: "עוף נא", kind: "food", food: 2, cook: CHICKEN_COOKED, tint: "#f2c6b0" },
  [PORK_COOKED]: { name: "בשר חזירון צלוי", kind: "food", food: 8, tint: "#b5652f" },
  [BEEF_COOKED]: { name: "בשר פרון צלוי", kind: "food", food: 8, tint: "#8a4522" },
  [MUTTON_COOKED]: { name: "בשר כבשון צלוי", kind: "food", food: 7, tint: "#a05a30" },
  [CHICKEN_COOKED]: { name: "עוף צלוי", kind: "food", food: 6, tint: "#d69a4a" },
  [IRON_INGOT]: { name: "מטיל ברזל", kind: "ingot" },
  [SHADOW_PEARL]: { name: "פנינת הצל", kind: "pearl" },
  [SIREN_SHARD]: { name: "רסיס צופר", kind: "shard" },
};

export function isTool(id) {
  return ITEMS[id]?.kind === "tool";
}

export function isPhoto(id) {
  return id >= PHOTO_BASE && id < STICK;
}

export function itemName(id) {
  return ITEMS[id]?.name || BLOCKS[id]?.name || "פריט";
}

export function maxDurability(id) {
  return ITEMS[id]?.durability || 0;
}

export function isPlaceableItem(id) {
  return Boolean(BLOCKS[id]?.placeable) && !ITEMS[id];
}

export function stackLimit(id) {
  return isTool(id) ? 1 : STACK_MAX;
}

export function makeStack(id, n = 1, d) {
  const stack = { id, n };
  if (isTool(id)) {
    stack.n = 1;
    stack.d = d ?? maxDurability(id);
  }
  return stack;
}

function validStack(stack) {
  if (!stack || typeof stack !== "object") return null;
  const id = Number(stack.id);
  const n = Math.floor(Number(stack.n));
  if (!Number.isFinite(id) || !Number.isFinite(n) || n <= 0) return null;
  if (!ITEMS[id] && !BLOCKS[id]) return null;
  const out = { id, n: Math.min(n, stackLimit(id)) };
  if (isTool(id)) {
    const d = Math.floor(Number(stack.d));
    out.d = Number.isFinite(d) ? Math.max(1, Math.min(d, maxDurability(id))) : maxDurability(id);
  }
  return out;
}

export function normalizeInventory(list) {
  const inv = new Array(INV_SIZE).fill(null);
  if (!Array.isArray(list)) return inv;
  for (let i = 0; i < INV_SIZE; i++) inv[i] = validStack(list[i]);
  return inv;
}

export function countItem(inv, id) {
  let total = 0;
  for (const s of inv) if (s && s.id === id) total += s.n;
  return total;
}

// Adds items; returns how many did not fit.
export function addItem(inv, id, n = 1, d) {
  let left = n;
  const limit = stackLimit(id);
  if (!isTool(id)) {
    for (let i = 0; i < inv.length && left > 0; i++) {
      const s = inv[i];
      if (s && s.id === id && s.n < limit) {
        const take = Math.min(limit - s.n, left);
        s.n += take;
        left -= take;
      }
    }
  }
  // Prefer the hotbar for new stacks.
  const order = [...Array(HOTBAR_SIZE).keys(), ...Array(INV_SIZE - HOTBAR_SIZE).keys()].map((v, i) => (i < HOTBAR_SIZE ? v : v + HOTBAR_SIZE));
  for (const i of order) {
    if (left <= 0) break;
    if (inv[i]) continue;
    const take = Math.min(limit, left);
    inv[i] = makeStack(id, take, d);
    left -= take;
  }
  return left;
}

export function removeItem(inv, id, n = 1) {
  let left = n;
  for (let i = inv.length - 1; i >= 0 && left > 0; i--) {
    const s = inv[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(s.n, left);
    s.n -= take;
    left -= take;
    if (s.n <= 0) inv[i] = null;
  }
  return n - left;
}

// Uses up one durability point of the tool in slot i. Returns true if the tool broke.
export function wearTool(inv, i) {
  const s = inv[i];
  if (!s || !isTool(s.id)) return false;
  s.d = (s.d ?? maxDurability(s.id)) - 1;
  if (s.d <= 0) {
    inv[i] = null;
    return true;
  }
  return false;
}

// ---------- Mining rules ----------

// Returns { time, drops, tier, wrongTool } for breaking block id while holding item heldId.
export function miningInfo(blockId, heldId) {
  const def = BLOCKS[blockId];
  if (!def || !Number.isFinite(def.hardness ?? 1)) return { time: Infinity, drops: false, tier: 0 };
  const base = def.hardness ?? 1;
  const held = ITEMS[heldId];
  const needs = def.needs || 0;
  const pickTier = held?.tool === "pickaxe" ? held.tier : 0;
  let speed = 1;
  if (held && def.tool && held.tool === def.tool) speed = held.speed;
  else if (held?.tool === "sword" && def.tool === "sword") speed = held.speed;
  let time = base / speed;
  const drops = pickTier >= needs;
  if (!drops) time = base * 3.2; // bare hands (or the wrong tool) struggle on hard rock
  return { time, drops, tier: pickTier, needsTool: needs > 0 && !drops };
}

export function dropFor(blockId) {
  const def = BLOCKS[blockId];
  if (!def) return null;
  if (def.drop === null) return null;
  return def.drop ?? blockId;
}

// ---------- Recipes ----------
// shaped: pattern rows with single-letter keys; shapeless: list of ids.
export const RECIPES = [
  { out: [PLANKS, 4], shapeless: [WOOD], text: "בול עץ אחד ← 4 קרשים" },
  { out: [STICK, 4], shaped: ["P", "P"], key: { P: PLANKS }, text: "2 קרשים אחד מעל השני ← 4 מקלות" },
  { out: [CRAFT_TABLE, 1], shaped: ["PP", "PP"], key: { P: PLANKS }, text: "4 קרשים בריבוע 2×2 ← שולחן יצירה" },
  { out: [PICK_WOOD, 1], shaped: ["PPP", ".S.", ".S."], key: { P: PLANKS, S: STICK }, text: "3 קרשים בשורה למעלה, 2 מקלות באמצע למטה ← מכוש עץ" },
  { out: [PICK_STONE, 1], shaped: ["CCC", ".S.", ".S."], key: { C: COBBLE, S: STICK }, text: "3 חלוקי אבן למעלה, 2 מקלות באמצע ← מכוש אבן" },
  { out: [PICK_IRON, 1], shaped: ["III", ".S.", ".S."], key: { I: IRON_ORE, S: STICK }, text: "3 עפרות ברזל למעלה, 2 מקלות באמצע ← מכוש ברזל" },
  { out: [SWORD_WOOD, 1], shaped: ["P", "P", "S"], key: { P: PLANKS, S: STICK }, text: "2 קרשים ומקל מתחתיהם בטור ← חרב עץ" },
  { out: [SWORD_STONE, 1], shaped: ["C", "C", "S"], key: { C: COBBLE, S: STICK }, text: "2 חלוקי אבן ומקל מתחתיהם ← חרב אבן" },
  { out: [SWORD_IRON, 1], shaped: ["I", "I", "S"], key: { I: IRON_ORE, S: STICK }, text: "2 עפרות ברזל ומקל מתחתיהם ← חרב ברזל" },
  { out: [PICK_DIAMOND, 1], shaped: ["DDD", ".S.", ".S."], key: { D: DIAMOND, S: STICK }, text: "3 יהלומים למעלה, 2 מקלות באמצע ← מכוש יהלום" },
  { out: [SWORD_DIAMOND, 1], shaped: ["D", "D", "S"], key: { D: DIAMOND, S: STICK }, text: "2 יהלומים ומקל מתחתיהם ← חרב יהלום" },
  { out: [DIAMOND_BLOCK, 1], shaped: ["DD", "DD"], key: { D: DIAMOND }, text: "4 יהלומים בריבוע 2×2 ← בלוק יהלום" },
  { out: [DIAMOND, 4], shapeless: [DIAMOND_BLOCK], text: "בלוק יהלום ← 4 יהלומים" },
  { out: [FURNACE, 1], shaped: ["CCC", "C.C", "CCC"], key: { C: COBBLE }, text: "8 חלוקי אבן מסביב ← תנור (צולים בו בשר נא)" },
  { out: [BUCKET, 1], shaped: ["I.I", ".I."], key: { I: IRON_ORE }, text: "3 עפרות ברזל בצורת V ← דלי מים (שופכים מים ליד לבה ומקבלים אבן לילה)" },
  { out: [IRON_INGOT, 1], shapeless: [IRON_ORE, COAL_ORE], text: "עפרת ברזל ופחם ← מטיל ברזל (אפשר גם להשיג מגולם הברזל). מטילי ברזל עובדים כמו עפרת ברזל ביצירה" },
];

function patternGrid(recipe) {
  return recipe.shaped.map((row) => [...row].map((ch) => (ch === "." ? 0 : recipe.key[ch])));
}

function trim(grid, size) {
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) continue;
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
      minC = Math.min(minC, c);
      maxC = Math.max(maxC, c);
    }
  }
  if (maxR < 0) return [];
  const out = [];
  for (let r = minR; r <= maxR; r++) out.push(grid[r].slice(minC, maxC + 1));
  return out;
}

function sameShape(a, b) {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;
    for (let c = 0; c < a[r].length; c++) if (a[r][c] !== b[r][c]) return false;
  }
  return true;
}

function mirror(shape) {
  return shape.map((row) => [...row].reverse());
}

// grid: array of size*size stacks (or null). Returns recipe or null.
export function matchRecipe(grid, size) {
  const cells = [];
  for (let i = 0; i < size * size; i++) {
    const id = grid[i]?.id || 0;
    cells.push(id === IRON_INGOT ? IRON_ORE : id);
  }
  const square = [];
  for (let r = 0; r < size; r++) square.push(cells.slice(r * size, r * size + size));
  const shape = trim(square, size);
  if (!shape.length) return null;
  const present = cells.filter(Boolean).sort((a, b) => a - b);
  for (const recipe of RECIPES) {
    if (recipe.shapeless) {
      const want = [...recipe.shapeless].sort((a, b) => a - b);
      if (want.length === present.length && want.every((v, i) => v === present[i])) return recipe;
      continue;
    }
    const want = patternGrid(recipe);
    if (sameShape(shape, want) || sameShape(shape, mirror(want))) return recipe;
  }
  return null;
}

// Removes one item from each filled crafting cell.
export function consumeCraft(grid, size) {
  for (let i = 0; i < size * size; i++) {
    const s = grid[i];
    if (!s) continue;
    s.n -= 1;
    if (s.n <= 0) grid[i] = null;
  }
}

export function recipeIconId(recipe) {
  return recipe.out[0];
}

export { COAL_ORE };
