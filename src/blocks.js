export const CHUNK = 16;
export const HEIGHT = 56;
export const SEA = 16;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const SAND = 6;
export const PLANKS = 7;
export const GLASS = 8;
export const WATER = 9;
export const BEDROCK = 10;
export const COBBLE = 11;
export const PORTAL_FRAME = 12;
export const PORTAL = 13;
export const GIFT = 14;
export const CHEST = 15;
export const SNOW = 16;
export const ICE = 17;
export const LAVA = 18;
export const REDROCK = 19;
export const ASH = 20;
export const BASALT = 21;
export const FROSTLEAF = 22;
export const KEY = 23;
export const COAL_ORE = 24;
export const IRON_ORE = 25;
export const CRAFT_TABLE = 26;
export const DIAMOND_ORE = 27;
export const DIAMOND_BLOCK = 28;
export const NIGHTSTONE = 29;
export const GLOWSTONE = 30;
export const DRAGON_FRAME = 31;
export const DRAGON_PORTAL = 32;
export const SKYSTONE = 33;
export const FURNACE = 34;
export const SANDSTONE = 35;
export const CACTUS = 36;
export const DRY_GRASS = 37;
export const ACACIA_WOOD = 38;
export const ACACIA_LEAVES = 39;
export const FORT_BRICK = 40;
export const FIRE = 41;
export const PHOTO_BASE = 100;

// Mining fields: hardness = seconds to break by hand (Infinity = unbreakable),
// tool = the tool family that works well on it ("pickaxe" | "axe" | "sword"),
// needs = minimum pickaxe tier required for the block to drop anything (0 = none),
// drop = item id given when mined (defaults to the block itself; null = nothing).
export const BLOCKS = {
  [AIR]: { name: "אוויר", solid: false, opaque: false, liquid: false, placeable: false },
  [GRASS]: { name: "דשא", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 0, side: 1, bottom: 2 }, hardness: 0.6, drop: DIRT },
  [DIRT]: { name: "אדמה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 2, side: 2, bottom: 2 }, hardness: 0.5 },
  [STONE]: { name: "אבן", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 3, side: 3, bottom: 3 }, hardness: 1.6, tool: "pickaxe", needs: 1, drop: COBBLE },
  [WOOD]: { name: "עץ", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 5, side: 4, bottom: 5 }, hardness: 1.5, tool: "axe" },
  [LEAVES]: { name: "עלים", solid: true, opaque: false, liquid: false, placeable: true, cutout: true, tiles: { top: 6, side: 6, bottom: 6 }, hardness: 0.3, tool: "sword" },
  [SAND]: { name: "חול", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 7, side: 7, bottom: 7 }, hardness: 0.5 },
  [PLANKS]: { name: "קרשים", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 8, side: 8, bottom: 8 }, hardness: 1.3, tool: "axe" },
  [GLASS]: { name: "זכוכית", solid: true, opaque: false, liquid: false, placeable: true, glass: true, tiles: { top: 9, side: 9, bottom: 9 }, hardness: 0.35, drop: null },
  [WATER]: { name: "מים", solid: false, opaque: false, liquid: true, placeable: false, tiles: { top: 10, side: 10, bottom: 10 } },
  [BEDROCK]: { name: "סלע יסוד", solid: true, opaque: true, liquid: false, placeable: false, tiles: { top: 11, side: 11, bottom: 11 }, hardness: Infinity },
  [COBBLE]: { name: "חלוקי אבן", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 12, side: 12, bottom: 12 }, hardness: 1.8, tool: "pickaxe", needs: 1 },
  [PORTAL_FRAME]: { name: "מסגרת שער", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 23, side: 23, bottom: 23 }, hardness: 1.5, tool: "pickaxe" },
  [PORTAL]: { name: "שער", solid: false, opaque: false, liquid: false, placeable: false, glass: true, tiles: { top: 24, side: 24, bottom: 24 }, hardness: Infinity },
  [GIFT]: { name: "מתנה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 25, side: 25, bottom: 25 }, hardness: 0.4 },
  [CHEST]: { name: "תיבת אוצר", solid: true, opaque: true, liquid: false, placeable: false, tiles: { top: 26, side: 26, bottom: 26 }, hardness: 1.2, tool: "axe" },
  [SNOW]: { name: "שלג", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 16, side: 17, bottom: 2 }, hardness: 0.4 },
  [ICE]: { name: "קרח", solid: true, opaque: false, liquid: false, placeable: true, glass: true, tiles: { top: 18, side: 18, bottom: 18 }, hardness: 0.6, tool: "pickaxe" },
  [LAVA]: { name: "לבה", solid: false, opaque: false, liquid: true, placeable: false, tiles: { top: 19, side: 19, bottom: 19 } },
  [REDROCK]: { name: "סלע אדום", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 20, side: 20, bottom: 20 }, hardness: 1.6, tool: "pickaxe", needs: 1 },
  [ASH]: { name: "אפר", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 21, side: 21, bottom: 21 }, hardness: 0.5 },
  [BASALT]: { name: "בזלת", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 22, side: 22, bottom: 22 }, hardness: 2.0, tool: "pickaxe", needs: 1 },
  [FROSTLEAF]: { name: "עלי כפור", solid: true, opaque: false, liquid: false, placeable: true, cutout: true, tiles: { top: 27, side: 27, bottom: 27 }, hardness: 0.3, tool: "sword" },
  [DIAMOND_ORE]: { name: "עפרת יהלום", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 32, side: 32, bottom: 32 }, hardness: 3.0, tool: "pickaxe", needs: 3, drop: 207 },
  [DIAMOND_BLOCK]: { name: "בלוק יהלום", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 33, side: 33, bottom: 33 }, hardness: 4.0, tool: "pickaxe", needs: 3 },
  [NIGHTSTONE]: { name: "אבן לילה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 34, side: 34, bottom: 34 }, hardness: 5.0, tool: "pickaxe", needs: 3 },
  [GLOWSTONE]: { name: "אבן זוהרת", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 35, side: 35, bottom: 35 }, hardness: 0.4 },
  [DRAGON_FRAME]: { name: "מסגרת דרקון", solid: true, opaque: true, liquid: false, placeable: false, tiles: { top: 36, side: 36, bottom: 36 }, hardness: Infinity },
  [DRAGON_PORTAL]: { name: "שער הדרקון", solid: false, opaque: false, liquid: false, placeable: false, glass: true, tiles: { top: 37, side: 37, bottom: 37 }, hardness: Infinity },
  [SKYSTONE]: { name: "אבן שמיים", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 38, side: 38, bottom: 38 }, hardness: 1.8, tool: "pickaxe", needs: 1 },
  [FURNACE]: { name: "תנור", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 40, side: 39, bottom: 40 }, hardness: 2.2, tool: "pickaxe", needs: 1 },
  [SANDSTONE]: { name: "אבן חול", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 42, side: 41, bottom: 42 }, hardness: 1.2, tool: "pickaxe", needs: 1 },
  [CACTUS]: { name: "קקטוס", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 44, side: 43, bottom: 44 }, hardness: 0.4 },
  [DRY_GRASS]: { name: "דשא יבש", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 45, side: 46, bottom: 2 }, hardness: 0.6, drop: DIRT },
  [ACACIA_WOOD]: { name: "עץ סוואנה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 48, side: 47, bottom: 48 }, hardness: 1.5, tool: "axe" },
  [ACACIA_LEAVES]: { name: "עלי סוואנה", solid: true, opaque: false, liquid: false, placeable: true, cutout: true, tiles: { top: 49, side: 49, bottom: 49 }, hardness: 0.3, tool: "sword" },
  [FORT_BRICK]: { name: "לבני מבצר", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 50, side: 50, bottom: 50 }, hardness: 2.4, tool: "pickaxe", needs: 1 },
  [FIRE]: { name: "אש", solid: false, opaque: false, liquid: false, placeable: false, cutout: true, tiles: { top: 51, side: 51, bottom: 51 }, hardness: Infinity },
  [KEY]: { name: "מפתח", solid: false, opaque: false, liquid: false, placeable: false, key: true },
  [COAL_ORE]: { name: "עפרת פחם", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 28, side: 28, bottom: 28 }, hardness: 2.2, tool: "pickaxe", needs: 1 },
  [IRON_ORE]: { name: "עפרת ברזל", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 29, side: 29, bottom: 29 }, hardness: 2.6, tool: "pickaxe", needs: 2 },
  [CRAFT_TABLE]: { name: "שולחן יצירה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 30, side: 31, bottom: 8 }, hardness: 1.3, tool: "axe" },
};

