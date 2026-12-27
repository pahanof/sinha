import * as THREE from 'three';
import { AssetManager, BeastInstance, CharacterInstance } from './assets';
import { getWalkableHeight, WATER_LEVEL } from './world';
import { NAMED_NPCS, NamedNPCDef } from '../data/worldData';
import { SoundEngine } from './audio';

export interface NamedNPCEntity {
  def: NamedNPCDef;
  char: CharacterInstance;
  x: number;
  y: number;
  z: number;
  markerMesh: THREE.Mesh;
}

export interface AmbientVillager {
  char: CharacterInstance;
  gender: 'male' | 'female';
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetZ: number;
  speed: number;
  waitTimer: number;
}

export interface EnemyEntity {
  id: string;
  group: string;
  name: string;
  isBoss: boolean;
  nonLethal?: boolean;
  char: CharacterInstance;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  state: 'idle' | 'chase' | 'windup' | 'recover' | 'stagger' | 'dead';
  timer: number;
  alerted: boolean;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
}

export interface MountEntity {
  id: string;
  kind: 'horse' | 'elephant' | 'cart';
  name: string;
  beast: BeastInstance;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  riderOffsetY: number;
  riderOffsetZ?: number;
  wheels?: THREE.Object3D[];
  locked?: boolean;
}

export interface Projectile {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  isFire: boolean;
}

