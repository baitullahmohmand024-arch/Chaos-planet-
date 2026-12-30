import { PHYSICS } from './constants';
import { CourseRuntime } from './courseBuilder';
import { PlatformDef } from './types';

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingAngle: number;
  grounded: boolean;
  groundPlatform: PlatformDef | null;
  shadowY: number;
  onIce: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  knockbackTimer: number;
  respawnX: number;
  respawnY: number;
  respawnZ: number;
  checkpointIndex: number;
  falls: number;
  knockbacks: number;
  starsCollected: number;
}

export interface PhysicsEvents {
  jumped: boolean;
  dashed: boolean;
  landedIntensity: number; // > 0 when just landed
  bounced: boolean;
  boosted: boolean;
  bumped: boolean;
  starPicked: { x: number; y: number; z: number } | null;
  checkpointReached: { index: number; label: string; x: number; y: number; z: number } | null;
  fell: boolean;
  finished: boolean;
}

export function createInitialPlayerState(): PlayerPhysicsState {
  return {
    x: 0,
    y: 0.1,
    z: 3.5,
    vx: 0,
    vy: 0,
    vz: 0,
    facingAngle: Math.PI, // Facing -Z down the course
    grounded: true,
    groundPlatform: null,
    shadowY: 0.05,
    onIce: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: -1,
    knockbackTimer: 0,
    respawnX: 0,
    respawnY: 0.4,
    respawnZ: 3.5,
    checkpointIndex: 0,
    falls: 0,
    knockbacks: 0,
    starsCollected: 0,
  };
}

export function getZoneLabel(z: number): string {
  if (z > -14) return 'Start Plaza';
  if (z > -44) return 'Bounce Canyon';
  if (z > -71) return 'Sweeper Deck';
  if (z > -82) return 'Checkpoint 1';
  if (z > -112) return 'Sky Bridges';
  if (z > -136) return 'Frostbite Slide';
  if (z > -146) return 'Checkpoint 2';
  if (z > -169) return 'Pendulum Gauntlet';
  if (z > -181) return 'Final Sprint';
  return 'Finish Plaza';
}

