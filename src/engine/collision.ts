export interface CircleObstacle {
  kind: 'circle';
  x: number;
  z: number;
  r: number;
}

export interface BoxObstacle {
  kind: 'box';
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  cos: number;
  sin: number;
  boundR: number;
}

type Obstacle = CircleObstacle | BoxObstacle;

const CELL_SIZE = 20;

export class CollisionWorld {
  private grid = new Map<string, Obstacle[]>();

  private key(ix: number, iz: number): string {
    return `${ix},${iz}`;
  }

  private insertAABB(minX: number, maxX: number, minZ: number, maxZ: number, obs: Obstacle) {
    const x0 = Math.floor(minX / CELL_SIZE);
    const x1 = Math.floor(maxX / CELL_SIZE);
    const z0 = Math.floor(minZ / CELL_SIZE);
    const z1 = Math.floor(maxZ / CELL_SIZE);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = this.key(ix, iz);
        let bucket = this.grid.get(k);
        if (!bucket) {
          bucket = [];
          this.grid.set(k, bucket);
        }
        bucket.push(obs);
      }
    }
  }

  addCircle(x: number, z: number, r: number) {
    const obs: CircleObstacle = { kind: 'circle', x, z, r };
    this.insertAABB(x - r, x + r, z - r, z + r, obs);
  }

  addBox(cx: number, cz: number, width: number, depth: number, yaw = 0) {
    const hx = width * 0.5;
    const hz = depth * 0.5;
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const boundR = Math.hypot(hx, hz);
    const obs: BoxObstacle = { kind: 'box', cx, cz, hx, hz, cos, sin, boundR };
    this.insertAABB(cx - boundR, cx + boundR, cz - boundR, cz + boundR, obs);
  }

  /**
   * Push an entity of radius `agentR` out of all solid trees, boulders, walls, houses, and pillars!
   */
  resolve(x: number, z: number, agentR = 0.55): [number, number] {
    let px = x;
    let pz = z;

    for (let pass = 0; pass < 2; pass++) {
      const ix0 = Math.floor((px - agentR - 2) / CELL_SIZE);
      const ix1 = Math.floor((px + agentR + 2) / CELL_SIZE);
      const iz0 = Math.floor((pz - agentR - 2) / CELL_SIZE);
      const iz1 = Math.floor((pz + agentR + 2) / CELL_SIZE);

      for (let ix = ix0; ix <= ix1; ix++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          const bucket = this.grid.get(this.key(ix, iz));
          if (!bucket) continue;

          for (let i = 0; i < bucket.length; i++) {
            const o = bucket[i];
            if (o.kind === 'circle') {
              const dx = px - o.x;
              const dz = pz - o.z;
              const minD = o.r + agentR;
              const d2 = dx * dx + dz * dz;
              if (d2 < minD * minD) {
                const d = Math.sqrt(d2) || 0.001;
                px = o.x + (dx / d) * minD;
                pz = o.z + (dz / d) * minD;
              }
            } else {
              const dx = px - o.cx;
              const dz = pz - o.cz;
              if (dx * dx + dz * dz > (o.boundR + agentR) * (o.boundR + agentR)) continue;

              // Transform into box local space
              const lx = dx * o.cos - dz * o.sin;
              const lz = dx * o.sin + dz * o.cos;

              const cx = Math.max(-o.hx, Math.min(o.hx, lx));
              const cz = Math.max(-o.hz, Math.min(o.hz, lz));

              let ox = lx - cx;
              let oz = lz - cz;
              const dist2 = ox * ox + oz * oz;

              if (dist2 < agentR * agentR) {
                let nlx = lx;
                let nlz = lz;
                if (dist2 > 1e-6) {
                  const dist = Math.sqrt(dist2);
                  nlx = cx + (ox / dist) * agentR;
                  nlz = cz + (oz / dist) * agentR;
                } else {
                  // Center is inside box: push out along nearest face
                  const penX = o.hx - Math.abs(lx);
                  const penZ = o.hz - Math.abs(lz);
                  if (penX < penZ) {
                    nlx = (lx >= 0 ? 1 : -1) * (o.hx + agentR);
                  } else {
                    nlz = (lz >= 0 ? 1 : -1) * (o.hz + agentR);
                  }
                }
                // Transform back to world space (transpose rotation)
                px = o.cx + nlx * o.cos + nlz * o.sin;
                pz = o.cz - nlx * o.sin + nlz * o.cos;
              }
            }
          }
        }
      }
    }

    return [px, pz];
  }
}