export class EntityManager {
  group = new THREE.Group();
  namedNPCs = new Map<string, NamedNPCEntity>();
  villagers: AmbientVillager[] = [];
  enemies: EnemyEntity[] = [];
  mounts: MountEntity[] = [];
  ambientBeasts: Array<{ beast: BeastInstance; x: number; z: number; homeX: number; homeZ: number; tx: number; tz: number; speed: number; wait: number }> = [];
  companionDog: { beast: BeastInstance; x: number; y: number; z: number; yaw: number } | null = null;
  projectiles: Projectile[] = [];
  sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  slashes: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];

  init(scene: THREE.Scene, assets: AssetManager) {
    this.spawnNamedNPCs(assets);
    this.spawnAmbientVillagers(assets);
    this.spawnMountsAndWildlife(assets);
    this.spawnAllEnemyCamps(assets);
    scene.add(this.group);
  }

  private spawnNamedNPCs(assets: AssetManager) {
    const markerGeo = new THREE.OctahedronGeometry(0.24, 0);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0xf4c542, emissive: 0x9c680c });

    for (const def of NAMED_NPCS) {
      const equip =
        def.id === 'guru' || def.id === 'disawe'
          ? 'kastane'
          : def.id === 'bora'
          ? 'bow'
          : 'none';
      const char = assets.spawnCharacter(def.model, def.gender, {
        tint: def.tint,
        equip: equip as any,
      });
      const y = getWalkableHeight(def.x, def.z);
      char.root.position.set(def.x, y, def.z);
      char.root.rotation.y = def.yaw;
      if (def.idleAct) {
        char.play(def.idleAct);
      } else {
        char.play('idle_look_around');
      }

      const markerMesh = new THREE.Mesh(markerGeo, markerMat);
      markerMesh.position.set(0, 2.25, 0);
      char.root.add(markerMesh);

      this.group.add(char.root);
      this.namedNPCs.set(def.id, { def, char, x: def.x, y, z: def.z, markerMesh });
    }
  }

  private spawnAmbientVillagers(assets: AssetManager) {
    // 36 living Sri Lankan villagers across Rangama, Meghagiri Vihara, Ratna Bazaar, and roads!
    const hubs: Array<[number, number, number]> = [
      [0, 30, 95],     // Rangama Village & Paddy Bunds
      [-755, -510, 40],// Meghagiri Vihara Pilgrims
      [675, 580, 45],  // Ratna Gem Valley Market
      [-515, 205, 30], // Angam trainees
      [110, 85, 70],   // Eastern Cart Road
    ];
    const maleModels = ['Male_Farmer', 'Male_Potter', 'Male_Weaver', 'Male_Elder'];
    const femaleModels = ['Female_Farmer', 'Female_Potter', 'Female_Weaver', 'Female_Wife', 'Female_Lady'];

    for (let i = 0; i < 36; i++) {
      const [hx, hz, rad] = hubs[i % hubs.length];
      const gender: 'male' | 'female' = i % 2 === 0 ? 'male' : 'female';
      const list = gender === 'male' ? maleModels : femaleModels;
      const model = list[i % list.length];
      const char = assets.spawnCharacter(model, gender);
      const a = (i * 2.399) % (Math.PI * 2);
      const r = 8 + ((i * 17) % rad);
      const x = hx + Math.cos(a) * r;
      const z = hz + Math.sin(a) * r;
      const y = Math.max(WATER_LEVEL + 0.3, getWalkableHeight(x, z));
      char.root.position.set(x, y, z);
      this.group.add(char.root);
      this.villagers.push({
        char,
        gender,
        homeX: hx,
        homeZ: hz,
        x,
        y,
        z,
        targetX: x,
        targetZ: z,
        speed: 1.45 + (i % 4) * 0.18,
        waitTimer: (i % 5) * 1.1,
      });
    }
  }

  private spawnMountsAndWildlife(assets: AssetManager) {
    // 1. Player's Bonded Kandyan Steed ("වේග අසු") in Rangama Village
    const horse = assets.spawnBeast('horse');
    if (horse) {
      const hx = 10, hz = 24;
      const hy = getWalkableHeight(hx, hz);
      horse.root.position.set(hx, hy, hz);
      this.group.add(horse.root);
      this.mounts.push({
        id: 'hero_horse',
        kind: 'horse',
        name: 'රන්ගම ජව අශ්වයා',
        beast: horse,
        x: hx,
        y: hy,
        z: hz,
        yaw: 0.4,
        speed: 15.5,
        riderOffsetY: 1.38,
      });
    }

    // 2. Second Horse near Meghagiri / Gorge
    const horse2 = assets.spawnBeast('horse');
    if (horse2) {
      const hx = 610, hz = 515;
      const hy = getWalkableHeight(hx, hz);
      horse2.root.position.set(hx, hy, hz);
      this.group.add(horse2.root);
      this.mounts.push({
        id: 'gorge_horse',
        kind: 'horse',
        name: 'දිසාවේගේ යුද අශ්වයා',
        beast: horse2,
        x: hx,
        y: hy,
        z: hz,
        yaw: -0.7,
        speed: 15.8,
        riderOffsetY: 1.38,
      });
    }

    // 3. KANDULA THE ROYAL WAR TUSKER ELEPHANT ("කණ්ඩුල රාජකීය ඇතා") at Timber Stockade (742, -508)
    const tusker = assets.spawnBeast('elephant');
    if (tusker) {
      const ex = 742, ez = -508;
      const ey = getWalkableHeight(ex, ez);
      tusker.root.position.set(ex, ey, ez);
      this.group.add(tusker.root);
      this.mounts.push({
        id: 'kandula',
        kind: 'elephant',
        name: 'කණ්ඩුල රාජකීය ඇතා',
        beast: tusker,
        x: ex,
        y: ey,
        z: ez,
        yaw: 2.5,
        speed: 11.5,
        riderOffsetY: 2.65,
        locked: true, // Freed in Main Quest 7 (or when stockade guards defeated!)
      });
    }

    // 4. Village Sanctuary Tusker near Meghagiri Vihara (-730, -490)
    const templeTusker = assets.spawnBeast('elephant');
    if (templeTusker) {
      const ex = -730, ez = -490;
      const ey = getWalkableHeight(ex, ez);
      templeTusker.root.position.set(ex, ey, ez);
      this.group.add(templeTusker.root);
      this.mounts.push({
        id: 'vihara_tusker',
        kind: 'elephant',
        name: 'විහාරයේ මංගල හස්තියා',
        beast: templeTusker,
        x: ex,
        y: ey,
        z: ez,
        yaw: 0.9,
        speed: 11.0,
        riderOffsetY: 2.65,
      });
    }

    // 4b. DRIVABLE VILLAGE BULLOCK CART ("රන්ගම ගොන් කරත්තය") at (16, 40)
    const cartBull = assets.spawnBeast('bull');
    if (cartBull) {
      const cx = 16, cz = 40;
      const cy = getWalkableHeight(cx, cz);
      cartBull.root.position.set(cx, cy, cz);

      // Build authentic wooden hooded Sri Lankan Bullock Cart hitched behind the Bull!
      const cartRig = new THREE.Group();
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x5e3a1c, roughness: 0.88 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x3f2410, roughness: 0.9 });
      const hoodMat = new THREE.MeshStandardMaterial({ color: 0xd4b277, roughness: 0.85, side: THREE.DoubleSide });

      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 2.7), woodMat);
      bed.position.set(0, 0.88, -2.05);
      bed.castShadow = true;

      const shaftL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 6), woodMat);
      shaftL.rotation.x = Math.PI / 2;
      shaftL.position.set(-0.48, 0.92, -0.35);
      const shaftR = shaftL.clone();
      shaftR.position.x = 0.48;

      const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), woodMat);
      yoke.rotation.z = Math.PI / 2;
      yoke.position.set(0, 1.04, 0.72);

      const hood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 2.4, 12, 1, true, 0, Math.PI),
        hoodMat
      );
      hood.rotation.z = Math.PI / 2;
      hood.rotation.y = Math.PI / 2;
      hood.position.set(0, 1.05, -2.1);
      hood.castShadow = true;

      const wheelGeo = new THREE.TorusGeometry(0.62, 0.075, 8, 18);
      const wL = new THREE.Mesh(wheelGeo, wheelMat);
      wL.rotation.y = Math.PI / 2;
      wL.position.set(-0.96, 0.68, -2.05);
      const wR = wL.clone();
      wR.position.x = 0.96;

      cartRig.add(bed, shaftL, shaftR, yoke, hood, wL, wR);
      cartBull.root.add(cartRig);
      this.group.add(cartBull.root);

      this.mounts.push({
        id: 'village_cart',
        kind: 'cart',
        name: 'රන්ගම ගොන් කරත්තය',
        beast: cartBull,
        x: cx,
        y: cy,
        z: cz,
        yaw: -0.4,
        speed: 9.8,
        riderOffsetY: 1.05,
        riderOffsetZ: -1.15,
        wheels: [wL, wR],
      });
    }
    // 5. Companion Dog "කළුවා" (Kaluwa) following the Hero!
    const dog = assets.spawnBeast('dog');
    if (dog) {
      const dy = getWalkableHeight(3, 32);
      dog.root.position.set(3, dy, 32);
      this.group.add(dog.root);
      this.companionDog = { beast: dog, x: 3, y: dy, z: 32, yaw: 0 };
    }

    // 6. Grazing Water Buffaloes & Bullock Cart Bulls around Mahawewa & Paddy Plains
    const herdSpots: Array<[string, number, number]> = [
      ['buffalo', -75, 95],
      ['buffalo', -92, 110],
      ['buffalo', -60, 128],
      ['bull', 212, 176], // Hitched near M2 Grain Cart!
      ['bull', 25, 42],
      ['leopard', 360, 290], // S4 Wounded Leopard!
    ];
    for (const [kind, bx, bz] of herdSpots) {
      const b = assets.spawnBeast(kind);
      if (!b) continue;
      const by = getWalkableHeight(bx, bz);
      b.root.position.set(bx, by, bz);
      this.group.add(b.root);
      this.ambientBeasts.push({
        beast: b,
        x: bx,
        z: bz,
        homeX: bx,
        homeZ: bz,
        tx: bx,
        tz: bz,
        speed: kind === 'leopard' ? 0 : 1.1,
        wait: 2,
      });
    }
  }

  private addEnemy(
    assets: AssetManager,
    group: string,
    id: string,
    name: string,
    model: string,
    x: number,
    z: number,
    opts?: { hp?: number; dmg?: number; isBoss?: boolean; nonLethal?: boolean; equip?: 'kastane' | 'musket' | 'spear'; tint?: number; scale?: number }
  ) {
    const char = assets.spawnCharacter(model, 'male', {
      equip: opts?.equip || 'kastane',
      tint: opts?.tint,
      scale: opts?.scale,
    });
    const y = getWalkableHeight(x, z);
    char.root.position.set(x, y, z);
    char.play('sword_idle');

    // Overhead 3D Health Bar
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, (opts?.isBoss ? 2.45 : 2.08), 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x1a0804, side: THREE.DoubleSide })
    );
    const hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.085),
      new THREE.MeshBasicMaterial({ color: opts?.nonLethal ? 0xf4c542 : 0xe63b2e, side: THREE.DoubleSide })
    );
    hpBarFill.position.z = 0.01;
    hpBarGroup.add(bg, hpBarFill);
    char.root.add(hpBarGroup);

    this.group.add(char.root);
    const maxHp = opts?.hp || 80;
    this.enemies.push({
      id,
      group,
      name,
      isBoss: !!opts?.isBoss,
      nonLethal: opts?.nonLethal,
      char,
      x,
      y,
      z,
      homeX: x,
      homeZ: z,
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      damage: opts?.dmg || 14,
      state: 'idle',
      timer: 0,
      alerted: false,
      hpBarFill,
      hpBarGroup,
    });
  }

  private spawnAllEnemyCamps(assets: AssetManager) {
    // M1: 2 Angam Maduwa Sparring Disciples (non-lethal friendly sparring!)
    this.addEnemy(assets, 'm1_spar', 'spar_1', 'අංගම් ශිෂ්‍ය කසුන්', 'Male_Hunter', -524, 218, { hp: 55, dmg: 7, nonLethal: true, equip: 'kastane' });
    this.addEnemy(assets, 'm1_spar', 'spar_2', 'අංගම් ශිෂ්‍ය නුවන්', 'Male_Farmer', -530, 212, { hp: 55, dmg: 7, nonLethal: true, equip: 'spear' });

    // M2: 3 Grain Cart Redcoat Raiders at (210, 175)
    this.addEnemy(assets, 'm2_cart_guards', 'm2_1', 'රතු කබා මුර සෙබළා', 'Male_Redcoat', 205, 172, { hp: 75, dmg: 12 });
    this.addEnemy(assets, 'm2_cart_guards', 'm2_2', 'රතු කබා මුර සෙබළා', 'Male_Redcoat2', 214, 182, { hp: 75, dmg: 12, equip: 'spear' });
    this.addEnemy(assets, 'm2_cart_guards', 'm2_3', 'බදු පරීක්ෂක නිලධාරියා', 'Male_Officer', 218, 170, { hp: 95, dmg: 15 });

    // M3: 4 Forest Poachers / Mercenaries at (-650, -110)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this.addEnemy(assets, 'm3_poachers', `m3_${i}`, 'කැලෑ කුලී දඩයක්කාරයා', i % 2 ? 'Male_Redcoat' : 'Male_Hunter', -650 + Math.cos(a) * 9, -110 + Math.sin(a) * 9, {
        hp: 80,
        dmg: 13,
        tint: 0x553322,
      });
    }

    // M5: 4 Demodara Gorge Bridge Guards at (655, 555)
    const bridgePts: Array<[number, number]> = [[646, 548], [655, 556], [668, 565], [676, 572]];
    bridgePts.forEach(([bx, bz], i) => {
      this.addEnemy(assets, 'm5_bridge_guards', `m5_${i}`, i === 3 ? 'දුර්ග මුර නායක' : 'රතු කබා තුවක්කුකරු', i === 3 ? 'Male_Officer' : 'Male_Redcoat2', bx, bz, {
        hp: i === 3 ? 120 : 85,
        dmg: 15,
        equip: i % 2 ? 'spear' : 'kastane',
      });
    });

    // M6: 3 Sinhagiri Rock Base Expedition Guards at (0, -745)
    this.addEnemy(assets, 'm6_rock_guards', 'm6_1', 'ගවේෂක රතු කබා සෙබළා', 'Male_Redcoat', -8, -742, { hp: 90, dmg: 15 });
    this.addEnemy(assets, 'm6_rock_guards', 'm6_2', 'ගවේෂක රතු කබා සෙබළා', 'Male_Redcoat2', 9, -744, { hp: 90, dmg: 15, equip: 'spear' });
    this.addEnemy(assets, 'm6_rock_guards', 'm6_3', 'ගවේෂක කපිතාන්', 'Male_Officer', 0, -752, { hp: 130, dmg: 18 });

    // M7: 3 Tusker Stockade Wardens at (735, -515)
    this.addEnemy(assets, 'm7_stockade', 'm7_1', 'ඇත් ගාලේ මුරකරු', 'Male_Redcoat', 730, -504, { hp: 95, dmg: 16 });
    this.addEnemy(assets, 'm7_stockade', 'm7_2', 'ඇත් ගාලේ මුරකරු', 'Male_Redcoat2', 748, -502, { hp: 95, dmg: 16, equip: 'spear' });
    this.addEnemy(assets, 'm7_stockade', 'm7_3', 'දැව කඳවුරේ ප්‍රධානියා', 'Male_Officer', 738, -520, { hp: 135, dmg: 18 });

    // S6: 3 Gem Pit Bandits at (740, 635)
    for (let i = 0; i < 3; i++) {
      this.addEnemy(assets, 's6_bandits', `s6_${i}`, 'මැණික් මංකොල්ලකරු', 'Male_Hunter', 736 + i * 6, 632 + (i % 2) * 6, {
        hp: 85,
        dmg: 14,
        tint: 0x8a1c14,
      });
    }

    // M8: KALUKOTUWA FINAL BOSS — CAPTAIN HENRY + 4 ELITE ROYAL DRAGOONS at (840, -640)
    this.addEnemy(assets, 'm8_final_boss', 'boss_henry', 'කපිතාන් හෙන්රි — කළුකොටුවේ සෙන්පති', 'Male_Officer', 840, -650, {
      hp: 340,
      dmg: 24,
      isBoss: true,
      scale: 1.12,
      tint: 0xffd24c,
      equip: 'kastane',
    });
    const fortGuards: Array<[number, number]> = [[826, -632], [854, -632], [828, -648], [852, -648]];
    fortGuards.forEach(([fx, fz], i) => {
      this.addEnemy(assets, 'm8_final_boss', `m8_g${i}`, 'කළුකොටුවේ ප්‍රභූ ආරක්ෂකයා', i % 2 ? 'Male_Redcoat' : 'Male_Redcoat2', fx, fz, {
        hp: 110,
        dmg: 17,
        equip: i % 2 ? 'spear' : 'kastane',
      });
    });
  }

  spawnSlashArc(x: number, y: number, z: number, yaw: number, heavy = false) {
    const geo = new THREE.RingGeometry(heavy ? 1.15 : 0.85, heavy ? 2.25 : 1.65, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
    const mat = new THREE.MeshBasicMaterial({
      color: heavy ? 0xff9922 : 0xffe48f,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 1.15, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    mesh.rotation.x = Math.PI / 2 + (heavy ? 0.18 : -0.22);
    mesh.rotation.z = (Math.random() - 0.5) * 0.4;
    this.group.add(mesh);
    this.slashes.push({ mesh, life: heavy ? 0.28 : 0.2, maxLife: heavy ? 0.28 : 0.2 });
  }

  spawnSparkBurst(x: number, y: number, z: number, color = 0xffcc33, count = 10) {
    const geo = new THREE.SphereGeometry(0.07, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7),
        life: 0.42 + Math.random() * 0.25,
      });
    }
  }

  update(
    dt: number,
    elapsed: number,
    heroPos: THREE.Vector3,
    heroStealthed: boolean,
    camera: THREE.Camera,
    sound: SoundEngine,
    onHeroHit: (dmg: number, attacker: EnemyEntity) => void,
    onEnemyKilled: (enemy: EnemyEntity) => void
  ): EnemyEntity | null {
    // 1. Named NPCs gentle animation, face-hero & 'talk' gesture when speaking!
    const speakingWho = sound.activeWho;
    const WHO_TO_NPC: Record<string, string> = {
      GUR: 'guru', SMITH: 'smith', TIKIRI: 'tikiri', VEDA: 'veda',
      POTTER: 'potter', TAPPER: 'tapper', BORA: 'bora', MONK: 'monk',
      YAK: 'yak', DISAWE: 'disawe', GEM: 'gem',
    };
    const activeNpcId = WHO_TO_NPC[speakingWho] || '';

    for (const npc of this.namedNPCs.values()) {
      const distH = Math.hypot(npc.x - heroPos.x, npc.z - heroPos.z);
      if (distH < 120) {
        npc.char.mixer.update(dt);
        npc.markerMesh.rotation.y = elapsed * 2.2;
        npc.markerMesh.position.y = 2.22 + Math.sin(elapsed * 3) * 0.1;

        if (npc.def.id === activeNpcId || (distH < 5.5 && speakingWho === 'HERO')) {
          const targetYaw = Math.atan2(heroPos.x - npc.x, heroPos.z - npc.z);
          npc.char.root.rotation.y = targetYaw;
          npc.char.play(npc.def.id === activeNpcId ? 'talk' : 'listen');
        } else if (npc.char.currentAnim === 'talk' || npc.char.currentAnim === 'listen') {
          npc.char.play(npc.def.idleAct || 'idle_look_around');
        }
      }
    }

    // 2. Ambient Villagers wandering peacefully
    for (const v of this.villagers) {
      const distHero = Math.hypot(v.x - heroPos.x, v.z - heroPos.z);
      if (distHero > 160) continue;
      v.char.mixer.update(dt);
      if (v.waitTimer > 0) {
        v.waitTimer -= dt;
        v.char.play('idle');
        if (v.waitTimer <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = 6 + Math.random() * 28;
          v.targetX = v.homeX + Math.cos(a) * r;
          v.targetZ = v.homeZ + Math.sin(a) * r;
        }
      } else {
        const dx = v.targetX - v.x;
        const dz = v.targetZ - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.0) {
          v.waitTimer = 2.5 + Math.random() * 4;
        } else {
          v.x += (dx / d) * v.speed * dt;
          v.z += (dz / d) * v.speed * dt;
          v.y = Math.max(WATER_LEVEL + 0.1, getWalkableHeight(v.x, v.z));
          v.char.root.position.set(v.x, v.y, v.z);
          v.char.root.rotation.y = Math.atan2(dx, dz);
          v.char.play('walk');
        }
      }
    }

    // 3. Companion Hunting Dog "කළුවා" loyally trotting near Hero
    if (this.companionDog) {
      const dog = this.companionDog;
      dog.beast.mixer?.update(dt);
      const dx = heroPos.x - 2.2 - dog.x;
      const dz = heroPos.z + 1.8 - dog.z;
      const d = Math.hypot(dx, dz);
      if (d > 45) {
        dog.x = heroPos.x - 2.5;
        dog.z = heroPos.z + 2.0;
      } else if (d > 2.6) {
        const spd = d > 10 ? 9.5 : 4.6;
        dog.x += (dx / d) * spd * dt;
        dog.z += (dz / d) * spd * dt;
        dog.yaw = Math.atan2(dx, dz);
        dog.beast.play('stand');
      } else {
        dog.beast.play('sit');
      }
      dog.y = Math.max(WATER_LEVEL, getWalkableHeight(dog.x, dog.z));
      dog.beast.root.position.set(dog.x, dog.y, dog.z);
      dog.beast.root.rotation.y = dog.yaw;
    }

    // 4. Mounts & Ambient Wildlife
    for (const m of this.mounts) {
      m.beast.mixer?.update(dt);
    }
    for (const ab of this.ambientBeasts) {
      if (Math.hypot(ab.x - heroPos.x, ab.z - heroPos.z) > 170) continue;
      ab.beast.mixer?.update(dt);
      if (ab.speed <= 0) continue;
      if (ab.wait > 0) {
        ab.wait -= dt;
        if (ab.wait <= 0) {
          const a = Math.random() * Math.PI * 2;
          ab.tx = ab.homeX + Math.cos(a) * 14;
          ab.tz = ab.homeZ + Math.sin(a) * 14;
        }
      } else {
        const dx = ab.tx - ab.x, dz = ab.tz - ab.z;
        const d = Math.hypot(dx, dz);
        if (d < 1) {
          ab.wait = 4 + Math.random() * 5;
          ab.beast.play('graze');
        } else {
          ab.x += (dx / d) * ab.speed * dt;
          ab.z += (dz / d) * ab.speed * dt;
          ab.beast.root.position.set(ab.x, Math.max(WATER_LEVEL, getWalkableHeight(ab.x, ab.z)), ab.z);
          ab.beast.root.rotation.y = Math.atan2(dx, dz);
          ab.beast.play('walk');
        }
      }
    }

    // 5. Projectiles (Arrows & Musket Balls)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.isFire) p.vel.y -= 9.8 * 0.45 * dt; // slight arrow arc
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.vel.lengthSq() > 0.1) {
        p.mesh.lookAt(p.pos.clone().add(p.vel));
      }

      let hit = false;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(p.pos.x - e.x, p.pos.z - e.z) < 1.35 && Math.abs(p.pos.y - (e.y + 1.1)) < 1.45) {
          this.damageEnemy(e, p.damage, sound, onEnemyKilled);
          this.spawnSparkBurst(p.pos.x, p.pos.y, p.pos.z, p.isFire ? 0xff6611 : 0xffe088, 12);
          hit = true;
          break;
        }
      }

      if (hit || p.life <= 0 || p.pos.y < getWalkableHeight(p.pos.x, p.pos.z)) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 6. Spark particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(Math.max(0.01, s.life * 2));
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // 6b. 3D Sword Slash Arc fade & sweep
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.life -= dt;
      const t = Math.max(0, sl.life / sl.maxLife);
      (sl.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.85;
      sl.mesh.scale.setScalar(1 + (1 - t) * 0.28);
      if (sl.life <= 0) {
        this.group.remove(sl.mesh);
        this.slashes.splice(i, 1);
      }
    }
    // 7. Enemies & Combat AI
    let activeBoss: EnemyEntity | null = null;
    const detectRange = heroStealthed ? 9.5 : 28;

    for (const e of this.enemies) {
      const dist = Math.hypot(heroPos.x - e.x, heroPos.z - e.z);
      if (dist > 140) continue;
      e.char.mixer.update(dt);

      if (e.state === 'dead') {
        e.hpBarGroup.visible = false;
        continue;
      }

      e.hpBarGroup.visible = dist < 34;
      e.hpBarGroup.lookAt(camera.position);
      const ratio = Math.max(0, e.hp / e.maxHp);
      e.hpBarFill.scale.x = Math.max(0.001, ratio);
      e.hpBarFill.position.x = -(1 - ratio) * 0.52;

      if (e.isBoss && dist < 55) activeBoss = e;

      const dx = heroPos.x - e.x;
      const dz = heroPos.z - e.z;

      if (e.state === 'stagger') {
        e.timer -= dt;
        if (e.timer <= 0) e.state = 'chase';
        continue;
      }

      if (e.state === 'idle') {
        e.char.play('sword_idle');
        if (dist < detectRange) {
          e.state = 'chase';
          if (!e.alerted) {
            e.alerted = true;
            if (e.isBoss) sound.speak('m8_boss');
            else if (!e.nonLethal && Math.random() < 0.45) {
              sound.speak(Math.random() < 0.5 ? 'amb_guard_alert1' : 'amb_guard_alert2');
            }
          }
        }
      } else if (e.state === 'chase') {
        if (dist > 54 && Math.hypot(e.x - e.homeX, e.z - e.homeZ) > 55) {
          e.state = 'idle';
          continue;
        }
        e.yaw = Math.atan2(dx, dz);
        e.char.root.rotation.y = e.yaw;
        if (dist > 2.25) {
          const spd = e.isBoss ? 4.6 : 3.85;
          e.x += (dx / dist) * spd * dt;
          e.z += (dz / dist) * spd * dt;
          e.y = getWalkableHeight(e.x, e.z);
          e.char.root.position.set(e.x, e.y, e.z);
          e.char.play('run');
        } else {
          e.state = 'windup';
          e.timer = e.isBoss ? 0.46 : 0.55;
          e.char.play(Math.random() < 0.35 ? 'heavy' : 'cut1', 0.1, true, 0.9);
        }
      } else if (e.state === 'windup') {
        e.yaw = Math.atan2(dx, dz);
        e.char.root.rotation.y = e.yaw;
        e.timer -= dt;
        if (e.timer <= 0) {
          if (dist < 2.95) {
            onHeroHit(e.damage, e);
          }
          if ((e.state as string) !== 'stagger') {
            e.state = 'recover';
            e.timer = 0.72 + Math.random() * 0.35;
          }
        }
      } else if (e.state === 'recover') {
        e.timer -= dt;
        if (e.timer <= 0) e.state = 'chase';
      }
    }

    return activeBoss;
  }

  damageEnemy(e: EnemyEntity, amount: number, sound: SoundEngine, onEnemyKilled: (enemy: EnemyEntity) => void) {
    if (e.state === 'dead') return;
    e.hp = Math.max(0, e.hp - amount);
    e.alerted = true;
    sound.playSprite('cries', 'painM', 0.55);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.hpBarGroup.visible = false;
      e.char.play(e.nonLethal ? 'kneel' : 'fall', 0.12, true);
      sound.playSprite('cries', 'dieM', 0.65);
      onEnemyKilled(e);
    } else {
      e.state = 'stagger';
      e.timer = 0.42;
      e.char.play('hit', 0.08, true);
    }
  }
}
