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
export const PHOTO_BASE = 100;

export const BLOCKS = {
  [AIR]: { name: "אוויר", solid: false, opaque: false, liquid: false, placeable: false },
  [GRASS]: { name: "דשא", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 0, side: 1, bottom: 2 } },
  [DIRT]: { name: "אדמה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 2, side: 2, bottom: 2 } },
  [STONE]: { name: "אבן", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 3, side: 3, bottom: 3 } },
  [WOOD]: { name: "עץ", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 5, side: 4, bottom: 5 } },
  [LEAVES]: { name: "עלים", solid: true, opaque: false, liquid: false, placeable: true, cutout: true, tiles: { top: 6, side: 6, bottom: 6 } },
  [SAND]: { name: "חול", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 7, side: 7, bottom: 7 } },
  [PLANKS]: { name: "קרשים", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 8, side: 8, bottom: 8 } },
  [GLASS]: { name: "זכוכית", solid: true, opaque: false, liquid: false, placeable: true, glass: true, tiles: { top: 9, side: 9, bottom: 9 } },
  [WATER]: { name: "מים", solid: false, opaque: false, liquid: true, placeable: false, tiles: { top: 10, side: 10, bottom: 10 } },
  [BEDROCK]: { name: "סלע יסוד", solid: true, opaque: true, liquid: false, placeable: false, tiles: { top: 11, side: 11, bottom: 11 } },
  [COBBLE]: { name: "חלוקי אבן", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 12, side: 12, bottom: 12 } },
  [PORTAL_FRAME]: { name: "מסגרת שער", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 23, side: 23, bottom: 23 } },
  [PORTAL]: { name: "שער", solid: false, opaque: false, liquid: false, placeable: false, glass: true, tiles: { top: 24, side: 24, bottom: 24 } },
  [GIFT]: { name: "מתנה", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 25, side: 25, bottom: 25 } },
  [CHEST]: { name: "תיבת אוצר", solid: true, opaque: true, liquid: false, placeable: false, tiles: { top: 26, side: 26, bottom: 26 } },
  [SNOW]: { name: "שלג", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 16, side: 17, bottom: 2 } },
  [ICE]: { name: "קרח", solid: true, opaque: false, liquid: false, placeable: true, glass: true, tiles: { top: 18, side: 18, bottom: 18 } },
  [LAVA]: { name: "לבה", solid: false, opaque: false, liquid: true, placeable: false, tiles: { top: 19, side: 19, bottom: 19 } },
  [REDROCK]: { name: "סלע אדום", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 20, side: 20, bottom: 20 } },
  [ASH]: { name: "אפר", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 21, side: 21, bottom: 21 } },
  [BASALT]: { name: "בזלת", solid: true, opaque: true, liquid: false, placeable: true, tiles: { top: 22, side: 22, bottom: 22 } },
  [FROSTLEAF]: { name: "עלי כפור", solid: true, opaque: false, liquid: false, placeable: true, cutout: true, tiles: { top: 27, side: 27, bottom: 27 } },
  [KEY]: { name: "מפתח", solid: false, opaque: false, liquid: false, placeable: false, key: true },
};

export const HOTBAR = [GRASS, DIRT, STONE, COBBLE, WOOD, PLANKS, LEAVES, SAND, GLASS];

export const PLACEABLE = [
  GRASS, DIRT, STONE, COBBLE, WOOD, PLANKS, LEAVES, SAND, GLASS,
  PORTAL_FRAME, SNOW, ICE, REDROCK, ASH, BASALT, FROSTLEAF, GIFT,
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
    tiles: { top: 8, side: 8, bottom: 8 },
  };
}
