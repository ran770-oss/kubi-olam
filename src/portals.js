import { AIR, DRAGON_FRAME, DRAGON_PORTAL, NIGHTSTONE, PORTAL, PORTAL_FRAME } from "./blocks.js";

export function isFrameBlock(id) {
  return id === PORTAL_FRAME || id === NIGHTSTONE;
}

function borderOk(getBlock, axis, ox, oy, oz, w, h, frameTest = isFrameBlock) {
  for (let iy = 0; iy < h; iy++) {
    for (let ix = 0; ix < w; ix++) {
      const edge = ix === 0 || iy === 0 || ix === w - 1 || iy === h - 1;
      const x = axis === "x" ? ox + ix : ox;
      const z = axis === "x" ? oz : oz + ix;
      const id = getBlock(x, oy + iy, z);
      if (edge) {
        if (!frameTest(id)) return false;
      } else if (id !== AIR && id !== PORTAL) {
        return false;
      }
    }
  }
  return true;
}

export function findFrame(getBlock, x, y, z, frameTest = isFrameBlock) {
  for (const axis of ["x", "z"]) {
    for (let w = 4; w <= 8; w++) {
      for (let h = 5; h <= 8; h++) {
        for (let oy = y - h + 1; oy <= y; oy++) {
          for (let along = -w + 1; along <= 0; along++) {
            const ox = axis === "x" ? x + along : x;
            const oz = axis === "z" ? z + along : z;
            if (!borderOk(getBlock, axis, ox, oy, oz, w, h, frameTest)) continue;
            const insideX = axis === "x" ? x > ox && x < ox + w - 1 : x === ox;
            const insideZ = axis === "z" ? z > oz && z < oz + w - 1 : z === oz;
            const onBorder =
              (axis === "x" ? x >= ox && x <= ox + w - 1 : x === ox) &&
              (axis === "z" ? z >= oz && z <= oz + w - 1 : z === oz) &&
              y >= oy &&
              y <= oy + h - 1;
            if (!onBorder && !(insideX && insideZ && y > oy && y < oy + h - 1)) continue;
            let night = 0;
            for (let iy = 0; iy < h; iy++) {
              for (let ix = 0; ix < w; ix++) {
                const edge = ix === 0 || iy === 0 || ix === w - 1 || iy === h - 1;
                if (!edge) continue;
                const fx = axis === "x" ? ox + ix : ox;
                const fz = axis === "x" ? oz : oz + ix;
                if (getBlock(fx, oy + iy, fz) === NIGHTSTONE) night++;
              }
            }
            return { axis, ox, oy, oz, w, h, night };
          }
        }
      }
    }
  }
  return null;
}

export function fillPortal(world, frame) {
  const cells = [];
  for (let iy = 1; iy < frame.h - 1; iy++) {
    for (let ix = 1; ix < frame.w - 1; ix++) {
      const x = frame.axis === "x" ? frame.ox + ix : frame.ox;
      const z = frame.axis === "x" ? frame.oz : frame.oz + ix;
      world.setBlock(x, frame.oy + iy, z, PORTAL);
      cells.push([x, frame.oy + iy, z]);
    }
  }
  return cells;
}

export function portalAt(portals, x, y, z) {
  return portals.find((portal) => portal.cells.some((cell) => cell[0] === x && cell[1] === y && cell[2] === z)) || null;
}

export function buildReturnPortal(world, x, y, z) {
  const frame = { axis: "x", ox: x, oy: y, oz: z, w: 4, h: 5 };
  for (let iy = 0; iy < frame.h; iy++) {
    for (let ix = 0; ix < frame.w; ix++) {
      const edge = ix === 0 || iy === 0 || ix === frame.w - 1 || iy === frame.h - 1;
      world.setBlock(frame.ox + ix, frame.oy + iy, frame.oz, edge ? PORTAL_FRAME : AIR);
    }
  }
  const cells = fillPortal(world, frame);
  return { ...frame, cells };
}

export function findDragonFrame(getBlock, x, y, z) {
  return findFrame(getBlock, x, y, z, (id) => id === DRAGON_FRAME);
}

export function fillDragonPortal(world, frame) {
  const cells = [];
  for (let iy = 1; iy < frame.h - 1; iy++) {
    for (let ix = 1; ix < frame.w - 1; ix++) {
      const x = frame.axis === "x" ? frame.ox + ix : frame.ox;
      const z = frame.axis === "x" ? frame.oz : frame.oz + ix;
      world.setBlock(x, frame.oy + iy, z, DRAGON_PORTAL);
      cells.push([x, frame.oy + iy, z]);
    }
  }
  return cells;
}

// A nightstone gate leading to the fire world.
export function buildNightPortal(world, x, y, z) {
  const frame = { axis: "x", ox: x, oy: y, oz: z, w: 4, h: 5 };
  for (let iy = 0; iy < frame.h; iy++) {
    for (let ix = 0; ix < frame.w; ix++) {
      const edge = ix === 0 || iy === 0 || ix === frame.w - 1 || iy === frame.h - 1;
      world.setBlock(frame.ox + ix, frame.oy + iy, frame.oz, edge ? NIGHTSTONE : AIR);
    }
  }
  const cells = fillPortal(world, frame);
  return { ...frame, cells };
}