export function stepPlayerPhysics(
  p: PlayerPhysicsState,
  course: CourseRuntime,
  input: { moveWorldX: number; moveWorldZ: number; jumpPressed: boolean; dashPressed: boolean },
  dt: number
): PhysicsEvents {
  const ev: PhysicsEvents = {
    jumped: false,
    dashed: false,
    landedIntensity: 0,
    bounced: false,
    boosted: false,
    bumped: false,
    starPicked: null,
    checkpointReached: null,
    fell: false,
    finished: false,
  };

  // Timers
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.knockbackTimer > 0) p.knockbackTimer = Math.max(0, p.knockbackTimer - dt);
  if (input.jumpPressed) p.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
  else if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

  if (p.grounded) p.coyoteTimer = PHYSICS.COYOTE_TIME;
  else if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

  // Carry player along with the moving platform they stood on last tick
  if (p.grounded && p.groundPlatform) {
    p.x += (p.groundPlatform.vx ?? 0) * dt;
    p.y += (p.groundPlatform.vy ?? 0) * dt;
    p.z += (p.groundPlatform.vz ?? 0) * dt;
  }

  // Normalize movement input
  const inputLen = Math.hypot(input.moveWorldX, input.moveWorldZ);
  const nx = inputLen > 0.01 ? input.moveWorldX / Math.max(1, inputLen) : 0;
  const nz = inputLen > 0.01 ? input.moveWorldZ / Math.max(1, inputLen) : 0;

  // Dash / dive burst
  if (input.dashPressed && p.dashCooldown <= 0 && p.knockbackTimer <= 0) {
    p.dashTimer = PHYSICS.DASH_DURATION;
    p.dashCooldown = PHYSICS.DASH_COOLDOWN;
    if (inputLen > 0.1) {
      p.dashDirX = nx;
      p.dashDirZ = nz;
    } else {
      p.dashDirX = Math.sin(p.facingAngle);
      p.dashDirZ = Math.cos(p.facingAngle);
    }
    p.vx = p.dashDirX * PHYSICS.DASH_SPEED;
    p.vz = p.dashDirZ * PHYSICS.DASH_SPEED;
    if (!p.grounded) {
      p.vy = Math.max(p.vy, PHYSICS.DASH_UP_IMPULSE);
    } else {
      p.vy = PHYSICS.DASH_UP_IMPULSE * 0.7;
      p.grounded = false;
    }
    ev.dashed = true;
  }

  // Horizontal acceleration / friction
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
  } else if (p.knockbackTimer <= 0) {
    const accel = !p.grounded
      ? PHYSICS.AIR_ACCEL
      : p.onIce
        ? PHYSICS.ICE_ACCEL
        : PHYSICS.GROUND_ACCEL;
    const friction = !p.grounded
      ? PHYSICS.AIR_FRICTION
      : p.onIce
        ? PHYSICS.ICE_FRICTION
        : PHYSICS.GROUND_FRICTION;

    if (inputLen > 0.05) {
      const targetVx = nx * PHYSICS.MOVE_SPEED;
      const targetVz = nz * PHYSICS.MOVE_SPEED;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt / PHYSICS.MOVE_SPEED * 1.45);
      p.vz += (targetVz - p.vz) * Math.min(1, accel * dt / PHYSICS.MOVE_SPEED * 1.45);

      const targetFacing = Math.atan2(nx, nz);
      let diff = targetFacing - p.facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.facingAngle += diff * Math.min(1, dt * 14);
    } else {
      const speed = Math.hypot(p.vx, p.vz);
      if (speed > 0.01) {
        const drop = friction * dt;
        const scale = Math.max(0, speed - drop) / speed;
        p.vx *= scale;
        p.vz *= scale;
      } else {
        p.vx = 0;
        p.vz = 0;
      }
    }
  } else {
    // Light damping during knockback
    p.vx *= 1 - Math.min(1, dt * 2.2);
    p.vz *= 1 - Math.min(1, dt * 2.2);
  }

  // Jump with coyote time & jump buffer
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    p.vy = PHYSICS.JUMP_VELOCITY;
    p.grounded = false;
    p.groundPlatform = null;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    ev.jumped = true;
  }

  // Apply gravity
  p.vy += PHYSICS.GRAVITY * dt;

  // Integrate
  const prevY = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;

  // Platform collision resolution (solid top surfaces + side pushout)
  const wasGrounded = p.grounded;
  const fallSpeedBeforeLand = p.vy;
  p.grounded = false;
  p.groundPlatform = null;
  p.onIce = false;
  let shadowBestY = -999;

  const r = PHYSICS.PLAYER_RADIUS;

  for (const plat of course.platforms) {
    const px = plat.cx ?? plat.x;
    const py = plat.cy ?? plat.y;
    const pz = plat.cz ?? plat.z;
    const hw = plat.w / 2;
    const hh = plat.h / 2;
    const hd = plat.d / 2;
    const topY = py + hh;
    const bottomY = py - hh;

    // Shadow projection directly under player
    if (p.x >= px - hw - 0.15 && p.x <= px + hw + 0.15 && p.z >= pz - hd - 0.15 && p.z <= pz + hd + 0.15) {
      if (topY <= p.y + 0.35 && topY > shadowBestY) {
        shadowBestY = topY;
      }
    }

    // Expanded AABB overlap check (X/Z by player radius)
    const minX = px - hw - r * 0.85;
    const maxX = px + hw + r * 0.85;
    const minZ = pz - hd - r * 0.85;
    const maxZ = pz + hd + r * 0.85;

    if (p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ) {
      // Landing on top surface
      if (p.vy <= 0 && prevY >= topY - 0.55 && p.y <= topY + 0.08) {
        p.y = topY;
        p.vy = 0;
        p.grounded = true;
        p.groundPlatform = plat;
        p.onIce = plat.kind === 'ice';

        if (plat.kind === 'bounce') {
          p.vy = plat.bouncePower ?? PHYSICS.BOUNCE_VELOCITY;
          p.grounded = false;
          p.groundPlatform = null;
          ev.bounced = true;
        } else if (plat.kind === 'boost') {
          const bSpeed = plat.boostSpeed ?? 22;
          p.vz = Math.min(p.vz, -bSpeed);
          p.vy = 4.2;
          p.grounded = false;
          ev.boosted = true;
        } else if (plat.kind === 'finish') {
          ev.finished = true;
        } else if (!wasGrounded && fallSpeedBeforeLand < -4.5) {
          ev.landedIntensity = Math.min(1, Math.abs(fallSpeedBeforeLand) / 18);
        }
      } else if (p.y + PHYSICS.PLAYER_HEIGHT * 0.7 > bottomY && p.y < topY - 0.4) {
        // Gentle horizontal push-out if bumping into platform side
        const dxLeft = Math.abs(p.x - minX);
        const dxRight = Math.abs(maxX - p.x);
        const dzFront = Math.abs(p.z - minZ);
        const dzBack = Math.abs(maxZ - p.z);
        const m = Math.min(dxLeft, dxRight, dzFront, dzBack);
        if (m === dxLeft) {
          p.x = minX;
          p.vx = Math.min(0, p.vx);
        } else if (m === dxRight) {
          p.x = maxX;
          p.vx = Math.max(0, p.vx);
        } else if (m === dzFront) {
          p.z = minZ;
          p.vz = Math.min(0, p.vz);
        } else {
          p.z = maxZ;
          p.vz = Math.max(0, p.vz);
        }
      }
    }
  }

  p.shadowY = shadowBestY;

  // Gentle side guard rails on the Ice Rink so players pinball instead of falling unfairly
  if (p.z < -112.5 && p.z > -136.5 && p.y > 2.2 && p.y < 6.5) {
    if (p.x < -5.6) {
      p.x = -5.6;
      p.vx = Math.abs(p.vx) * 0.65;
    } else if (p.x > 5.6) {
      p.x = 5.6;
      p.vx = -Math.abs(p.vx) * 0.65;
    }
  }

  // Sweeper rotating arm collisions
  for (const s of course.sweepers) {
    const angle = s.angle ?? s.phase;
    const armY = s.py + s.barHeight;
    if (p.y > armY + s.thickness * 0.62 || p.y + PHYSICS.PLAYER_HEIGHT < armY - s.thickness * 0.62) {
      continue;
    }
    const armCount = s.arms === 2 ? 2 : 1;
    for (let i = 0; i < armCount; i++) {
      const a = angle + i * Math.PI;
      const dirX = Math.cos(a);
      const dirZ = -Math.sin(a);
      const relX = p.x - s.px;
      const relZ = p.z - s.pz;
      const proj = relX * dirX + relZ * dirZ;
      if (proj < 0.2 || proj > s.radius + r * 0.5) continue;

      const closestX = s.px + dirX * proj;
      const closestZ = s.pz + dirZ * proj;
      const dx = p.x - closestX;
      const dz = p.z - closestZ;
      const dist = Math.hypot(dx, dz);
      const hitDist = s.thickness * 0.5 + r;
      if (dist < hitDist && p.knockbackTimer <= 0.1) {
        // Tangent knock direction
        const tanX = -dirZ * Math.sign(s.speed);
        const tanZ = dirX * Math.sign(s.speed);
        const outLen = Math.max(0.01, dist);
        p.vx = tanX * s.knockback + (dx / outLen) * 4.5;
        p.vz = tanZ * s.knockback + (dz / outLen) * 4.5;
        p.vy = 6.2;
        p.grounded = false;
        p.knockbackTimer = 0.42;
        p.knockbacks += 1;
        ev.bumped = true;
      }
    }
  }

  // Swinging pendulum hammer collisions
  for (const pend of course.pendulums) {
    const bx = pend.bx ?? pend.px;
    const by = pend.by ?? pend.py - pend.length;
    const bz = pend.bz ?? pend.pz;
    const dx = p.x - bx;
    const dy = (p.y + 0.8) - by;
    const dz = p.z - bz;
    const xyDist = Math.hypot(dx, dy);
    if (xyDist < pend.bobRadius + r && Math.abs(dz) < pend.bobHeight * 0.6 + r && p.knockbackTimer <= 0.12) {
      const pushSign = Math.sign((pend.bvx ?? 0) || dx || 1);
      p.vx = pushSign * pend.knockback;
      p.vz = Math.sign(dz || 1) * 3.0;
      p.vy = 6.8;
      p.grounded = false;
      p.knockbackTimer = 0.45;
      p.knockbacks += 1;
      ev.bumped = true;
    }
  }

  // Bumper pillar collisions
  for (const b of course.bumpers) {
    if (p.y > b.y + b.height + 0.2 || p.y + PHYSICS.PLAYER_HEIGHT < b.y) continue;
    const dx = p.x - b.x;
    const dz = p.z - b.z;
    const dist = Math.hypot(dx, dz);
    const minDist = b.radius + r;
    if (dist < minDist) {
      const nxB = dx / Math.max(0.01, dist);
      const nzB = dz / Math.max(0.01, dist);
      p.x = b.x + nxB * minDist;
      p.z = b.z + nzB * minDist;
      p.vx = nxB * b.knockback;
      p.vz = nzB * b.knockback;
      p.vy = Math.max(p.vy, 4.2);
      p.knockbackTimer = 0.22;
      ev.bumped = true;
      const mesh = course.bumperMeshes.get(b.id);
      if (mesh) {
        mesh.scale.x = 1.38;
        mesh.scale.z = 1.38;
      }
    }
  }

  // Collectible star pickups
  for (const s of course.stars) {
    if (s.collected) continue;
    const dist = Math.hypot(p.x - s.x, (p.y + 0.85) - s.y, p.z - s.z);
    if (dist < 1.65) {
      s.collected = true;
      p.starsCollected += 1;
      const mesh = course.starMeshes.get(s.id);
      if (mesh) mesh.visible = false;
      ev.starPicked = { x: s.x, y: s.y, z: s.z };
    }
  }

  // Checkpoints
  for (const cp of course.checkpoints) {
    if (cp.activated) continue;
    if (Math.abs(p.z - cp.z) < 2.2 && Math.abs(p.x - cp.x) < 6.8 && p.y > cp.y - 1.5) {
      cp.activated = true;
      p.respawnX = cp.x;
      p.respawnY = cp.y + 0.5;
      p.respawnZ = cp.z;
      p.checkpointIndex = Math.max(p.checkpointIndex, cp.index);
      const mat = course.checkpointGlowMats.get(cp.index);
      if (mat) {
        mat.color.set('#10B981');
        mat.emissive.set('#10B981');
      }
      ev.checkpointReached = { index: cp.index, label: cp.label, x: cp.x, y: cp.y + 1.2, z: cp.z };
    }
  }

  // Mid-air or grounded crossing through the Grand Finish Arch
  if (p.z <= -180.5 && Math.abs(p.x) <= 9.5 && p.y >= 1.5 && p.y <= 14) {
    ev.finished = true;
  }

  // Fall recovery to latest checkpoint
  if (p.y < PHYSICS.FALL_RESPAWN_Y) {
    p.x = p.respawnX;
    p.y = p.respawnY + 1.6;
    p.z = p.respawnZ;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.dashTimer = 0;
    p.knockbackTimer = 0;
    p.falls += 1;
    ev.fell = true;
  }

  return ev;
}