export const HOTBAR = [GRASS, DIRT, STONE, COBBLE, WOOD, PLANKS, LEAVES, SAND, GLASS];

export const PLACEABLE = [
  GRASS, DIRT, STONE, COBBLE, WOOD, PLANKS, LEAVES, SAND, GLASS,
  PORTAL_FRAME, SNOW, ICE, REDROCK, ASH, BASALT, FROSTLEAF, GIFT,
  COAL_ORE, IRON_ORE, CRAFT_TABLE,
  DIAMOND_ORE, DIAMOND_BLOCK, NIGHTSTONE, GLOWSTONE, SKYSTONE, FURNACE,
  SANDSTONE, CACTUS, DRY_GRASS, ACACIA_WOOD, ACACIA_LEAVES, FORT_BRICK,
];

export function isSolid(id) {
  return Boolean(BLOCKS[id]?.solid);
}

export function isOpaque(id) {
  return Boolean(BLOCKS[id]?.opaque);
}

export function isLiquid(id) {
  return Boolean(BLOCKS[id]?.liquid);
}

export function tileFor(id, face) {
  const tiles = BLOCKS[id]?.tiles;
  if (!tiles) return 2;
  if (face === 2) return tiles.top;
  if (face === 3) return tiles.bottom;
  return tiles.side;
}

export function registerPhotoBlock(id, name) {
  BLOCKS[id] = {
    name,
    solid: true,
    opaque: true,
    liquid: false,
    placeable: true,
    photo: true,
    hardness: 0.8,
    tiles: { top: 8, side: 8, bottom: 8 },
  };
}
