import * as THREE from 'three';
import { WORLD_SIZE, ROAD_SEGMENTS } from '../data/worldData';
import { AssetManager } from './assets';
import { CollisionWorld } from './collision';

export interface StealthBush {
  x: number;
  z: number;
  r: number;
}

export interface WorldProp {
  id: string;
  group: string;
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Object3D;
  collected: boolean;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const len2 = vx * vx + vz * vz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / len2)) : 0;
  const dx = px - (ax + t * vx), dz = pz - (az + t * vz);
  return Math.hypot(dx, dz);
}

export function roadDistance(x: number, z: number): number {
  let best = 9999;
  for (const seg of ROAD_SEGMENTS) {
    for (let i = 0; i < seg.length - 1; i++) {
      const d = distToSegment(x, z, seg[i][0], seg[i][1], seg[i + 1][0], seg[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export const RIVER_PTS: Array<[number, number]> = [
  [-920, -680], [-810, -555], [-560, -220], [-290, 150], [110, 390], [660, 560], [1180, 920],
];

export function riverDistance(x: number, z: number): number {
  let best = 9999;
  for (let i = 0; i < RIVER_PTS.length - 1; i++) {
    const d = distToSegment(x, z, RIVER_PTS[i][0], RIVER_PTS[i][1], RIVER_PTS[i + 1][0], RIVER_PTS[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export function getTerrainHeight(x: number, z: number): number {
  let h =
    Math.sin(x * 0.0028) * Math.cos(z * 0.0026) * 14 +
    Math.sin(x * 0.0071 + 1.3) * Math.sin(z * 0.0065) * 5.5 +
    Math.cos((x + z) * 0.014) * 1.8 +
    6.5;

  const dVillage = Math.hypot(x - 0, z - 30);
  if (dVillage < 250) {
    const flatW = 1 - smoothstep(110, 250, dVillage);
    h = h * (1 - flatW) + 5.2 * flatW;
  }

  const dWewa = Math.hypot((x + 195) * 0.85, z - 195);
  if (dWewa < 145) {
    const w = 1 - smoothstep(75, 145, dWewa);
    h = h * (1 - w) + -2.8 * w;
  }

  const dVihara = Math.hypot(x + 760, z + 520);
  if (dVihara < 280) {
    const w = 1 - smoothstep(85, 280, dVihara);
    h += 34 * w;
  }

  const dxS = x - 0;
  const dzS = z + 860;
  const dRock = Math.hypot(dxS * 0.92, dzS);
  if (dRock < 160) {
    const core = 1 - smoothstep(68, 128, dRock);
    const rockH = 56 * core;
    if (Math.abs(dxS) < 22 && dzS > 45 && dzS < 148) {
      const rampT = 1 - (dzS - 45) / (148 - 45);
      const rampBlend = 1 - smoothstep(12, 22, Math.abs(dxS));
      const targetRamp = 7 + rampT * 53;
      h = (h + rockH) * (1 - rampBlend) + targetRamp * rampBlend;
      return h;
    }
    h += rockH;
  }

  const dFort = Math.hypot(x - 840, z + 640);
  if (dFort < 240) {
    const w = 1 - smoothstep(115, 240, dFort);
    h = h * (1 - w) + 18.5 * w;
  }

  const dAngam = Math.hypot(x + 520, z - 210);
  if (dAngam < 90) {
    const w = 1 - smoothstep(40, 90, dAngam);
    h = h * (1 - w) + 9.0 * w;
  }
  const dThovil = Math.hypot(x + 520, z - 820);
  if (dThovil < 85) {
    const w = 1 - smoothstep(38, 85, dThovil);
    h = h * (1 - w) + 8.5 * w;
  }

  const dRiv = riverDistance(x, z);
  if (dRiv < 44 && dVihara > 95) {
    const cut = 1 - smoothstep(12, 44, dRiv);
    const gorgeBoost = Math.hypot(x - 660, z - 560) < 150 ? 9.5 : 4.2;
    h -= cut * gorgeBoost;
  }

  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > 1380) {
    h += smoothstep(1380, 1590, edge) * 85;
  }

  return h;
}

export function getWalkableHeight(x: number, z: number): number {
  const bx = x - 660, bz = z - 560;
  const along = bx * -0.58 + bz * 0.81;
  const across = bx * 0.81 + bz * 0.58;
  if (Math.abs(along) < 38 && Math.abs(across) < 4.5) {
    const hA = getTerrainHeight(660 - 0.58 * -38, 560 + 0.81 * -38);
    const hB = getTerrainHeight(660 - 0.58 * 38, 560 + 0.81 * 38);
    const t = (along + 38) / 76;
    const sag = Math.sin(t * Math.PI) * -0.8;
    return Math.max(getTerrainHeight(x, z), hA * (1 - t) + hB * t + 1.25 + sag);
  }
  return getTerrainHeight(x, z);
}

export const WATER_LEVEL = 1.6;

/**
 * Create a realistic segmented curved Sri Lankan Coconut/Kitul Palm trunk + drooping feathered crown!
 */
function createCurvedPalmGeometries(): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  // Segmented slightly curved trunk with organic ring bulges
  const segs = 10;
  const radial = 8;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const height = 9.8;

  for (let yIdx = 0; yIdx <= segs; yIdx++) {
    const t = yIdx / segs;
    const y = t * height;
    const bendX = Math.sin(t * Math.PI * 0.65) * 0.95;
    const r = (0.31 * (1 - t * 0.52)) * (1 + Math.sin(t * 28) * 0.06);
    for (let rIdx = 0; rIdx <= radial; rIdx++) {
      const a = (rIdx / radial) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      positions.push(bendX + cx * r, y, cz * r);
      normals.push(cx, 0.1, cz);
      uvs.push(rIdx / radial, t * 5);
    }
  }
  for (let yIdx = 0; yIdx < segs; yIdx++) {
    for (let rIdx = 0; rIdx < radial; rIdx++) {
      const a = yIdx * (radial + 1) + rIdx;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const trunk = new THREE.BufferGeometry();
  trunk.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  trunk.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  trunk.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  trunk.setIndex(indices);

  // 10 gracefully arched, drooping tropical palm fronds + coconuts at apex (0.85, 9.75, 0)
  const topX = Math.sin(Math.PI * 0.65) * 0.95;
  const topY = height - 0.15;
  const cPos: number[] = [];
  const cNrm: number[] = [];
  const cUv: number[] = [];
  const cIdx: number[] = [];
  let vBase = 0;

  const frondCount = 10;
  const frondSegs = 6;
  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.15;
    const tilt = f % 2 === 0 ? 0.35 : -0.05;
    const len = f % 2 === 0 ? 3.5 : 2.9;
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const px = -dz, pz = dx;

    for (let s = 0; s <= frondSegs; s++) {
      const u = s / frondSegs;
      const dist = u * len;
      // Arch up then droop gracefully downward!
      const fy = topY + Math.sin(u * Math.PI * 0.78) * (0.9 + tilt) - u * u * 1.65;
      const fx = topX + dx * dist;
      const fz = dz * dist;
      const halfW = Math.sin(Math.max(0.08, u) * Math.PI) * 0.58;

      cPos.push(fx - px * halfW, fy - 0.08, fz - pz * halfW);
      cPos.push(fx, fy + 0.09, fz);
      cPos.push(fx + px * halfW, fy - 0.08, fz + pz * halfW);
      for (let k = 0; k < 3; k++) cNrm.push(0, 1, 0);
      cUv.push(0, u, 0.5, u, 1, u);
    }

    for (let s = 0; s < frondSegs; s++) {
      const r0 = vBase + s * 3;
      const r1 = r0 + 3;
      cIdx.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
      cIdx.push(r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2, r0 + 2);
    }
    vBase += (frondSegs + 1) * 3;
  }

  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  crown.setAttribute('normal', new THREE.Float32BufferAttribute(cNrm, 3));
  crown.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
  crown.setIndex(cIdx);
  crown.computeVertexNormals();

  return { trunk, crown };
}

export class WorldBuilder {
  group = new THREE.Group();
  collision = new CollisionWorld();
  bushes: StealthBush[] = [];
  props: WorldProp[] = [];
  waterMat!: THREE.MeshStandardMaterial;
  waterfallMesh!: THREE.Mesh;
  torches: THREE.PointLight[] = [];
  flagBannerMesh: THREE.Mesh | null = null;

  private matWall!: THREE.MeshStandardMaterial;
  private matRock!: THREE.MeshStandardMaterial;
  private matBark!: THREE.MeshStandardMaterial;
  private matMud!: THREE.MeshStandardMaterial;
  private matThatch!: THREE.MeshStandardMaterial;
  private matTile!: THREE.MeshStandardMaterial;

  build(scene: THREE.Scene, assets: AssetManager) {
    this.initSharedMaterials(assets);
    this.buildTerrain(assets);
    this.buildDistantHorizonMountains();
    this.buildWaterAndWaterfall();
    this.buildRangamaVillage();
    this.buildAngamMaduwa();
    this.buildMeghagiriVihara(assets);
    this.buildSinhagiriCitadel(assets);
    this.buildThovilClearing();
    this.buildDemodaraGorgeAndGemValley();
    this.buildKalukotuwaStarFort();
    this.buildInstancedForestsAndRocks(assets);
    this.buildQuestProps();
    scene.add(this.group);
  }

  private initSharedMaterials(assets: AssetManager) {
    const cloneRepeat = (name: string, rx: number, ry: number) => {
      const t = assets.textures.get(name);
      if (!t) return null;
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(rx, ry);
      c.needsUpdate = true;
      return c;
    };

    this.matWall = new THREE.MeshStandardMaterial({
      color: 0xdfd0b8,
      map: cloneRepeat('wall_d', 2, 1),
      normalMap: cloneRepeat('wall_n', 2, 1),
      roughness: 0.88,
    });
    this.matRock = new THREE.MeshStandardMaterial({
      color: 0x8d8275,
      map: cloneRepeat('rock_d', 3, 2),
      normalMap: cloneRepeat('rock_n', 3, 2),
      roughness: 0.86,
    });
    this.matBark = new THREE.MeshStandardMaterial({
      color: 0x5c3e26,
      map: cloneRepeat('bark_d', 1, 2),
      normalMap: cloneRepeat('bark_n', 1, 2),
      roughness: 0.9,
    });
    this.matMud = new THREE.MeshStandardMaterial({
      color: 0x855c38,
      map: cloneRepeat('mud_d', 2, 2),
      normalMap: cloneRepeat('mud_n', 2, 2),
      roughness: 0.94,
    });
    this.matThatch = new THREE.MeshStandardMaterial({
      color: 0x99733d,
      map: cloneRepeat('palm_d', 3, 3),
      normalMap: cloneRepeat('palm_n', 3, 3),
      roughness: 0.92,
    });
    this.matTile = new THREE.MeshStandardMaterial({
      color: 0x9e3e22,
      map: cloneRepeat('wall_d', 4, 3),
      normalMap: cloneRepeat('wall_n', 4, 3),
      roughness: 0.74,
    });
  }

  private buildTerrain(assets: AssetManager) {
    const segs = 320;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const dRoad = roadDistance(x, z);
      const dRiv = riverDistance(x, z);
      const dRock = Math.hypot((x - 0) * 0.92, z + 860);
      const dFort = Math.hypot(x - 840, z + 640);
      const dVillage = Math.hypot(x, z - 30);

      if (dRoad < 4.8) {
        c.setRGB(0.64, 0.43, 0.25);
      } else if (dRoad < 6.5) {
        c.setRGB(0.46, 0.45, 0.24);
      } else if (y < WATER_LEVEL + 0.65 || dRiv < 15) {
        c.setRGB(0.62, 0.53, 0.36);
      } else if (dRock < 130 && y > 16) {
        c.setRGB(0.52, 0.40, 0.30);
      } else if (dFort < 95) {
        c.setRGB(0.50, 0.46, 0.40);
      } else if (dVillage < 155 && x < -12 && z > 38) {
        const step = ((Math.floor((x + z) * 0.09) % 2) + 2) % 2;
        c.setRGB(step ? 0.35 : 0.28, step ? 0.66 : 0.58, 0.19);
      } else if (y > 38) {
        c.setRGB(0.30, 0.48, 0.26);
      } else {
        const n = Math.sin(x * 0.022) * Math.cos(z * 0.022) * 0.055;
        c.setRGB(0.25 + n, 0.52 + n, 0.19);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const grassTex = assets.textures.get('grass_d');
    const grassNrm = assets.textures.get('grass_n');
    if (grassTex) grassTex.repeat.set(240, 240);
    if (grassNrm) grassNrm.repeat.set(240, 240);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: grassTex || null,
      normalMap: grassNrm || null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.86,
      metalness: 0.02,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildDistantHorizonMountains() {
    // Layered misty mountain silhouettes circling the kingdom horizon for true open-world depth
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 1.0 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const dist = 1480 + (i % 3) * 80;
      const h = 140 + (i % 4) * 55;
      const r = 240 + (i % 3) * 70;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtnMat);
      peak.position.set(Math.cos(a) * dist, h * 0.42, Math.sin(a) * dist);
      peak.rotation.y = i;
      this.group.add(peak);
    }
  }

  private buildWaterAndWaterfall() {
    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x1c7370,
      roughness: 0.12,
      metalness: 0.38,
      transparent: true,
      opacity: 0.88,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER_LEVEL;
    this.group.add(water);

    // Mahawewa Stone Bisokotuwa Sluice Bund & Sluice Tower!
    const bundX = -142, bundZ = 150, bundYaw = 0.65;
    const bundY = getTerrainHeight(bundX, bundZ);
    const bund = new THREE.Mesh(new THREE.BoxGeometry(92, 6.5, 7.5), this.matRock);
    bund.position.set(bundX, bundY + 2.4, bundZ);
    bund.rotation.y = bundYaw;
    bund.castShadow = true;
    bund.receiveShadow = true;
    this.group.add(bund);
    // Walkable top of bund, solid Bisokotuwa stone sluice tower at (-172, 174)
    const sluiceTower = new THREE.Mesh(new THREE.BoxGeometry(5.5, 8.5, 5.5), this.matRock);
    sluiceTower.position.set(-172, getTerrainHeight(-172, 174) + 4.2, 174);
    sluiceTower.castShadow = true;
    this.group.add(sluiceTower);
    this.collision.addBox(-172, 174, 5.8, 5.8, 0);

    // Meghagiri Multi-Stage Waterfall + Plunge Mist
    const wfMat = new THREE.MeshStandardMaterial({
      color: 0xd0f7ff,
      emissive: 0x347d8f,
      emissiveIntensity: 0.4,
      roughness: 0.18,
      transparent: true,
      opacity: 0.85,
    });
    this.waterfallMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 10.2, 38, 14, 1, true), wfMat);
    this.waterfallMesh.position.set(-818, getTerrainHeight(-818, -555) - 6, -555);
    this.group.add(this.waterfallMesh);
  }

  /**
   * Authentic Multi-Part Sri Lankan Warichchi / Kandyan House with:
   * - Stone/Mud Plinth + Veranda (පිල) & Timber Pillars
   * - Textured Lime-Clay Walls, Teak Corner Beams, Recessed Carved Door & Shuttered Windows
   * - Overhanging Pitched Thatch or Terracotta Tile Roof + Ridge Beam
   * - Exterior Clay Pots / Firewood & 100% Solid Oriented Box Collider!
   */
  private addDetailedVillageHouse(
    x: number,
    z: number,
    yaw: number,
    w = 7.6,
    d = 5.8,
    tiledRoof = false
  ) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x3b2210, roughness: 0.85 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xa85328, roughness: 0.68 });
    const windowGlow = new THREE.MeshStandardMaterial({ color: 0x472d18, emissive: 0x6b3a10, emissiveIntensity: 0.45 });

    // 1. Raised Plinth including front veranda (+1.6m depth in front)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.72, d + 2.3), this.matRock);
    plinth.position.set(0, 0.36, 0.55);
    plinth.receiveShadow = true;
    g.add(plinth);

    // Front veranda step
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.36, 0.7), this.matRock);
    step.position.set(0, 0.18, d * 0.5 + 1.85);
    g.add(step);

    // 2. Main Lime-Clay Textured Walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, 3.1, d), this.matWall);
    walls.position.set(0, 2.25, -0.15);
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    // 3. Exposed Dark-Timber Corner Posts & Wall Top Plate
    for (const cx of [-w * 0.5, w * 0.5]) {
      for (const cz of [-d * 0.5 - 0.15, d * 0.5 - 0.15]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), this.matBark);
        post.position.set(cx, 2.25, cz);
        g.add(post);
      }
    }

    // 4. Front Veranda (පිල) Carved Timber Pillars
    for (const vx of [-w * 0.46, -w * 0.16, w * 0.16, w * 0.46]) {
      const vPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.75, 8), this.matBark);
      vPost.position.set(vx, 2.08, d * 0.5 + 1.35);
      vPost.castShadow = true;
      g.add(vPost);
    }

    // 5. Carved Front Door & Two Shuttered Windows
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.25, 0.16), darkWood);
    doorFrame.position.set(0, 1.84, d * 0.5 - 0.12);
    g.add(doorFrame);

    for (const wx of [-w * 0.3, w * 0.3]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 0.16), darkWood);
      win.position.set(wx, 2.3, d * 0.5 - 0.12);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.18), windowGlow);
      pane.position.copy(win.position);
      g.add(win, pane);
    }

    // 6. Pitched Multi-Slope Overhanging Roof covering house + front veranda!
    const roofMat = tiledRoof ? this.matTile : this.matThatch;
    const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w + 1.6, d + 2.8) * 0.62, 2.55, 4), roofMat);
    mainRoof.position.set(0, 4.95, 0.45);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set((w + 1.7) / (d + 2.7), 1, 1);
    mainRoof.castShadow = true;
    g.add(mainRoof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.22, 0.26), darkWood);
    ridge.position.set(0, 6.1, 0.45);
    g.add(ridge);

    // 7. Authentic Yard Clay Water Pots (කළගෙඩි) on Veranda corner
    const pot1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), potMat);
    pot1.position.set(w * 0.38, 0.96, d * 0.5 + 1.05);
    const pot2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), potMat);
    pot2.position.set(w * 0.28, 0.9, d * 0.5 + 1.15);
    g.add(pot1, pot2);

    g.position.set(x, y, z);
    g.rotation.y = yaw;
    this.group.add(g);

    // 100% Solid Oriented Box Collider (covers walls + plinth so player CANNOT walk inside walls!)
    const offX = Math.sin(yaw) * 0.45;
    const offZ = Math.cos(yaw) * 0.45;
    this.collision.addBox(x + offX, z + offZ, w + 0.9, d + 2.1, yaw);
  }

  private addWoodenFence(x: number, z: number, len: number, yaw: number) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    const posts = Math.max(2, Math.floor(len / 2.2));
    for (let i = 0; i <= posts; i++) {
      const px = -len * 0.5 + (i / posts) * len;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), this.matBark);
      p.position.set(px, 0.68, 0);
      p.castShadow = true;
      g.add(p);
    }
    for (const ry of [0.45, 0.98]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.07), this.matBark);
      rail.position.set(0, ry, 0);
      g.add(rail);
    }
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    this.group.add(g);
    this.collision.addBox(x, z, len, 0.35, yaw);
  }

  private addTorch(x: number, y: number, z: number, withLight = false) {
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xffb833, emissive: 0xff6a00, emissiveIntensity: 2.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.35, 7), this.matBark);
    pole.position.set(x, y + 1.18, z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.22, 8), this.matRock);
    bowl.position.set(x, y + 2.32, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), flameMat);
    flame.position.set(x, y + 2.58, z);
    this.group.add(pole, bowl, flame);
    this.collision.addCircle(x, z, 0.25);
    if (withLight) {
      const lt = new THREE.PointLight(0xff8c2b, 20, 25, 1.6);
      lt.position.set(x, y + 2.75, z);
      this.group.add(lt);
      this.torches.push(lt);
    }
  }

  private buildRangamaVillage() {
    const huts: Array<[number, number, number, number, number, boolean]> = [
      [30, 9, -0.5, 8.2, 6.0, true],    // Blacksmith Kammala (Tiled roof!)
      [-28, 52, 0.6, 7.8, 6.0, true],   // Weaver Maduwa
      [48, 60, -1.1, 7.5, 5.8, true],   // Veda Gedara
      [-119, 129, 0.8, 7.2, 5.5, false],// Potter Gedara
      [15, -24, 0.1, 7.2, 5.4, false],
      [-36, -15, 1.5, 7.0, 5.2, false],
      [64, 19, -1.2, 7.6, 5.6, false],
      [-60, 23, 0.7, 7.0, 5.2, false],
      [16, 86, 3.0, 8.0, 6.0, true],
      [-14, 104, 0.2, 7.2, 5.4, false],
      [142, -46, -0.7, 6.8, 5.2, false],// Tapper hut
    ];
    for (const [x, z, yaw, w, d, tiled] of huts) {
      this.addDetailedVillageHouse(x, z, yaw, w, d, tiled);
    }

    // Village Wooden Perimeter Fences & Haystacks (පිදුරු බිස්ස)
    this.addWoodenFence(-46, 38, 16, 0.3);
    this.addWoodenFence(55, 38, 18, -0.2);
    this.addWoodenFence(-8, -28, 15, 0.05);

    for (const [hx, hz] of [[-48, 78], [-72, 65], [38, -16]]) {
      const hy = getTerrainHeight(hx, hz);
      const hayBase = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 1.6, 12), this.matThatch);
      hayBase.position.set(hx, hy + 0.8, hz);
      const hayTop = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.9, 12), this.matThatch);
      hayTop.position.set(hx, hy + 2.45, hz);
      hayBase.castShadow = hayTop.castShadow = true;
      this.group.add(hayBase, hayTop);
      this.collision.addCircle(hx, hz, 1.95);
    }

    // Stone Village Well (ළිඳ) at (-14, 22)
    const wy = getTerrainHeight(-14, 22);
    const wellRing = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 1.05, 14), this.matRock);
    wellRing.position.set(-14, wy + 0.52, 22);
    wellRing.castShadow = true;
    const wellPostL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), this.matBark);
    wellPostL.position.set(-15.2, wy + 1.2, 22);
    const wellPostR = wellPostL.clone();
    wellPostR.position.x = -12.8;
    const wellBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.2), this.matBark);
    wellBeam.position.set(-14, wy + 2.4, 22);
    this.group.add(wellRing, wellPostL, wellPostR, wellBeam);
    this.collision.addCircle(-14, 22, 1.65);

    // Detailed Blacksmith Hearth & Iron Anvil at (21, 13)
    const fy = getTerrainHeight(21, 13);
    const forgeBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.8), this.matRock);
    forgeBase.position.set(21, fy + 0.52, 13);
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.8, 0.25, 10),
      new THREE.MeshStandardMaterial({ color: 0x291108, emissive: 0xff3b00, emissiveIntensity: 1.8 })
    );
    coals.position.set(21, fy + 1.1, 13);
    const anvil = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.65, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.85, roughness: 0.35 })
    );
    anvil.position.set(23.2, fy + 0.35, 13.5);
    this.group.add(forgeBase, coals, anvil);
    this.collision.addBox(21, 13, 2.5, 1.9, 0);
    this.collision.addCircle(23.2, 13.5, 0.55);
    this.addTorch(19.5, fy, 15.5, true);
    this.addTorch(-19.5, getTerrainHeight(-19.5, 45), 45, true);

    // Double-Tiered Kandyan Carved Ambalama Pavilion at (0, 30) — Open interior, solid pillars!
    const ay = getTerrainHeight(0, 30);
    const amb = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b43c, metalness: 0.85, roughness: 0.25 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 9.2), this.matRock);
    floor.position.y = 0.27;
    floor.receiveShadow = true;
    amb.add(floor);

    // 8 Carved Pillars around perimeter (each gets an exact solid circle collider!)
    const pillarCoords: Array<[number, number]> = [
      [-3.8, -3.8], [0, -3.8], [3.8, -3.8],
      [-3.8, 0],               [3.8, 0],
      [-3.8, 3.8],  [0, 3.8],  [3.8, 3.8],
    ];
    for (const [px, pz] of pillarCoords) {
      if (px === 0) continue; // Keep North & South entrances wide open!
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.62), this.matRock);
      pBase.position.set(px, 0.7, pz);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 2.8, 8), this.matBark);
      shaft.position.set(px, 2.45, pz);
      shaft.castShadow = true;
      amb.add(pBase, shaft);
      this.collision.addCircle(0 + px, 30 + pz, 0.48);
    }
    // Side stone sitting ledges (කොට බිත්ති) on East & West sides
    for (const sx of [-3.8, 3.8]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 6.8), this.matRock);
      bench.position.set(sx, 0.85, 0);
      amb.add(bench);
      this.collision.addBox(sx, 30, 0.85, 7.0, 0);
    }

    // Authentic Kandyan Two-Tiered Hipped Tile Roof (මහනුවර දෙමහල් වහලය)
    const lowerRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 7.4, 1.45, 4, 1),
      this.matTile
    );
    lowerRoof.position.y = 4.45;
    lowerRoof.rotation.y = Math.PI / 4;
    lowerRoof.castShadow = true;

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.85, 4), this.matTile);
    upperRoof.position.y = 5.95;
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.castShadow = true;

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 10), goldMat);
    finial.position.y = 7.2;

    amb.add(lowerRoof, upperRoof, finial);
    amb.position.set(0, ay, 30);
    this.group.add(amb);
  }

  private buildAngamMaduwa() {
    const cx = -520, cz = 210;
    const cy = getTerrainHeight(cx, cz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 0.5, 28), this.matMud);
    ring.position.set(cx, cy + 0.22, cz);
    ring.receiveShadow = true;
    this.group.add(ring);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const px = cx + Math.cos(a) * 16.2;
      const pz = cz + Math.sin(a) * 16.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 4.0, 8), this.matBark);
      post.position.set(px, cy + 2.0, pz);
      post.castShadow = true;
      this.group.add(post);
      this.collision.addCircle(px, pz, 0.42);
      if (i % 2 === 0) this.addTorch(px * 0.999, cy, pz, i === 0 || i === 4);
    }

    // Elevated Hunter Tree-Watch Platform (පැල) at (-548, 178)
    const tx = -548, tz = 178, ty = getTerrainHeight(tx, tz);
    const hut = new THREE.Group();
    for (const dx of [-2.1, 2.1]) {
      for (const dz of [-2.1, 2.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 7), this.matBark);
        leg.position.set(dx, 2.4, dz);
        hut.add(leg);
        this.collision.addCircle(tx + dx, tz + dz, 0.32);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 5.2), this.matBark);
    deck.position.y = 4.8;
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.1, 4), this.matThatch);
    tRoof.position.y = 6.9;
    tRoof.rotation.y = Math.PI / 4;
    hut.add(deck, tRoof);
    hut.position.set(tx, ty, tz);
    this.group.add(hut);
  }

  private buildMeghagiriVihara(assets: AssetManager) {
    const cx = -760, cz = -525;
    const cy = getTerrainHeight(cx, cz);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.52 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c542, metalness: 0.88, roughness: 0.2 });

    // Raised Stone Terrace (වැලි මළුව)
    const maluwa = new THREE.Mesh(new THREE.BoxGeometry(48, 1.1, 48), this.matRock);
    maluwa.position.set(cx, cy + 0.5, cz);
    maluwa.receiveShadow = true;

    // Carved Sandakada Pahana (Moonstone) at South stairs
    const moonstone = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 0.25, 24, 1, false, -Math.PI * 0.5, Math.PI),
      this.matRock
    );
    moonstone.position.set(cx, cy + 0.14, cz + 25.5);

    // 3 Concentric Pesawa Rings + Maha Dagoba Bell Dome + Spire
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 17.2, 1.1, 36), whiteMat);
    p1.position.set(cx, cy + 1.5, cz);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 15.6, 1.0, 36), whiteMat);
    p2.position.set(cx, cy + 2.5, cz);
    const p3 = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.2, 0.9, 36), whiteMat);
    p3.position.set(cx, cy + 3.4, cz);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(13.0, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.55), whiteMat);
    dome.position.set(cx, cy + 3.7, cz);
    dome.castShadow = true;

    const hataraskotuwa = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 5.2), whiteMat);
    hataraskotuwa.position.set(cx, cy + 17.2, cz);

    const devata = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 2.2, 16), whiteMat);
    devata.position.set(cx, cy + 19.8, cz);

    const kotkaralla = new THREE.Mesh(new THREE.ConeGeometry(2.0, 7.2, 20), goldMat);
    kotkaralla.position.set(cx, cy + 24.4, cz);

    this.group.add(maluwa, moonstone, p1, p2, p3, dome, hataraskotuwa, devata, kotkaralla);
    this.collision.addCircle(cx, cz, 16.8); // Solid Stupa Dome!

    // Sacred Bodhi Tree Shrine (බෝ මළුව) next to the Stupa at (-732, -518)
    const bx = -732, bz = -518, by = getTerrainHeight(bx, bz);
    const boWall = new THREE.Mesh(new THREE.BoxGeometry(10, 1.6, 10), whiteMat);
    boWall.position.set(bx, by + 0.8, bz);
    this.group.add(boWall);
    this.collision.addBox(bx, bz, 10.4, 10.4, 0);

    const boTree = assets.plantGeos.get('ash') || assets.plantGeos.get('oak');
    if (boTree?.bark && boTree?.leaf) {
      const bt = new THREE.Mesh(boTree.bark, this.matBark);
      const bl = new THREE.Mesh(
        boTree.leaf,
        new THREE.MeshStandardMaterial({
          color: 0x458b2f,
          map: assets.textures.get('leaf_ash') || null,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
        })
      );
      bt.position.set(bx, by + 1.5, bz);
      bl.position.copy(bt.position);
      bt.scale.setScalar(1.85);
      bl.scale.setScalar(1.85);
      bt.castShadow = bl.castShadow = true;
      this.group.add(bt, bl);
    }
  }

  private buildSinhagiriCitadel(assets: AssetManager) {
    const sy = getTerrainHeight(0, -860);
    const frescoTex = assets.textures.get('frescoes');
    const rockTex = assets.textures.get('lionrock');

    // Giant Sculpted Stone Lion Paws Gateway (සිංහ පාද දොරටුව) at Base of Final Ascent (0, -732)!
    const py = getTerrainHeight(0, -732);
    for (const side of [-7.5, 7.5]) {
      const pawBlock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.5, 6.8), this.matRock);
      pawBlock.position.set(side, py + 2.25, -732);
      pawBlock.castShadow = true;
      this.group.add(pawBlock);
      this.collision.addBox(side, -732, 5.4, 7.0, 0);
      for (const claw of [-1.5, 0, 1.5]) {
        const toe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 2.2), this.matRock);
        toe.position.set(side + claw, py + 0.75, -727.8);
        this.group.add(toe);
      }
    }

    // Solid Stone Parapet Guardrails along the Sinhagiri Ascent Ramp so you climb dramatically & safely!
    for (let rz = -738; rz >= -812; rz -= 9) {
      const ry = getTerrainHeight(0, rz);
      for (const side of [-11.5, 11.5]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.1, 7.5), this.matRock);
        merlon.position.set(side, ry + 1.05, rz);
        merlon.castShadow = true;
        this.group.add(merlon);
        this.collision.addBox(side, rz, 1.8, 7.6, 0);
      }
    }

    // Painted Fresco Cliff Gallery & Polished Mirror Wall (කැටපත් පවුර)
    const galleryMat = new THREE.MeshStandardMaterial({
      map: frescoTex || rockTex || null,
      color: frescoTex ? 0xffffff : 0xc88d55,
      roughness: 0.65,
    });
    const frescoWall = new THREE.Mesh(new THREE.BoxGeometry(24, 9.2, 2.6), galleryMat);
    frescoWall.position.set(-18, sy + 4.6, -872);
    frescoWall.rotation.y = 0.25;
    this.group.add(frescoWall);
    this.collision.addBox(-18, -872, 24.4, 3.0, 0.25);

    // Royal Summit Ruined Palace Columns & Central Altar
    for (const px of [-9.5, 9.5]) {
      for (const pz of [-845, -858, -874]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 6.4, 1.85), this.matRock);
        pillar.position.set(px, sy + 3.2, pz);
        pillar.castShadow = true;
        this.group.add(pillar);
        this.collision.addBox(px, pz, 2.1, 2.1, 0);
      }
    }
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.5, 1.4, 8), this.matRock);
    altar.position.set(0, sy + 0.7, -860);
    this.group.add(altar);
    this.collision.addCircle(0, -860, 3.2);
    this.addTorch(-5.2, sy, -855, true);
    this.addTorch(5.2, sy, -855, false);
  }

  private buildThovilClearing() {
    const cx = -520, cz = 820;
    const cy = getTerrainHeight(cx, cz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.5, 0.35, 24), this.matMud);
    ring.position.set(cx, cy + 0.18, cz);
    this.group.add(ring);

    // Woven Palm-Frond Ceremonial Mal Yahana Shrine Arch at North side of Thovil circle
    const shrine = new THREE.Group();
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 4.4, 8), this.matBark);
    pL.position.set(-3.2, 2.2, 0);
    const pR = pL.clone();
    pR.position.x = 3.2;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.2, 0.6), this.matThatch);
    arch.position.set(0, 4.1, 0);
    shrine.add(pL, pR, arch);
    shrine.position.set(cx, cy, cz - 12.5);
    this.group.add(shrine);
    this.collision.addCircle(cx - 3.2, cz - 12.5, 0.45);
    this.collision.addCircle(cx + 3.2, cz - 12.5, 0.45);
    this.addTorch(cx, cy, cz, true);
  }

  private buildDemodaraGorgeAndGemValley() {
    const yaw = Math.atan2(-0.58, 0.81);
    for (let i = -18; i <= 18; i++) {
      const along = i * 2.0;
      const wx = 660 - 0.58 * along;
      const wz = 560 + 0.81 * along;
      const wy = getWalkableHeight(wx, wz);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.32, 1.65), this.matBark);
      plank.position.set(wx, wy - 0.16, wz);
      plank.rotation.y = yaw;
      plank.castShadow = true;
      plank.receiveShadow = true;
      this.group.add(plank);

      if (i % 4 === 0) {
        for (const side of [-3.6, 3.6]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.3, 6), this.matBark);
          post.position.set(wx + 0.81 * side, wy + 1.0, wz + 0.58 * side);
          this.group.add(post);
        }
      }
    }
    // Solid Left & Right Bridge Guardrail Colliders so player cannot walk off the bridge sides!
    for (const side of [-3.75, 3.75]) {
      this.collision.addBox(660 + 0.81 * side, 560 + 0.58 * side, 0.6, 75, yaw);
    }

    // Gem Pit Derrick & Market Stalls
    const gy = getTerrainHeight(744, 638);
    const frame = new THREE.Mesh(new THREE.ConeGeometry(4.6, 6.8, 4, 1, true), this.matBark);
    frame.position.set(744, gy + 3.2, 638);
    this.group.add(frame);
    this.addDetailedVillageHouse(702, 594, -2.1, 7.2, 5.4, true);
    this.addDetailedVillageHouse(604, 518, 0.6, 7.4, 5.6, true);
  }

  private buildKalukotuwaStarFort() {
    const cx = 840, cz = -640;
    const cy = getTerrainHeight(cx, cz);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x23272c, metalness: 0.88, roughness: 0.32 });

    const half = 54;
    // Solid Stone Fort Ramparts leaving a grand 16m South Gateway!
    const segments: Array<[number, number, number, number]> = [
      [cx, cz - half, 108, 4.8],       // North Wall
      [cx + half, cz, 4.8, 108],       // East Wall
      [cx - half, cz, 4.8, 108],       // West Wall
      [cx - 31, cz + half, 46, 4.8],   // South-West Wall
      [cx + 31, cz + half, 46, 4.8],   // South-East Wall
    ];
    for (const [wx, wz, w, d] of segments) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 8.8, d), this.matRock);
      m.position.set(wx, cy + 4.4, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      this.collision.addBox(wx, wz, w + 0.4, d + 0.4, 0); // 100% SOLID FORT WALLS!
    }

    // 4 Corner Bastion Watchtowers + Solid Colliders
    for (const dx of [-half, half]) {
      for (const dz of [-half, half]) {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.8, 13.5, 10), this.matRock);
        tw.position.set(cx + dx, cy + 6.75, cz + dz);
        tw.castShadow = true;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(8.0, 4.2, 10), this.matTile);
        cap.position.set(cx + dx, cy + 15.4, cz + dz);
        this.group.add(tw, cap);
        this.collision.addCircle(cx + dx, cz + dz, 7.9);
      }
    }

    // Commandant Citadel Keep + Side Barracks inside Fort (All 100% solid!)
    const keep = new THREE.Mesh(new THREE.BoxGeometry(26, 11.5, 16), this.matWall);
    keep.position.set(cx, cy + 5.75, cz - 28);
    keep.castShadow = true;
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(19.5, 5.2, 4), this.matTile);
    keepRoof.position.set(cx, cy + 14.0, cz - 28);
    keepRoof.rotation.y = Math.PI / 4;
    this.group.add(keep, keepRoof);
    this.collision.addBox(cx, cz - 28, 26.6, 16.6, 0);

    for (const bx of [cx - 34, cx + 34]) {
      this.addDetailedVillageHouse(bx, cz - 6, bx < cx ? 1.57 : -1.57, 9.0, 6.2, true);
    }

    // Iron Cannons outside South Rampart (for Main Mission 11!)
    for (const canX of [cx - 22, cx, cx + 22]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.6, 10), ironMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(canX, cy + 1.1, cz + half + 4.5);
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.8), this.matBark);
      carriage.position.set(canX, cy + 0.45, cz + half + 4.5);
      this.group.add(barrel, carriage);
      this.collision.addBox(canX, cz + half + 4.5, 1.3, 2.4, 0);
    }

    // Central Flagstaff
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9b36c, metalness: 0.6 })
    );
    pole.position.set(cx, cy + 8, cz);
    this.flagBannerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.8, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x9e1b14, emissive: 0x551108 })
    );
    this.flagBannerMesh.position.set(cx + 2.4, cy + 6.0, cz);
    this.group.add(pole, this.flagBannerMesh);
    this.collision.addCircle(cx, cz, 0.5);

    // Timber Stockade Pen at (742, -508) holding Kandula (solid posts, open front gate!)
    const sy = getTerrainHeight(742, -508);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.sin(a) > 0.65) continue;
      const px = 742 + Math.cos(a) * 11.2;
      const pz = -508 + Math.sin(a) * 11.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.8, 7), this.matBark);
      post.position.set(px, sy + 1.9, pz);
      post.castShadow = true;
      this.group.add(post);
      this.collision.addCircle(px, pz, 0.55);
    }
  }

  private buildInstancedForestsAndRocks(assets: AssetManager) {
    const dummy = new THREE.Object3D();
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const isClearZone = (x: number, z: number, pad = 10) => {
      if (roadDistance(x, z) < pad || riverDistance(x, z) < 18) return true;
      if (Math.hypot(x, z - 30) < 96) return true;          // Rangama Village core
      if (Math.hypot(x - 840, z + 640) < 92) return true;   // Kalukotuwa Fort interior
      if (Math.hypot(x - 742, z + 508) < 18) return true;   // Tusker pen
      if (Math.hypot(x + 520, z - 210) < 26) return true;   // Angam Maduwa
      if (Math.hypot(x + 520, z - 820) < 24) return true;   // Thovil ring
      if (Math.hypot(x + 760, z + 525) < 36) return true;   // Vihara Maluwa
      if (Math.hypot(x, z + 860) < 38) return true;         // Sinhagiri Summit
      return false;
    };

    // 1. THREE REAL BROADLEAF TREE SPECIES FROM plants.bin (oak, ash, aspen) WITH SOLID TRUNK COLLISIONS!
    const speciesList: Array<{ key: string; leafTex: string; count: number; tint: number }> = [
      { key: 'oak',   leafTex: 'leaf_oak',   count: 900, tint: 0xffffff },
      { key: 'ash',   leafTex: 'leaf_ash',   count: 850, tint: 0xf4ffe8 },
      { key: 'aspen', leafTex: 'leaf_aspen', count: 650, tint: 0xfff8e0 },
    ];

    for (const sp of speciesList) {
      const pg = assets.plantGeos.get(sp.key);
      if (!pg?.bark || !pg?.leaf) continue;
      const lTex = assets.textures.get(sp.leafTex);
      const lMat = new THREE.MeshStandardMaterial({
        color: sp.tint,
        map: lTex || null,
        alphaTest: lTex ? 0.38 : 0,
        side: THREE.DoubleSide,
        roughness: 0.78,
      });
      const trunks = new THREE.InstancedMesh(pg.bark, this.matBark, sp.count);
      const crowns = new THREE.InstancedMesh(pg.leaf, lMat, sp.count);
      trunks.castShadow = true;
      crowns.castShadow = true;

      let n = 0;
      for (let att = 0; att < sp.count * 4 && n < sp.count; att++) {
        const x = (rand() - 0.5) * 2900;
        const z = (rand() - 0.5) * 2900;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 1.1 || y > 46 || isClearZone(x, z, 10.5)) continue;

        const s = 0.9 + rand() * 0.85;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        trunks.setMatrixAt(n, dummy.matrix);
        crowns.setMatrixAt(n, dummy.matrix);
        this.collision.addCircle(x, z, 0.45 * s); // SOLID TREE TRUNK!
        n++;
      }
      trunks.count = crowns.count = n;
      this.group.add(trunks, crowns);
    }

    // 2. CURVED RINGED COCONUT & KITUL PALMS WITH DROOPING FEATHER FRONDS & SOLID TRUNKS!
    const palmGeo = createCurvedPalmGeometries();
    const palmBarkMat = new THREE.MeshStandardMaterial({
      color: 0x8b6c4c,
      map: assets.textures.get('palm_d') || null,
      normalMap: assets.textures.get('palm_n') || null,
      roughness: 0.9,
    });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0x4b8a2c,
      side: THREE.DoubleSide,
      roughness: 0.68,
    });
    const PALM_COUNT = 1150;
    const pTrunks = new THREE.InstancedMesh(palmGeo.trunk, palmBarkMat, PALM_COUNT);
    const pCrowns = new THREE.InstancedMesh(palmGeo.crown, palmLeafMat, PALM_COUNT);
    pTrunks.castShadow = true;
    pCrowns.castShadow = true;

    let pPlaced = 0;
    for (let i = 0; i < PALM_COUNT * 4 && pPlaced < PALM_COUNT; i++) {
      const x = (rand() - 0.5) * 2650;
      const z = (rand() - 0.5) * 2650;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.75 || y > 34 || isClearZone(x, z, 8.5)) continue;
      // Leave middle of paddy terrace plots open while lining bund edges
      if (Math.hypot(x, z - 30) < 130 && x < -18 && z > 42 && rand() < 0.7) continue;

      const s = 0.85 + rand() * 0.55;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(pPlaced, dummy.matrix);
      pCrowns.setMatrixAt(pPlaced, dummy.matrix);
      this.collision.addCircle(x, z, 0.36 * s); // SOLID PALM TRUNK!
      pPlaced++;
    }
    pTrunks.count = pCrowns.count = pPlaced;
    this.group.add(pTrunks, pCrowns);

    // 3. REAL 3D SCULPTED GRANITE BOULDERS (rockA & rockB from plants.bin) WITH SOLID COLLISIONS!
    for (const [rKey, dName, nName, count] of [
      ['rockA', 'rockA_d', 'rockA_n', 340],
      ['rockB', 'rockB_d', 'rockB_n', 320],
    ] as const) {
      const rg = assets.plantGeos.get(rKey)?.bark || new THREE.DodecahedronGeometry(1.5, 1);
      const rMat = new THREE.MeshStandardMaterial({
        color: 0x8f877c,
        map: assets.textures.get(dName) || null,
        normalMap: assets.textures.get(nName) || null,
        roughness: 0.88,
      });
      const rInst = new THREE.InstancedMesh(rg, rMat, count);
      rInst.castShadow = true;
      rInst.receiveShadow = true;
      let rPlaced = 0;
      for (let i = 0; i < count * 5 && rPlaced < count; i++) {
        const x = (rand() - 0.5) * 2800;
        const z = (rand() - 0.5) * 2800;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL - 0.2 || isClearZone(x, z, 9.5)) continue;
        const s = 0.85 + rand() * 1.45;
        dummy.position.set(x, y - 0.15, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        rInst.setMatrixAt(rPlaced, dummy.matrix);
        this.collision.addCircle(x, z, 1.25 * s); // SOLID GRANITE BOULDER!
        rPlaced++;
      }
      rInst.count = rPlaced;
      this.group.add(rInst);
    }

    // 4. LUSH UNDERGROWTH: Stealth Bushes (broadleaf), Tropical Ferns (fern), and Wildflowers (flower)!
    const underSpecies: Array<{ key: string; tex: string; count: number; isStealth: boolean }> = [
      { key: 'broadleaf', tex: 'broadleaf_d', count: 950, isStealth: true },
      { key: 'fern',      tex: 'fern_d',      count: 800, isStealth: false },
      { key: 'flower',    tex: 'flower_d',    count: 550, isStealth: false },
    ];
    for (const u of underSpecies) {
      const ug = assets.plantGeos.get(u.key)?.leaf;
      if (!ug) continue;
      const ut = assets.textures.get(u.tex);
      const uMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: ut || null,
        alphaTest: ut ? 0.35 : 0,
        side: THREE.DoubleSide,
        roughness: 0.82,
      });
      const inst = new THREE.InstancedMesh(ug, uMat, u.count);
      let cnt = 0;
      for (let i = 0; i < u.count * 4 && cnt < u.count; i++) {
        const x = (rand() - 0.5) * 2600;
        const z = (rand() - 0.5) * 2600;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.7 || roadDistance(x, z) < 5.5 || Math.hypot(x - 840, z + 640) < 62) continue;
        const s = 0.95 + rand() * 0.65;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        inst.setMatrixAt(cnt, dummy.matrix);
        if (u.isStealth) this.bushes.push({ x, z, r: 2.35 * s });
        cnt++;
      }
      inst.count = cnt;
      this.group.add(inst);
    }
  }

  private addProp(group: string, id: string, label: string, x: number, z: number, mesh: THREE.Object3D, yLift = 0) {
    const y = getWalkableHeight(x, z) + yLift;
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.props.push({ id, group, label, x, y, z, mesh, collected: false });
  }

  private buildQuestProps() {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c542, emissive: 0x8c5b08, metalness: 0.85, roughness: 0.22 });
    const redBarrelMat = new THREE.MeshStandardMaterial({ color: 0x8f2418, emissive: 0x3b0904, roughness: 0.7 });
    const herbMat = new THREE.MeshStandardMaterial({ color: 0x52f285, emissive: 0x1e7a3a, roughness: 0.4 });
    const indigoMat = new THREE.MeshStandardMaterial({ color: 0x4b7bff, emissive: 0x172e80, roughness: 0.4 });

    // M2: Hijacked Village Grain & Wootz-Steel Bullock Cart at (215, 178)
    const cart = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 2.0), this.matBark);
    bed.position.y = 1.0;
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.2, 10, 1, false, 0, Math.PI),
      this.matThatch
    );
    hood.rotation.z = Math.PI / 2;
    hood.position.y = 1.45;
    cart.add(bed, hood);
    this.addProp('m2_grain_cart', 'grain_cart', 'ධාන්‍ය කරත්තය සහ වානේ පෙට්ටිය මුදාගන්න', 215, 178, cart);
    this.collision.addBox(215, 178, 3.5, 2.1, 0);

    // M5: 3 Gunpowder Crates at Demodara Gorge Bridge
    [[654, 552], [666, 562], [675, 571]].forEach(([px, pz], idx) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.25, 12), redBarrelMat);
      this.addProp('m5_powder', `powder_${idx}`, 'වෙඩි බෙහෙත් පෙට්ටිය විනාශ කරන්න', px, pz, barrel, 0.62);
    });

    // M6: First Royal Lion Seal atop Sinhagiri Summit (0, -860)
    const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldMat);
    this.addProp('m6_royal_seal', 'royal_seal', 'පළමු රාජකීය සිංහ මුද්‍රාව ලබාගන්න', 0, -860, seal, 2.1);

    // M7: Second Sunken Water Seal at Mahawewa Bisokotuwa (-172, 178)
    const waterSeal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), indigoMat);
    this.addProp('m7_water_seal', 'water_seal', 'මහ වැවේ ජල මුද්‍රාව ලබාගන්න', -172, 178, waterSeal, 1.4);

    // M8: 3 Enemy Signal Fire Beacons on Northern Mountain Ridge
    [[-340, -670], [-375, -695], [-405, -710]].forEach(([bx, bz], i) => {
      const pyre = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.6, 8), redBarrelMat);
      this.addProp('m8_beacons', `beacon_${i}`, 'සතුරු සංඥා ගිනි මැලය නිවා දමන්න', bx, bz, pyre, 0.8);
    });

    // M11: 3 Outer Rampart Cannon Fuse Triggers at Kalukotuwa South Gate
    [[818, -581], [840, -581], [862, -581]].forEach(([cx, cz], i) => {
      const charge = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), goldMat);
      this.addProp('m11_cannons', `cannon_sab_${i}`, 'කාලතුවක්කුව අක්‍රීය කරන්න', cx, cz, charge, 1.3);
    });

    // M12: Kalukotuwa Central Flagpole Interaction at (840, -640)
    const flagTrigger = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.5, 12), goldMat);
    this.addProp('m12_flagpole', 'fort_flag', 'ජයග්‍රාහී සිංහගිරි ධජය ඔසවන්න!', 840, -640, flagTrigger, 0.25);

    // S1: 5 Golden Gotukola Herbs around Meghagiri Waterfall
    [[-802, -545], [-812, -562], [-825, -548], [-795, -558], [-818, -536]].forEach(([hx, hz], i) => {
      const herb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), herbMat);
      this.addProp('s1_herbs', `herb_${i}`, 'රන් ගොටුකොළ ඔසුව නෙළන්න', hx, hz, herb, 0.45);
    });

    // S2: 4 Ceremonial Thovil Fire Braziers
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.35, 1.3, 8), goldMat);
      this.addProp('s2_torches', `thovil_${i}`, 'තොවිල් යාග ගිනි පන්දම දල්වන්න', -520 + Math.cos(a) * 11, 820 + Math.sin(a) * 11, brazier, 0.65);
    }

    // S3: 4 Hidden Ola-Leaf Manuscripts
    [[-640, -420], [-280, -690], [-55, -735], [-430, -560]].forEach(([sx, sz], i) => {
      const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.4), goldMat);
      this.addProp('s3_scrolls', `scroll_${i}`, 'පැරණි පුස්කොළ පොත ලබාගන්න', sx, sz, scroll, 0.6);
    });

    // S4: Wounded Leopard Snare
    const snare = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.12, 8, 16), herbMat);
    snare.rotation.x = Math.PI / 2;
    this.addProp('s4_leopard', 'leopard_heal', 'තුවාල වූ දිවියාට ඔසු දමා නිදහස් කරන්න', 360, 290, snare, 0.3);

    // S5: 4 Kitul Honey Pots
    [[145, -52], [162, -68], [150, -74], [168, -48]].forEach(([px, pz], i) => {
      const pot = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xb85d28, roughness: 0.65 })
      );
      this.addProp('s5_pots', `pot_${i}`, 'කිතුල් පැණි මුට්ටිය ගන්න', px, pz, pot, 0.45);
    });

    // S6: Stolen Blue Sapphire Chest
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.9), indigoMat);
    this.addProp('s6_gems', 'sapphire_chest', 'නිල් මැණික් පෙට්ටිය ලබාගන්න', 746, 640, chest, 0.45);

    // S7: 3 Bisokotuwa Sluice Stone Breach Markers
    [[-132, 142], [-145, 152], [-158, 162]].forEach(([bx, bz], i) => {
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.5), this.matRock);
      this.addProp('s7_bund', `bund_${i}`, 'වැව් බැම්ම ගල් යොදා ශක්තිමත් කරන්න', bx, bz, block, 0.6);
    });

    // S8: 5 Stone Oil-Lamp Pillars around Meghagiri Vihara
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.8, 8), this.matRock);
      this.addProp('s8_lamps', `lamp_${i}`, 'විහාර ගල් පහන දල්වන්න', -760 + Math.cos(a) * 21, -525 + Math.sin(a) * 21, lamp, 0.9);
    }

    // S10: 3 Ancient Sinhagiri Stone Inscription Steles (සෙල්ලිපි පුවරු)
    [[-6, -748], [6, -782], [-7, -818]].forEach(([ix, iz], i) => {
      const stele = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.35), this.matRock);
      this.addProp('s10_inscriptions', `stele_${i}`, 'පැරණි සෙල්ලිපිය කියවන්න', ix, iz, stele, 1.05);
    });

    // S11: 4 Indigo Dye Shrubs along Riverbank
    [[105, 368], [118, 382], [126, 372], [98, 386]].forEach(([ix, iz], i) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), indigoMat);
      this.addProp('s11_indigo', `indigo_${i}`, 'නිල් අවරිය සායම් මල් නෙළන්න', ix, iz, bush, 0.5);
    });
  }

  update(dt: number, elapsed: number) {
    if (this.waterMat) {
      this.waterMat.roughness = 0.11 + Math.sin(elapsed * 1.8) * 0.025;
    }
    if (this.waterfallMesh) {
      this.waterfallMesh.scale.x = 1 + Math.sin(elapsed * 9) * 0.04;
      this.waterfallMesh.scale.z = 1 + Math.cos(elapsed * 8) * 0.04;
    }
    for (let i = 0; i < this.torches.length; i++) {
      this.torches[i].intensity = 17 + Math.sin(elapsed * 11 + i * 2.1) * 3.5;
    }
  }
}
