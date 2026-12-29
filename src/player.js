import { isLiquid, isSolid } from "./blocks.js";

const WIDTH = 0.6;
const HEIGHT = 1.75;
const EYE = 1.62;
const JUMP_SPEED = 8.6;
const GRAVITY = -28;
// Same gravity, so sqrt(3) launch speed reaches about 3x the normal jump height.
const HIGH_JUMP_SPEED = JUMP_SPEED * Math.sqrt(3);
const FLY_SPEED = 7.6;
const FLY_VERTICAL = 7.4;
const MAX_STEP = 0.4;

export class Player {
  constructor(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.z = spawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.inWater = false;
    this.flying = false;
  }

  eye() {
    return { x: this.x, y: this.y + EYE, z: this.z };
  }

  aabb() {
    const hw = WIDTH / 2;
    return {
      minX: this.x - hw,
      maxX: this.x + hw,
      minY: this.y,
      maxY: this.y + HEIGHT,
      minZ: this.z - hw,
      maxZ: this.z + hw,
    };
  }

  update(dt, input, world) {
    const flying = !!input.fly;
    this.flying = flying;
    const speed = flying ? (this.inWater ? 4.6 : FLY_SPEED) : this.inWater ? 3.2 : 5.6;
    const wishX = input.x;
    const wishZ = input.z;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // yaw 0 looks down -Z; +X strafe is camera-right
    const ax = wishX * cos - wishZ * sin;
    const az = -wishX * sin - wishZ * cos;
    const mag = Math.hypot(wishX, wishZ);
    const scale = mag > 1 ? 1 / mag : 1;
    this.vx = ax * scale * speed;
    this.vz = az * scale * speed;

    this.inWater = isLiquid(world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.4), Math.floor(this.z)));
    if (flying) {
      let vertical = 0;
      if (input.ascend) vertical += FLY_VERTICAL;
      if (input.descend) vertical -= FLY_VERTICAL;
      this.vy = vertical;
    } else {
      const gravity = this.inWater ? -8 : GRAVITY;
      this.vy += gravity * dt;
      if (this.inWater) this.vy *= 0.86;
      if (input.highJump && this.onGround) this.vy = HIGH_JUMP_SPEED;
      else if (input.jump) {
        if (this.onGround) this.vy = JUMP_SPEED;
        else if (this.inWater) this.vy = 3.4;
      }
      this.vy = Math.max(this.vy, this.inWater ? -6 : -40);
    }

    const wasGround = this.onGround;
    this.onGround = false;
    const beforeX = this.x;
    const beforeZ = this.z;
    this.moveAxis(world, this.vx * dt, 0, 0);
    this.moveAxis(world, 0, 0, this.vz * dt);
    const moved = Math.hypot(this.x - beforeX, this.z - beforeZ);
    const wanted = Math.hypot(this.vx * dt, this.vz * dt);
    if (!flying && wasGround && wanted > 0.001 && moved < wanted * 0.35) {
      const blockedX = this.x;
      const blockedZ = this.z;
      this.y += 1.05;
      this.x = beforeX;
      this.z = beforeZ;
      this.moveAxis(world, this.vx * dt, 0, 0);
      this.moveAxis(world, 0, 0, this.vz * dt);
      const stepped = Math.hypot(this.x - beforeX, this.z - beforeZ) > moved + 0.01;
      this.moveAxis(world, 0, -1.05, 0);
      if (!stepped) {
        this.x = blockedX;
        this.z = blockedZ;
      }
    }
    this.moveVertical(world, this.vy * dt);

    if (this.y < -8) {
      const spawn = world.findSpawn();
      this.x = spawn.x;
      this.y = spawn.y;
      this.z = spawn.z;
      this.vy = 0;
    }
  }

  moveVertical(world, dy) {
    if (dy === 0) {
      this.moveAxis(world, 0, 0, 0);
      return;
    }
    const steps = Math.max(1, Math.ceil(Math.abs(dy) / MAX_STEP));
    const step = dy / steps;
    for (let i = 0; i < steps; i++) {
      const before = this.y;
      this.moveAxis(world, 0, step, 0);
      if (Math.abs(this.y - before) < Math.abs(step) * 0.5) break;
    }
  }

  moveAxis(world, dx, dy, dz) {
    this.x += dx;
    this.y += dy;
    this.z += dz;
    const hw = WIDTH / 2;
    const eps = 0.001;
    let box = this.aabb();
    let minX = Math.floor(box.minX);
    let maxX = Math.floor(box.maxX);
    let minY = Math.floor(box.minY);
    let maxY = Math.floor(box.maxY);
    let minZ = Math.floor(box.minZ);
    let maxZ = Math.floor(box.maxZ);

    if (dx !== 0) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          for (let x = minX; x <= maxX; x++) {
            if (!isSolid(world.getBlock(x, y, z))) continue;
            if (!overlaps(this.aabb(), x, y, z)) continue;
            this.x = dx > 0 ? x - hw - eps : x + 1 + hw + eps;
            this.vx = 0;
          }
        }
      }
    }

    if (dz !== 0) {
      box = this.aabb();
      minX = Math.floor(box.minX);
      maxX = Math.floor(box.maxX);
      minY = Math.floor(box.minY);
      maxY = Math.floor(box.maxY);
      minZ = Math.floor(box.minZ);
      maxZ = Math.floor(box.maxZ);
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          for (let x = minX; x <= maxX; x++) {
            if (!isSolid(world.getBlock(x, y, z))) continue;
            if (!overlaps(this.aabb(), x, y, z)) continue;
            this.z = dz > 0 ? z - hw - eps : z + 1 + hw + eps;
            this.vz = 0;
          }
        }
      }
    }

    if (dy !== 0) {
      box = this.aabb();
      minX = Math.floor(box.minX);
      maxX = Math.floor(box.maxX);
      minY = Math.floor(box.minY);
      maxY = Math.floor(box.maxY);
      minZ = Math.floor(box.minZ);
      maxZ = Math.floor(box.maxZ);
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          for (let x = minX; x <= maxX; x++) {
            if (!isSolid(world.getBlock(x, y, z))) continue;
            if (!overlaps(this.aabb(), x, y, z)) continue;
            if (dy > 0) {
              this.y = y - HEIGHT - eps;
              this.vy = 0;
            } else {
              this.y = y + 1 + eps;
              this.vy = 0;
              this.onGround = true;
            }
          }
        }
      }
    }
  }

  intersectsBlock(bx, by, bz) {
    const box = this.aabb();
    return box.maxX > bx && box.minX < bx + 1 && box.maxY > by && box.minY < by + 1 && box.maxZ > bz && box.minZ < bz + 1;
  }
}

function overlaps(box, x, y, z) {
  return box.maxX > x && box.minX < x + 1 && box.maxY > y && box.minY < y + 1 && box.maxZ > z && box.minZ < z + 1;
}

export function raycast(world, origin, yaw, pitch, maxDist = 6) {
  const dx = -Math.sin(yaw) * Math.cos(pitch);
  const dy = -Math.sin(pitch);
  const dz = -Math.cos(yaw) * Math.cos(pitch);

  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const stepZ = dz > 0 ? 1 : -1;

  const tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
  const tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
  const tDeltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);

  const distToBoundary = (pos, step) => (step > 0 ? Math.floor(pos) + 1 - pos : pos - Math.floor(pos));
  let tMaxX = dx === 0 ? Infinity : distToBoundary(origin.x, stepX) * tDeltaX;
  let tMaxY = dy === 0 ? Infinity : distToBoundary(origin.y, stepY) * tDeltaY;
  let tMaxZ = dz === 0 ? Infinity : distToBoundary(origin.z, stepZ) * tDeltaZ;

  let face = [0, 0, 0];
  let traveled = 0;

  for (let i = 0; i < 64 && traveled <= maxDist; i++) {
    const id = world.getBlock(x, y, z);
    if (id !== 0) {
      return {
        x,
        y,
        z,
        id,
        nx: x + face[0],
        ny: y + face[1],
        nz: z + face[2],
        face,
      };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      traveled = tMaxX;
      tMaxX += tDeltaX;
      face = [-stepX, 0, 0];
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      traveled = tMaxY;
      tMaxY += tDeltaY;
      face = [0, -stepY, 0];
    } else {
      z += stepZ;
      traveled = tMaxZ;
      tMaxZ += tDeltaZ;
      face = [0, 0, -stepZ];
    }
  }
  return null;
}
