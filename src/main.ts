import './style.css';
import * as THREE from 'three';
import { AssetManager, CharacterInstance } from './engine/assets';
import { SoundEngine } from './engine/audio';
import { WorldBuilder, getWalkableHeight, WATER_LEVEL, WorldProp } from './engine/world';
import { EntityManager, EnemyEntity, MountEntity, NamedNPCEntity } from './engine/entities';
import { MapRenderer } from './engine/mapRenderer';
import { HALF_WORLD, QUESTS, QuestDef, REGIONS, SKILLS } from './data/worldData';

interface QuestProgress {
  started: boolean;
  completed: boolean;
  stageIdx: number;
  count: number;
}

interface SaveData {
  x: number;
  z: number;
  gold: number;
  sp: number;
  karma: number;
  potions: number;
  herbs: number;
  arrows: number;
  bullets: number;
  unlockedWeapons: number[];
  skills: Record<string, number>;
  trackedQuestId: string;
  quests: Record<string, QuestProgress>;
}

const SAVE_KEY = 'sinhagiri_asipatha_save_v1';

const WEATHERS = [
  { name: 'හිරු උදාව',   sky: 0xd98a4e, fog: 0xc98b5b, fogDens: 0.0021, sunColor: 0xffd296, sunInt: 2.35, ambInt: 0.88, rain: false },
  { name: 'මද්දහන',     sky: 0x6cb4e8, fog: 0x9bcbe8, fogDens: 0.0015, sunColor: 0xfff6e3, sunInt: 2.75, ambInt: 1.08, rain: false },
  { name: 'සැඳෑ මීදුම',  sky: 0xc45c35, fog: 0x9e5138, fogDens: 0.0027, sunColor: 0xff8c4a, sunInt: 1.95, ambInt: 0.75, rain: false },
  { name: 'තරු රාත්‍රිය', sky: 0x0f1a2e, fog: 0x101c30, fogDens: 0.0033, sunColor: 0x6f95d9, sunInt: 0.82, ambInt: 0.48, rain: false },
  { name: 'මෝසම් වැස්ස', sky: 0x3b4d59, fog: 0x455863, fogDens: 0.0044, sunColor: 0x9ab0bf, sunInt: 1.1,  ambInt: 0.65, rain: true },
];

const MANTRAS = [
  { id: 'power',   name: 'ඇතාගේ බලේ',       voice: 'mantra_power',   desc: 'තත්පර 15කට අසිපත් ප්‍රහාර බලය +60% කින් ඉහළ නංවයි!' },
  { id: 'heal',    name: 'කොළේ පණ',         voice: 'mantra_heal',    desc: 'ප්‍රාණ ශක්තිය +55 ක් සහ සම්පූර්ණ ජවය ක්ෂණිකව ලබාදෙයි!' },
  { id: 'stealth', name: 'අඳුරේ සෙවණ',       voice: 'mantra_stealth', desc: 'තත්පර 15කට සතුරන්ගේ දෑසට නොපෙනෙන අඳුරු ආවරණයක්!' },
  { id: 'rain',    name: 'වැස්සේ ආශිර්වාදය', voice: 'mantra_rain',    desc: 'අහස අමතා මෝසම් වැසි කුණාටුව කැඳවයි!' },
];

class SinhagiriGame {
  renderer!: THREE.WebGLRenderer;
  scene!: THREE.Scene;
  camera!: THREE.PerspectiveCamera;
  sunLight!: THREE.DirectionalLight;
  hemiLight!: THREE.HemisphereLight;
  rainPoints!: THREE.Points;
  skyBeacon!: THREE.Mesh;
  mantraRing!: THREE.Mesh;

  assets!: AssetManager;
  sound = new SoundEngine();
  world = new WorldBuilder();
  entities = new EntityManager();
  mapRenderer!: MapRenderer;

  hero!: CharacterInstance;
  heroPos = new THREE.Vector3(0, 6, 36);
  heroVelY = 0;
  heroYaw = Math.PI;
  grounded = true;
  swimming = false;
  crouching = false;
  stealthed = false;

  hp = 120;
  maxHp = 120;
  stamina = 100;
  maxStamina = 100;

  currentWeapon = 0;
  unlockedWeapons = new Set<number>([0, 3]);
  comboStep = 0;
  attackCooldown = 0;
  rollTimer = 0;
  guardActive = false;
  guardStartAt = 0;
  aimActive = false;

  mantraIdx = 0;
  mantraCooldown = 0;
  powerBuffTimer = 0;
  stealthVeilTimer = 0;
  camShake = 0;

  mountedOn: MountEntity | null = null;

  camYaw = 0;
  camPitch = 0.28;
  camDist = 6.2;
  pointerLocked = false;
  draggingLook = false;

  keys = new Set<string>();
  playing = false;
  modalOpen: string | null = null;

  weatherIdx = 0;
  currentRegionId = '';
  customPin: { x: number; z: number } | null = null;
  firedSituations = new Set<string>();
  ambientSfxTimer = 6;

  gold = 50;
  skillPoints = 1;
  karma = 18;
  potions = 3;
  herbs = 2;
  arrows = 20;
  bullets = 10;
  skills: Record<string, number> = { sword: 0, parry: 0, vital: 0, stamina: 0, ranged: 0 };

  quests = new Map<string, QuestProgress>();
  trackedQuestId = 'M1';

  private stepSfxTimer = 0;
  private toastTimer: number | null = null;
  private regionTimer: number | null = null;

  async boot() {
    this.spawnFallingLeaves();
    this.setupThree();
    this.mapRenderer = new MapRenderer();
    await this.sound.init();

    this.sound.onSubtitle = (speaker, text, active) => {
      const box = document.getElementById('subtitle-box')!;
      if (!active) {
        box.classList.add('hidden');
        return;
      }
      document.getElementById('sub-speaker')!.textContent = speaker;
      document.getElementById('sub-text')!.textContent = text;
      box.classList.remove('hidden');
    };

    this.assets = new AssetManager(this.renderer);
    try {
      await this.assets.loadAll((pct, msg) => {
        document.getElementById('load-fill')!.style.width = `${pct}%`;
        document.getElementById('load-text')!.textContent = `${msg} (${pct}%)`;
      });

      this.world.build(this.scene, this.assets);
      this.entities.init(this.scene, this.assets);
      this.spawnHero();
      this.initQuestDefaults();
      this.bindUIAndInput();
    } catch (err: any) {
      console.error('Boot error:', err);
      document.getElementById('load-text')!.textContent = `දෝෂයක්: ${err?.message || err}`;
      return;
    }

    if (localStorage.getItem(SAVE_KEY)) {
      document.getElementById('btn-continue')!.classList.remove('hidden');
    }
    document.getElementById('load-box')!.classList.add('hidden');
    document.getElementById('menu-buttons')!.classList.remove('hidden');
    if (window.location.search.includes('autostart=1')) {
      this.startGame(false);
    }

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.tick(dt, now / 1000);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private spawnFallingLeaves() {
    const layer = document.getElementById('leaf-layer')!;
    for (let i = 0; i < 12; i++) {
      const lf = document.createElement('div');
      lf.className = 'bo-leaf';
      lf.style.left = `${12 + i * 8}vw`;
      lf.style.animationDuration = `${10 + (i % 5) * 2.4}s`;
      lf.style.animationDelay = `${-i * 1.9}s`;
      layer.appendChild(lf);
    }
  }

  private setupThree() {
    const wrap = document.getElementById('canvas-wrap')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    wrap.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WEATHERS[0].sky);
    this.scene.fog = new THREE.FogExp2(WEATHERS[0].fog, WEATHERS[0].fogDens);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 1700);

    this.hemiLight = new THREE.HemisphereLight(0xffe9c4, 0x344a28, WEATHERS[0].ambInt);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(WEATHERS[0].sunColor, WEATHERS[0].sunInt);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 260;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Translucent 3D Golden Sky Beacon Pillar marking active quest target across distant hills
    const beaconGeo = new THREE.CylinderGeometry(0.45, 1.35, 95, 14, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf9d566,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.skyBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.skyBeacon.visible = false;
    this.scene.add(this.skyBeacon);

    // Glowing Mantra Aura Ring around Hero
    this.mantraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 28),
      new THREE.MeshBasicMaterial({ color: 0xffc845, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    this.mantraRing.rotation.x = -Math.PI / 2;
    this.mantraRing.visible = false;
    this.scene.add(this.mantraRing);

    // Monsoon Rain Particle Field
    const rainCount = 1800;
    const rainGeo = new THREE.BufferGeometry();
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 90;
      rPos[i * 3 + 1] = Math.random() * 35;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.16, transparent: true, opacity: 0.65 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  private spawnHero() {
    this.hero = this.assets.spawnCharacter('Male_Nephew', 'male', {
      equip: 'kastane',
      tint: 0xf4c542,
      scale: 1.03,
    });
    this.heroPos.set(0, getWalkableHeight(0, 36), 36);
    this.hero.root.position.copy(this.heroPos);
    this.scene.add(this.hero.root);
  }

  private initQuestDefaults() {
    this.quests.clear();
    for (const q of QUESTS) {
      this.quests.set(q.id, {
        started: q.id === 'M1' || !q.isMain,
        completed: false,
        stageIdx: 0,
        count: 0,
      });
    }
    this.trackedQuestId = 'M1';
  }

  private saveProgress() {
    const questsObj: Record<string, QuestProgress> = {};
    for (const [k, v] of this.quests) questsObj[k] = v;
    const data: SaveData = {
      x: this.heroPos.x,
      z: this.heroPos.z,
      gold: this.gold,
      sp: this.skillPoints,
      karma: this.karma,
      potions: this.potions,
      herbs: this.herbs,
      arrows: this.arrows,
      bullets: this.bullets,
      unlockedWeapons: [...this.unlockedWeapons],
      skills: this.skills,
      trackedQuestId: this.trackedQuestId,
      quests: questsObj,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {}
  }

  private loadProgress(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw) as SaveData;
      this.heroPos.set(d.x, getWalkableHeight(d.x, d.z), d.z);
      this.gold = d.gold ?? 50;
      this.skillPoints = d.sp ?? 1;
      this.karma = d.karma ?? 18;
      this.potions = d.potions ?? 3;
      this.herbs = d.herbs ?? 2;
      this.arrows = d.arrows ?? 20;
      this.bullets = d.bullets ?? 10;
      this.unlockedWeapons = new Set(d.unlockedWeapons || [0, 3]);
      this.skills = { ...this.skills, ...(d.skills || {}) };
      this.trackedQuestId = d.trackedQuestId || 'M1';
      for (const [k, v] of Object.entries(d.quests || {})) {
        this.quests.set(k, v);
      }
      this.recalcStats();
      return true;
    } catch {
      return false;
    }
  }

  private recalcStats() {
    this.maxHp = 120 + (this.skills.vital || 0) * 30;
    this.maxStamina = 100 + (this.skills.stamina || 0) * 25;
    this.hp = Math.min(this.maxHp, this.hp);
    this.stamina = Math.min(this.maxStamina, this.stamina);
  }

  private startGame(loadExisting: boolean) {
    this.sound.ensureContext();
    this.sound.startTheme();
    if (loadExisting) {
      this.loadProgress();
    } else {
      this.initQuestDefaults();
      this.firedSituations.clear();
      this.heroPos.set(0, getWalkableHeight(0, 36), 36);
      this.recalcStats();
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
    }

    document.getElementById('title-screen')!.classList.remove('active');
    document.getElementById('hud')!.classList.remove('hidden');
    this.playing = true;
    this.updateHUD();
    this.announceRegion('රන්ගම සහ මහවැව් තැන්න');

    if (!loadExisting) {
      // 4-part Real Human Studio Storyteller Prologue with natural breath pauses!
      this.sound.speakSequence(['intro_1', 'intro_2', 'intro_3', 'intro_4'], 'story');
    }
  }

  private bindUIAndInput() {
    document.getElementById('btn-new')!.onclick = () => this.startGame(false);
    document.getElementById('btn-continue')!.onclick = () => this.startGame(true);
    document.getElementById('btn-controls')!.onclick = () => {
      document.getElementById('controls-card')!.classList.toggle('hidden');
    };
    document.getElementById('btn-close-controls')!.onclick = () => {
      document.getElementById('controls-card')!.classList.add('hidden');
    };
    document.getElementById('btn-mute-title')!.onclick = (ev) => {
      const m = this.sound.toggleMute();
      (ev.currentTarget as HTMLButtonElement).textContent = m ? '🔇 නිහඬ කර ඇත' : '🔊 සංගීතය සක්‍රීයයි';
    };

    // Audio Volume Sliders in [P] Settings Modal
    const syncSliders = () => {
      const v = Number((document.getElementById('vol-voice') as HTMLInputElement).value) / 100;
      const m = Number((document.getElementById('vol-music') as HTMLInputElement).value) / 100;
      const s = Number((document.getElementById('vol-sfx') as HTMLInputElement).value) / 100;
      this.sound.setVolumes(v, m, s);
    };
    ['vol-voice', 'vol-music', 'vol-sfx'].forEach((id) => {
      document.getElementById(id)!.addEventListener('input', syncSliders);
    });
    document.getElementById('btn-test-voice')!.onclick = () => {
      this.sound.speak('amb_monk_bless', undefined, 'dialogue');
    };

    document.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = (btn as HTMLElement).dataset.open!;
        this.openModal(target);
      });
    });
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeModals());
    });
    document.getElementById('minimap')!.onclick = () => this.openModal('map');

    document.querySelectorAll('.w-slot').forEach((el) => {
      el.addEventListener('click', () => this.selectWeapon(Number((el as HTMLElement).dataset.w)));
    });
    document.getElementById('btn-potion')!.onclick = () => this.drinkPotion();
    document.getElementById('btn-mount')!.onclick = () => this.summonMount();
    document.getElementById('btn-mantra')!.onclick = () => this.castOrCycleMantra();

    document.getElementById('world-map-canvas')!.addEventListener('click', (ev) => {
      this.customPin = this.mapRenderer.canvasClickToWorld(ev as MouseEvent);
      this.showToast('📍 සිතියමේ මං සලකුණක් තැබුවා!');
      this.renderWorldMapModal();
    });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('click', () => {
      if (this.playing && !this.modalOpen && !this.pointerLocked) {
        canvas.requestPointerLock?.();
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.playing || this.modalOpen) return;
      if (this.pointerLocked || this.draggingLook) {
        this.camYaw -= e.movementX * 0.0026;
        this.camPitch = Math.max(-0.25, Math.min(1.05, this.camPitch + e.movementY * 0.0022));
      }
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.playing || this.modalOpen) return;
      if (e.button === 0) {
        this.performPrimaryAttack();
      } else if (e.button === 2) {
        if (this.currentWeapon === 1 || this.currentWeapon === 2) {
          this.aimActive = true;
          document.getElementById('ret-ring')!.classList.add('aim');
        } else {
          this.guardActive = true;
          this.guardStartAt = performance.now();
          document.getElementById('ret-ring')!.classList.add('guard');
          if (!this.mountedOn) this.hero.play('guard', 0.08);
        }
      } else if (e.button === 1) {
        this.draggingLook = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        this.guardActive = false;
        this.aimActive = false;
        const ring = document.getElementById('ret-ring')!;
        ring.classList.remove('aim', 'guard');
      }
      if (e.button === 1) this.draggingLook = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (!this.playing || this.modalOpen) return;
      this.camDist = Math.max(3.4, Math.min(12.5, this.camDist + e.deltaY * 0.004));
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (!this.playing) return;

      if (code === 'Escape') {
        if (this.modalOpen) this.closeModals();
        else this.openModal('settings');
        return;
      }
      if (code === 'KeyP') { this.toggleModal('settings'); return; }
      if (code === 'KeyM') { this.toggleModal('map'); return; }
      if (code === 'KeyJ') { this.toggleModal('quests'); return; }
      if (code === 'KeyB') { this.toggleModal('bag'); return; }
      if (code === 'KeyU') { this.toggleModal('skills'); return; }
      if (this.modalOpen) return;

      if (code === 'Digit1') this.selectWeapon(0);
      else if (code === 'Digit2') this.selectWeapon(1);
      else if (code === 'Digit3') this.selectWeapon(2);
      else if (code === 'Digit4') this.selectWeapon(3);
      else if (code === 'KeyC') this.crouching = !this.crouching;
      else if (code === 'KeyQ') this.performDodgeRoll();
      else if (code === 'KeyF') this.performHeavyAttack();
      else if (code === 'KeyV') this.performAngamKick();
      else if (code === 'KeyE') this.handleInteract();
      else if (code === 'KeyG') this.handleGreet();
      else if (code === 'KeyH') this.drinkPotion();
      else if (code === 'KeyK') this.summonMount();
      else if (code === 'KeyZ') this.castOrCycleMantra();
      else if (code === 'KeyT') this.cycleWeather();
      else if (code === 'Space' && this.grounded && !this.mountedOn && !this.swimming) {
        this.heroVelY = 7.5;
        this.grounded = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private castOrCycleMantra() {
    if (this.mantraCooldown > 0) {
      // Cycle active mantra while cooling down
      this.mantraIdx = (this.mantraIdx + 1) % MANTRAS.length;
      document.getElementById('txt-mantra')!.textContent = MANTRAS[this.mantraIdx].name;
      this.showToast(`🔮 මීළඟ මන්ත්‍රය: ${MANTRAS[this.mantraIdx].name} (${Math.ceil(this.mantraCooldown)}s)`);
      return;
    }

    const m = MANTRAS[this.mantraIdx];
    this.mantraCooldown = 18;
    this.sound.speak(m.voice, undefined, 'combat');
    this.entities.spawnSparkBurst(this.heroPos.x, this.heroPos.y + 1.0, this.heroPos.z, 0xffd24c, 22);

    if (m.id === 'power') {
      this.powerBuffTimer = 15;
      this.showToast('🔥 ඇතාගේ බලේ! තත්පර 15කට ප්‍රහාරක ශක්තිය +60%!');
    } else if (m.id === 'heal') {
      this.hp = Math.min(this.maxHp, this.hp + 55);
      this.stamina = this.maxStamina;
      this.showToast('🌿 කොළේ පණ! ප්‍රාණ ශක්තිය සහ ජවය ප්‍රකෘතිමත් වුණා!');
    } else if (m.id === 'stealth') {
      this.stealthVeilTimer = 15;
      this.showToast('🌑 අඳුරේ සෙවණ! තත්පර 15කට සතුරන්ට ඔබව නොපෙනේ!');
    } else if (m.id === 'rain') {
      this.weatherIdx = 3; // cycleWeather increments to 4 = මෝසම් වැස්ස
      this.cycleWeather();
    }

    // Advance selector to next mantra for variety
    this.mantraIdx = (this.mantraIdx + 1) % MANTRAS.length;
    document.getElementById('txt-mantra')!.textContent = MANTRAS[this.mantraIdx].name;
    this.updateHUD();
  }

  private spawnCombatPopup(worldPos: THREE.Vector3, text: string, kind: 'normal' | 'crit' | 'parry' = 'normal') {
    const proj = worldPos.clone().project(this.camera);
    if (proj.z >= 1) return;
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = `dmg-pop ${kind === 'normal' ? '' : kind}`;
    el.style.left = `${sx + (Math.random() - 0.5) * 26}px`;
    el.style.top = `${sy}px`;
    el.textContent = text;
    document.getElementById('combat-popups')!.appendChild(el);
    setTimeout(() => el.remove(), 920);
  }

  private selectWeapon(idx: number) {
    if (!this.unlockedWeapons.has(idx)) {
      this.showToast('🔒 මෙම ආයුධය ප්‍රධාන කතා මෙහෙයුම් තුළින් හිමි කරගන්න!');
      return;
    }
    this.currentWeapon = idx;
    const kinds: Array<'kastane' | 'bow' | 'musket' | 'none'> = ['kastane', 'bow', 'musket', 'none'];
    this.assets.attachWeaponMesh(this.hero.weaponGroup, this.hero.shieldGroup, kinds[idx]);
    document.querySelectorAll('.w-slot').forEach((el) => {
      el.classList.toggle('active', Number((el as HTMLElement).dataset.w) === idx);
    });
  }

  private performDodgeRoll() {
    if (this.mountedOn || this.swimming || this.rollTimer > 0 || this.stamina < 18) return;
    this.stamina -= 18;
    this.rollTimer = 0.52;
    this.crouching = false;
    this.hero.play('roll', 0.06, true, 1.25);
    this.sound.playSprite('fx', 'grass', 0.5);
  }

  private performPrimaryAttack() {
    if (this.attackCooldown > 0 || this.rollTimer > 0 || this.swimming) return;

    const mantraMult = this.powerBuffTimer > 0 ? 1.6 : 1.0;

    if (this.mountedOn && this.mountedOn.kind === 'elephant') {
      this.attackCooldown = 0.7;
      this.camShake = 0.25;
      this.sound.playSprite('bera', 'tom', 0.85);
      this.hitEnemiesInArc(5.4, Math.round(70 * mantraMult), true);
      return;
    }

    if (this.currentWeapon === 0) {
      if (this.stamina < 10) return;
      this.stamina -= 10;
      const clips = ['cut1', 'cut2', 'cut3'];
      const clip = clips[this.comboStep % 3];
      this.comboStep++;
      this.attackCooldown = 0.42;
      this.hero.play(clip, 0.07, true, 1.25);
      this.entities.spawnSlashArc(this.heroPos.x, this.heroPos.y, this.heroPos.z, this.heroYaw, false);
      this.sound.playSprite('whip', 'whip', 0.45, 1.15);
      const bonus = (1 + (this.skills.sword || 0) * 0.25) * mantraMult;
      setTimeout(() => this.hitEnemiesInArc(3.2, Math.round(28 * bonus), false), 120);
    } else if (this.currentWeapon === 1) {
      if (this.arrows <= 0) {
        this.showToast('ඊතල අවසන්! [B] ඔසු මල්ලෙන් ඊතල තනාගන්න.');
        return;
      }
      this.arrows--;
      this.attackCooldown = 0.55;
      this.hero.play('throw', 0.08, true, 1.3);
      this.sound.playSprite('whip', 'whip', 0.6, 1.4);
      this.fireProjectile(true, Math.round(48 * (1 + (this.skills.ranged || 0) * 0.3) * mantraMult), 46);
      this.updateHUD();
    } else if (this.currentWeapon === 2) {
      if (this.bullets <= 0) {
        this.showToast('වෙඩි උණ්ඩ අවසන්! [B] ඔසු මල්ලෙන් උණ්ඩ ලබාගන්න.');
        return;
      }
      this.bullets--;
      this.attackCooldown = 1.05;
      this.camShake = 0.18;
      this.hero.play('bash', 0.08, true, 1.1);
      this.sound.playSprite('bera', 'tat', 0.95, 0.7);
      this.entities.spawnSparkBurst(
        this.heroPos.x + Math.sin(this.heroYaw) * 1.1,
        this.heroPos.y + 1.45,
        this.heroPos.z + Math.cos(this.heroYaw) * 1.1,
        0xffdd88,
        14
      );
      this.fireProjectile(false, Math.round(85 * (1 + (this.skills.ranged || 0) * 0.3) * mantraMult), 88);
      this.updateHUD();
    } else {
      const clips = ['jab', 'cross', 'hook'];
      this.hero.play(clips[this.comboStep++ % 3], 0.06, true, 1.32);
      this.attackCooldown = 0.34;
      this.sound.playSprite('whip', 'whip', 0.4, 1.3);
      const bonus = (1 + (this.skills.sword || 0) * 0.25) * mantraMult;
      setTimeout(() => this.hitEnemiesInArc(2.55, Math.round(21 * bonus), false), 95);
    }
  }

  private performHeavyAttack() {
    if (this.mountedOn || this.swimming || this.attackCooldown > 0 || this.stamina < 24) return;
    this.stamina -= 24;
    this.attackCooldown = 0.78;
    this.hero.play('heavy', 0.08, true, 1.12);
    this.entities.spawnSlashArc(this.heroPos.x, this.heroPos.y, this.heroPos.z, this.heroYaw, true);
    this.sound.playSprite('bera', 'tom', 0.7);
    if (Math.random() < 0.35) this.sound.speak('amb_hero_battle1', undefined, 'combat');
    const bonus = (1 + (this.skills.sword || 0) * 0.25) * (this.powerBuffTimer > 0 ? 1.6 : 1.0);
    setTimeout(() => this.hitEnemiesInArc(3.65, Math.round(54 * bonus), true), 210);
  }

  private performAngamKick() {
    if (this.mountedOn || this.swimming || this.attackCooldown > 0 || this.stamina < 14) return;
    this.stamina -= 14;
    this.attackCooldown = 0.5;
    this.hero.play('hook', 0.07, true, 1.25);
    this.sound.playSprite('whip', 'whip', 0.55);
    setTimeout(() => this.hitEnemiesInArc(2.85, 34, true), 135);
  }

  private fireProjectile(isFire: boolean, damage: number, speed: number) {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y += isFire ? 0.035 : 0.005;
    dir.normalize();

    const start = this.heroPos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(dir, 1.1);
    let mesh: THREE.Object3D;
    if (isFire) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.85, 5),
        new THREE.MeshBasicMaterial({ color: 0xd9a760 })
      );
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xff6600 })
      );
      tip.position.z = 0.42;
      g.add(shaft, tip);
      mesh = g;
    } else {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff0aa })
      );
    }
    mesh.position.copy(start);
    this.entities.group.add(mesh);
    this.entities.projectiles.push({
      mesh,
      pos: start,
      vel: dir.multiplyScalar(speed),
      damage,
      life: 2.6,
      isFire,
    });
  }

  private hitEnemiesInArc(range: number, dmg: number, heavyKnockback = false) {
    const fx = Math.sin(this.heroYaw);
    const fz = Math.cos(this.heroYaw);
    let hitAny = false;

    for (const e of this.entities.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - this.heroPos.x;
      const dz = e.z - this.heroPos.z;
      const d = Math.hypot(dx, dz);
      if (d > range) continue;
      const dot = (dx / (d || 1)) * fx + (dz / (d || 1)) * fz;
      if (dot > -0.25 || d < 1.55) {
        hitAny = true;
        if (heavyKnockback && d > 0.05) {
          e.x += (dx / d) * 1.15;
          e.z += (dz / d) * 1.15;
          e.y = getWalkableHeight(e.x, e.z);
          e.char.root.position.set(e.x, e.y, e.z);
        }
        this.spawnCombatPopup(
          new THREE.Vector3(e.x, e.y + 1.85, e.z),
          heavyKnockback ? `🔥 -${dmg}` : `-${dmg}`,
          heavyKnockback ? 'crit' : 'normal'
        );
        this.entities.damageEnemy(e, dmg, this.sound, (killed) => this.onEnemyDefeated(killed));
        this.entities.spawnSparkBurst(e.x, e.y + 1.2, e.z, heavyKnockback ? 0xff7722 : 0xffcc44, 12);
      }
    }
    if (hitAny) {
      this.camShake = heavyKnockback ? 0.2 : 0.09;
    }
  }

  private onHeroDamaged(dmg: number, attacker: EnemyEntity) {
    if (this.rollTimer > 0) return;

    if (this.guardActive) {
      const parryWindow = 300 + (this.skills.parry || 0) * 90;
      const elapsedGuard = performance.now() - this.guardStartAt;
      if (elapsedGuard <= parryWindow) {
        attacker.state = 'stagger';
        attacker.timer = 2.0 + (this.skills.parry || 0) * 0.45;
        attacker.char.play('guard_break', 0.06, true);
        this.entities.spawnSparkBurst(attacker.x, attacker.y + 1.3, attacker.z, 0x5ecad1, 18);
        this.sound.playSprite('bell', 'bell', 0.48, 2.2);
        this.stamina = Math.min(this.maxStamina, this.stamina + 28);
        this.spawnCombatPopup(new THREE.Vector3(attacker.x, attacker.y + 2.0, attacker.z), '🛡 පලිහෙන් වැළැක්වූවා!', 'parry');
        return;
      }
      dmg = Math.max(2, Math.round(dmg * 0.25));
      this.stamina = Math.max(0, this.stamina - 10);
      this.entities.spawnSparkBurst(this.heroPos.x, this.heroPos.y + 1.2, this.heroPos.z, 0xffcc55, 8);
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.camShake = 0.16;
    const vig = document.getElementById('damage-vignette')!;
    vig.classList.add('hit');
    setTimeout(() => vig.classList.remove('hit'), 260);

    if (this.hp > 0 && this.hp < 35 && Math.random() < 0.4) {
      this.sound.speak('amb_hero_battle2', undefined, 'combat');
    }

    if (this.hp <= 0) {
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      this.heroPos.set(0, getWalkableHeight(0, 34), 34);
      this.showToast('වෙද ගෙදර ඔසු බලයෙන් ඔබ නැවත සුවය ලැබුවා!');
    }
    this.updateHUD();
  }

  private onEnemyDefeated(enemy: EnemyEntity) {
    this.gold += enemy.isBoss ? 140 : 14;

    if (enemy.group === 'm7_stockade') {
      const remaining = this.entities.enemies.filter((e) => e.group === 'm7_stockade' && e.state !== 'dead').length;
      if (remaining === 0) {
        const k = this.entities.mounts.find((m) => m.id === 'kandula');
        if (k) k.locked = false;
      }
    }

    if (enemy.group === 'm5_bridge_guards') {
      const rem = this.entities.enemies.filter((e) => e.group === 'm5_bridge_guards' && e.state !== 'dead').length;
      if (rem === 0) this.sound.speak('m5_barrels', undefined, 'story');
    }

    if (enemy.group === 'm8_final_boss' && !enemy.isBoss) {
      const rem = this.entities.enemies.filter((e) => e.group === 'm8_final_boss' && !e.isBoss && e.state !== 'dead').length;
      if (rem === 1) this.sound.speak('m8_yard', undefined, 'combat');
    }

    for (const q of QUESTS) {
      const prog = this.quests.get(q.id)!;
      if (!prog.started || prog.completed) continue;
      const st = q.stages[prog.stageIdx];
      if (st && st.kind === 'kill' && st.enemyGroup === enemy.group) {
        prog.count++;
        if (prog.count >= (st.needed || 1)) {
          this.advanceQuestStage(q);
        }
      }
    }
    this.updateHUD();
    this.saveProgress();
  }

  private drinkPotion() {
    if (this.potions <= 0) {
      this.showToast('ප්‍රාණ ඔසු අවසන්! [B] ඔසු මල්ලෙන් හෝ වෙද ගෙදරින් ලබාගන්න.');
      return;
    }
    if (this.hp >= this.maxHp && this.stamina >= this.maxStamina) {
      this.showToast('ඔබේ ප්‍රාණ ශක්තිය සම්පූර්ණයි!');
      return;
    }
    this.potions--;
    this.hp = Math.min(this.maxHp, this.hp + 70);
    this.stamina = Math.min(this.maxStamina, this.stamina + 60);
    if (!this.mountedOn) this.hero.play('drink', 0.08, true);
    this.showToast('🏺 ආයුර්වේද ප්‍රාණ ඔසුව පානය කළා! (+70 ප්‍රාණය)');
    this.updateHUD();
  }

  private summonMount() {
    if (this.mountedOn) {
      this.mountedOn = null;
      this.showToast('ඔබ බිමට බැස්සා.');
      return;
    }
    const horse = this.entities.mounts.find((m) => m.id === 'hero_horse');
    if (!horse) return;
    horse.x = this.heroPos.x + Math.sin(this.heroYaw + 1.2) * 3.2;
    horse.z = this.heroPos.z + Math.cos(this.heroYaw + 1.2) * 3.2;
    horse.y = getWalkableHeight(horse.x, horse.z);
    horse.beast.root.position.set(horse.x, horse.y, horse.z);
    this.sound.speak('amb_hero_mount', undefined, 'combat');
    this.sound.playSprite('hoof', 'trot', 0.7);
    this.showToast('🐚 ඔබේ ජව අශ්වයා පැමිණියා! [E] ඔබා නගින්න.');
  }

  private cycleWeather() {
    this.weatherIdx = (this.weatherIdx + 1) % WEATHERS.length;
    const w = WEATHERS[this.weatherIdx];
    this.scene.background = new THREE.Color(w.sky);
    (this.scene.fog as THREE.FogExp2).color.setHex(w.fog);
    (this.scene.fog as THREE.FogExp2).density = w.fogDens;
    this.sunLight.color.setHex(w.sunColor);
    this.sunLight.intensity = w.sunInt;
    this.hemiLight.intensity = w.ambInt;
    this.rainPoints.visible = w.rain;
    document.getElementById('hud-time')!.textContent = w.name;
    this.showToast(`☀ කාලගුණය: ${w.name}`);
  }

  private handleGreet() {
    // Context-aware real studio Kandyan Sinhala greetings!
    let bestNpc: NamedNPCEntity | null = null;
    let bestD = 14;
    for (const n of this.entities.namedNPCs.values()) {
      const d = Math.hypot(n.x - this.heroPos.x, n.z - this.heroPos.z);
      if (d < bestD) { bestD = d; bestNpc = n; }
    }
    if (bestNpc) {
      if (bestNpc.def.id === 'crier') this.sound.playSprite('bera', 'tom', 0.75);
      this.sound.speak(bestNpc.def.greetVoice, undefined, 'dialogue');
      return;
    }

    // Check if an active enemy patrol is within 85m -> villagers whisper urgent redcoat warning!
    const enemyNear = this.entities.enemies.some(
      (e) => e.state !== 'dead' && !e.nonLethal && Math.hypot(e.x - this.heroPos.x, e.z - this.heroPos.z) < 85
    );

    for (const v of this.entities.villagers) {
      if (Math.hypot(v.x - this.heroPos.x, v.z - this.heroPos.z) < 15) {
        v.char.root.rotation.y = Math.atan2(this.heroPos.x - v.x, this.heroPos.z - v.z);
        v.char.play('talk');

        if (enemyNear) {
          this.sound.speak(v.gender === 'female' ? 'amb_warn_f' : 'amb_warn_m', undefined, 'dialogue');
          return;
        }
        if (this.karma <= -15) {
          this.sound.speak('amb_pav_m', undefined, 'dialogue');
          return;
        }
        if (this.karma >= 28 && Math.random() < 0.35) {
          // Grateful villagers gift food/healing or hidden musket bullets!
          if (v.gender === 'female') {
            this.hp = Math.min(this.maxHp, this.hp + 30);
            this.sound.speak('amb_gift_food', undefined, 'dialogue');
            this.showToast('🍚 ගැමි මවක් ඔබට ආහාර පිරිනැමුවා! (+30 ප්‍රාණය)');
          } else {
            this.bullets += 4;
            this.sound.speak('amb_gift_ammo', undefined, 'dialogue');
            this.showToast('🔫 ගැමියෙකු සඟවා තැබූ උණ්ඩ +4ක් ඔබට ලබා දුන්නා!');
          }
          this.updateHUD();
          return;
        }

        const pool =
          v.gender === 'female'
            ? ['amb_greet_f1', 'amb_greet_f2', 'amb_pin_f']
            : ['amb_greet_m1', 'amb_greet_m2', 'amb_greet_m3', 'amb_pin_m'];
        this.sound.speak(pool[Math.floor(Math.random() * pool.length)], undefined, 'dialogue');
        this.addKarma(1);
        return;
      }
    }

    this.sound.speak('amb_hero_greet', undefined, 'ambient');
  }

  private findNearestInteraction():
    | { type: 'dismount' }
    | { type: 'mount'; mount: MountEntity }
    | { type: 'npc'; npc: NamedNPCEntity }
    | { type: 'prop'; prop: WorldProp; quest: QuestDef }
    | null {
    for (const q of QUESTS) {
      const prog = this.quests.get(q.id)!;
      if (!prog.started || prog.completed) continue;
      const st = q.stages[prog.stageIdx];
      if (st && (st.kind === 'collect' || st.kind === 'interact') && st.collectGroup) {
        for (const p of this.world.props) {
          if (!p.collected && p.group === st.collectGroup) {
            if (Math.hypot(p.x - this.heroPos.x, p.z - this.heroPos.z) < 5.5) {
              return { type: 'prop', prop: p, quest: q };
            }
          }
        }
      }
    }

    for (const npc of this.entities.namedNPCs.values()) {
      if (Math.hypot(npc.x - this.heroPos.x, npc.z - this.heroPos.z) < 5.2) {
        return { type: 'npc', npc };
      }
    }

    if (!this.mountedOn) {
      for (const m of this.entities.mounts) {
        const d = Math.hypot(m.x - this.heroPos.x, m.z - this.heroPos.z);
        const reach = m.kind === 'elephant' ? 6.8 : m.kind === 'cart' ? 5.6 : 4.8;
        if (d < reach) {
          return { type: 'mount', mount: m };
        }
      }
    } else {
      return { type: 'dismount' };
    }

    return null;
  }

  private handleInteract() {
    const hit = this.findNearestInteraction();
    if (!hit) return;

    if (hit.type === 'dismount') {
      this.mountedOn = null;
      this.showToast('ඔබ බිමට බැස්සා.');
      return;
    }

    if (hit.type === 'mount') {
      const m = hit.mount;
      if (m.locked) {
        this.showToast('🔒 පළමුව ඇත් ගාලේ සතුරු මුර සෙබළුන් පරාජය කර කණ්ඩුල නිදහස් කරගන්න!');
        return;
      }
      this.mountedOn = m;
      this.crouching = false;

      if (m.id === 'kandula') {
        const m7 = QUESTS.find((q) => q.id === 'M7')!;
        const p7 = this.quests.get('M7')!;
        if (p7.started && !p7.completed && m7.stages[p7.stageIdx]?.kind === 'mount_tusker') {
          this.sound.speak('m7_gentle', () => this.advanceQuestStage(m7), 'story');
          return;
        }
      }

      if (m.kind === 'elephant') {
        this.sound.speak('amb_hero_elephant', undefined, 'dialogue');
      } else if (m.kind === 'cart') {
        this.sound.speak('amb_hero_cart', undefined, 'dialogue');
      } else {
        this.sound.speak('amb_hero_mount', undefined, 'combat');
      }
      this.showToast(`🐾 ${m.name} පදවමින් සිටී! ([E] බිමට බැසීමට)`);
      return;
    }

    if (hit.type === 'prop') {
      const { prop, quest } = hit;
      prop.collected = true;
      prop.mesh.visible = false;
      if (!this.mountedOn) this.hero.play('pickup', 0.08, true);
      this.entities.spawnSparkBurst(prop.x, prop.y + 0.4, prop.z, 0xf4c542, 14);

      if (prop.group === 's1_herbs') this.herbs++;
      if (prop.group === 's2_torches' || prop.group === 's8_lamps') {
        this.sound.playSprite('bera', 'tom', 0.8);
      }
      if (prop.group === 'm8_flagpole' && this.world.flagBannerMesh) {
        (this.world.flagBannerMesh.material as THREE.MeshStandardMaterial).color.setHex(0xf4c542);
        (this.world.flagBannerMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x8c5b08);
        this.world.flagBannerMesh.position.y += 8.2;
      }

      const prog = this.quests.get(quest.id)!;
      const st = quest.stages[prog.stageIdx];
      prog.count++;

      // Rich intermediate studio voice reactions during multi-item quests!
      if (prop.group === 's2_torches' && prog.count === 1) {
        this.sound.speak('s2_torch', undefined, 'dialogue');
      } else if (prop.group === 's2_torches' && prog.count === 3) {
        this.sound.speak('s2_yaka', undefined, 'story');
      } else if (prop.group === 'm2_grain_cart') {
        this.sound.speak('m2_done_1', undefined, 'story');
      }

      this.showToast(`✨ ${prop.label} (${prog.count}/${st.needed || 1})`);
      if (prog.count >= (st.needed || 1)) {
        this.advanceQuestStage(quest);
      }
      this.updateHUD();
      this.saveProgress();
      return;
    }

    if (hit.type === 'npc') {
      this.openNPCDialogue(hit.npc);
    }
  }

  private openNPCDialogue(npc: NamedNPCEntity) {
    document.exitPointerLock?.();
    this.modalOpen = 'dialogue';
    const modal = document.getElementById('dialogue-modal')!;
    document.getElementById('dlg-role')!.textContent = npc.def.role;
    document.getElementById('dlg-name')!.textContent = npc.def.name;

    let matchingQuest: QuestDef | null = null;
    for (const q of QUESTS) {
      const prog = this.quests.get(q.id)!;
      if (prog.started && !prog.completed) {
        const st = q.stages[prog.stageIdx];
        if (st && st.kind === 'talk' && st.npcId === npc.def.id) {
          matchingQuest = q;
          break;
        }
      }
    }

    const choicesEl = document.getElementById('dlg-choices')!;
    choicesEl.innerHTML = '';

    if (matchingQuest) {
      const prog = this.quests.get(matchingQuest.id)!;
      const st = matchingQuest.stages[prog.stageIdx];

      // Play authentic multi-line studio dialogue sequences per character!
      if (matchingQuest.id === 'M1' && npc.def.id === 'guru') {
        this.sound.speakSequence(['m1_start_1', 'm1_guard_tip', 'm1_roll_tip'], 'dialogue');
      } else if (matchingQuest.id === 'M2' && npc.def.id === 'smith') {
        this.sound.speakSequence(['m2_smith_greet', 'm2_start_1'], 'dialogue');
      } else if (matchingQuest.id === 'M3' && npc.def.id === 'bora') {
        this.sound.speakSequence(['m3_bora_greet', 'm3_start_1'], 'dialogue');
      } else if (matchingQuest.id === 'M6' && npc.def.id === 'monk') {
        this.sound.speakSequence(['m6_monk_intro', 'm6_start_1'], 'dialogue');
      } else if (st.voiceOnStart) {
        this.sound.speak(st.voiceOnStart, undefined, 'dialogue');
      } else {
        this.sound.speak(npc.def.greetVoice, undefined, 'dialogue');
      }

      document.getElementById('dlg-body')!.textContent = `${matchingQuest.summary}`;
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = `⚔ "${matchingQuest.title}" — ඉදිරියට ගෙනයන්න`;
      btn.onclick = () => {
        this.closeModals();
        this.advanceQuestStage(matchingQuest!);
      };
      choicesEl.appendChild(btn);
    } else {
      if (npc.def.id === 'crier') this.sound.playSprite('bera', 'tom', 0.8);
      this.sound.speak(npc.def.greetVoice, undefined, 'dialogue');
      document.getElementById('dlg-body')!.textContent =
        `ආයුබෝවන් නිලමේ! සිංහගිරි රාජධානියේ ජනතාවගේ ආශිර්වාදය නුඹට නිරතුරුවම හිමි වෙනවා.`;
    }

    if (npc.def.id === 'veda') {
      const healBtn = document.createElement('button');
      healBtn.className = 'choice-btn';
      healBtn.textContent = '🌿 සම්පූර්ණ ප්‍රාණ ශක්තිය සුවපත් කරගන්න (නොමිලේ ආශිර්වාදය)';
      healBtn.onclick = () => {
        this.hp = this.maxHp;
        this.stamina = this.maxStamina;
        this.potions = Math.max(this.potions, 3);
        this.sound.speak('s1_done', undefined, 'dialogue');
        this.showToast('❤ වෙද මහත්තයා ඔබේ තුවාල සුවපත් කර ප්‍රාණ ඔසු ලබා දුන්නා!');
        this.updateHUD();
        this.closeModals();
      };
      choicesEl.appendChild(healBtn);
    } else if (npc.def.id === 'smith') {
      const upBtn = document.createElement('button');
      upBtn.className = 'choice-btn';
      upBtn.textContent = '⚒ රන් කාසි 40කට ගිනි ඊතල 15ක් සහ උණ්ඩ 10ක් ලබාගන්න';
      upBtn.onclick = () => {
        if (this.gold < 40) {
          this.showToast('රන් කාසි ප්‍රමාණවත් නැහැ!');
          return;
        }
        this.gold -= 40;
        this.arrows += 15;
        this.bullets += 10;
        this.showToast('🏹 ගිනි ඊතල +15 සහ වෙඩි උණ්ඩ +10 ලැබුණා!');
        this.updateHUD();
        this.closeModals();
      };
      choicesEl.appendChild(upBtn);
    } else if (npc.def.id === 'monk') {
      const blessBtn = document.createElement('button');
      blessBtn.className = 'choice-btn';
      blessBtn.textContent = '☸ පිරිත් නූල් ආශිර්වාදය ලබාගන්න (+10 පින් සහ පූර්ණ ප්‍රාණය)';
      blessBtn.onclick = () => {
        this.hp = this.maxHp;
        this.addKarma(10);
        this.sound.playSprite('bell', 'bell', 0.7);
        this.sound.speak('amb_monk_bless', undefined, 'dialogue');
        this.showToast('☸ තෙරුවන් ආශිර්වාදයෙන් පින් සහ ප්‍රාණ ශක්තිය වැඩි වුණා!');
        this.closeModals();
      };
      choicesEl.appendChild(blessBtn);
    }

    const leaveBtn = document.createElement('button');
    leaveBtn.className = 'choice-btn';
    leaveBtn.textContent = 'ආයුබෝවන්! මම පසුව එන්නම්.';
    leaveBtn.onclick = () => this.closeModals();
    choicesEl.appendChild(leaveBtn);

    modal.classList.remove('hidden');
  }

  private advanceQuestStage(q: QuestDef) {
    const prog = this.quests.get(q.id)!;
    const finishedStage = q.stages[prog.stageIdx];

    prog.stageIdx++;
    prog.count = 0;

    if (prog.stageIdx >= q.stages.length) {
      prog.completed = true;
      this.gold += q.rewardGold;
      this.skillPoints += q.rewardSp;
      this.addKarma(q.rewardKarma);
      if (q.unlockWeapon !== undefined) {
        this.unlockedWeapons.add(q.unlockWeapon);
        this.selectWeapon(q.unlockWeapon);
      }

      const doneVoices: string[] = [];
      if (q.id === 'M8') {
        doneVoices.push(this.karma >= 0 ? 'm8_win_pin' : 'm8_win_pav', 'm8_celebrate');
      } else if (q.id === 'M3') {
        doneVoices.push('m3_done_1', 'm3_done');
      } else if (finishedStage?.voiceOnDone) {
        doneVoices.push(finishedStage.voiceOnDone);
      }

      this.sound.playSprite('bera', 'tom', 0.85);
      this.showToast(`🏆 මෙහෙයුම සාර්ථකයි: ${q.title} (+${q.rewardGold} රන්, +${q.rewardSp} ශිල්ප)`);

      if (q.isMain) {
        const nextIdx = QUESTS.findIndex((x) => x.id === q.id) + 1;
        const nextQ = QUESTS[nextIdx];
        if (nextQ && nextQ.isMain) {
          const np = this.quests.get(nextQ.id)!;
          np.started = true;
          this.trackedQuestId = nextQ.id;
          const firstVoice = nextQ.stages[0]?.voiceOnStart;
          if (firstVoice) doneVoices.push(firstVoice);
        }
      }

      if (doneVoices.length > 0) {
        this.sound.speakSequence(doneVoices, 'story');
      }
    } else {
      const nextStage = q.stages[prog.stageIdx];
      if (nextStage?.voiceOnStart) {
        this.sound.speak(nextStage.voiceOnStart, undefined, 'story');
      }
      this.showToast(`📜 නව අදියර: ${nextStage.desc}`);
    }

    this.updateHUD();
    this.saveProgress();
  }

  private checkContextualWorldSituations(dt: number) {
    const px = this.heroPos.x;
    const pz = this.heroPos.z;
    const py = this.heroPos.y;

    // 1. M2: Approaching the hijacked grain cart -> old farmer pleads!
    if (!this.firedSituations.has('m2_plea') && Math.hypot(px - 210, pz - 175) < 34) {
      this.firedSituations.add('m2_plea');
      this.sound.speak('m2_plea', undefined, 'story');
    }

    // 2. M3: Approaching forest mercenary camp -> Bora whispers to crouch!
    if (!this.firedSituations.has('m3_stealth') && Math.hypot(px + 650, pz + 110) < 48) {
      this.firedSituations.add('m3_stealth');
      this.sound.speak('m3_stealth', undefined, 'story');
    }

    // 3. M6: Ascending Sinhagiri Lion-Rock stairway in high wind!
    if (Math.hypot(px - 0, pz + 860) < 150) {
      if (!this.firedSituations.has('rock_wind_1') && py > 22) {
        this.firedSituations.add('rock_wind_1');
        this.sound.speak('m6_climb_wind', undefined, 'combat');
      }
      if (!this.firedSituations.has('rock_wind_2') && py > 43) {
        this.firedSituations.add('rock_wind_2');
        this.sound.speak('m6_climb_more', undefined, 'combat');
      }
    }

    // 4. Town Crier drum announcement when strolling through Rangama Village
    if (!this.firedSituations.has('town_crier') && Math.hypot(px - 6, pz - 27) < 18 && !this.sound.isBusy()) {
      this.firedSituations.add('town_crier');
      this.sound.playSprite('bera', 'tom', 0.75);
      this.sound.speak('amb_crier_2', undefined, 'ambient');
    }

    // 5. Spatial Environmental Soundscape (Temple Bell at Vihara, Peafowl/Monkeys in Forest, Bera at Thovil)
    this.ambientSfxTimer -= dt;
    if (this.ambientSfxTimer <= 0) {
      this.ambientSfxTimer = 9 + Math.random() * 7;
      if (Math.hypot(px + 760, pz + 520) < 180) {
        this.sound.playSprite('bell', 'bell', 0.35);
      } else if (Math.hypot(px + 520, pz - 820) < 150) {
        this.sound.playSprite('bera', 'tat', 0.4);
      } else if (Math.hypot(px, pz - 30) > 140) {
        const wildKeys = ['peafowl', 'monkey', 'deer'];
        this.sound.playSprite('wild', wildKeys[Math.floor(Math.random() * wildKeys.length)], 0.32);
      }
    }
  }

  private addKarma(delta: number) {
    this.karma = Math.max(-100, Math.min(100, this.karma + delta));
    this.updateHUD();
  }

  private showToast(msg: string) {
    const el = document.getElementById('toast-banner')!;
    el.textContent = msg;
    el.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 3800);
  }

  private announceRegion(name: string) {
    const el = document.getElementById('region-banner')!;
    el.textContent = name;
    el.classList.add('show');
    if (this.regionTimer) clearTimeout(this.regionTimer);
    this.regionTimer = window.setTimeout(() => el.classList.remove('show'), 3600);
  }

  private toggleModal(name: string) {
    if (this.modalOpen === name) this.closeModals();
    else this.openModal(name);
  }

  private openModal(name: string) {
    this.closeModals();
    document.exitPointerLock?.();
    this.modalOpen = name;

    if (name === 'map') {
      this.renderWorldMapModal();
      document.getElementById('map-modal')!.classList.remove('hidden');
    } else if (name === 'quests') {
      this.renderQuestsModal();
      document.getElementById('quests-modal')!.classList.remove('hidden');
    } else if (name === 'bag') {
      this.renderBagModal();
      document.getElementById('bag-modal')!.classList.remove('hidden');
    } else if (name === 'skills') {
      this.renderSkillsModal();
      document.getElementById('skills-modal')!.classList.remove('hidden');
    } else if (name === 'settings') {
      document.getElementById('settings-modal')!.classList.remove('hidden');
    }
  }

  private closeModals() {
    this.modalOpen = null;
    document.querySelectorAll('.overlay-modal').forEach((m) => m.classList.add('hidden'));
  }

  private renderWorldMapModal() {
    const target = this.getTrackedTarget();
    this.mapRenderer.drawWorldMap(this.heroPos.x, this.heroPos.z, target, this.customPin);

    const list = document.getElementById('fast-travel-list')!;
    list.innerHTML = '';
    for (const r of REGIONS) {
      const btn = document.createElement('button');
      btn.className = 'ft-btn';
      btn.innerHTML = `⚡ <b>${r.name}</b><br><small style="color:#cbb596">${r.sub}</small>`;
      btn.onclick = () => {
        this.mountedOn = null;
        this.heroPos.set(r.x + 8, getWalkableHeight(r.x + 8, r.z + 8), r.z + 8);
        this.closeModals();
        this.announceRegion(r.name);
        this.showToast(`⚡ ${r.name} වෙත ක්ෂණිකව පැමිණියා!`);
      };
      list.appendChild(btn);
    }
  }

  private renderQuestsModal() {
    const mainEl = document.getElementById('main-quest-list')!;
    const sideEl = document.getElementById('side-quest-list')!;
    mainEl.innerHTML = '';
    sideEl.innerHTML = '';

    for (const q of QUESTS) {
      const prog = this.quests.get(q.id)!;
      const div = document.createElement('div');
      div.className = `q-item ${prog.completed ? 'done' : ''} ${this.trackedQuestId === q.id ? 'tracked' : ''}`;
      const st = q.stages[Math.min(prog.stageIdx, q.stages.length - 1)];
      const statusTxt = prog.completed
        ? '✅ සම්පූර්ණ කර ඇත'
        : prog.started
        ? `අදියර: ${st.desc}`
        : '🔒 පෙර ප්‍රධාන මෙහෙයුම අවසන් කළ පසු විවෘත වේ';
      div.innerHTML = `<h4>${q.title}</h4><p>${q.summary}</p><p style="color:#ffe07d">${statusTxt}</p>`;

      if (prog.started && !prog.completed && this.trackedQuestId !== q.id) {
        const btn = document.createElement('button');
        btn.className = 'small-action';
        btn.textContent = 'මඟ පෙන්වීම සක්‍රීය කරන්න (Track)';
        btn.onclick = () => {
          this.trackedQuestId = q.id;
          this.updateHUD();
          this.renderQuestsModal();
        };
        div.appendChild(btn);
      }
      (q.isMain ? mainEl : sideEl).appendChild(div);
    }
  }

  private renderBagModal() {
    const itemsEl = document.getElementById('bag-items')!;
    const craftEl = document.getElementById('craft-list')!;
    itemsEl.innerHTML = `
      <div class="q-item"><h4>🪙 රන් කාසි: ${this.gold}</h4><p>කම්මල් සහ වෙළඳ ගනුදෙනු සඳහා භාවිත වේ.</p></div>
      <div class="q-item"><h4>🏺 ආයුර්වේද ප්‍රාණ ඔසු: ${this.potions}</h4><p>[H] එබීමෙන් ප්‍රාණ ශක්තිය +70 ක් වහාම ලබාදෙයි.</p></div>
      <div class="q-item"><h4>🌿 රන් ගොටුකොළ පැළ: ${this.herbs}</h4><p>ප්‍රාණ ඔසු සෑදීමට ගන්නා දුර්ලභ වන ඔසුවකි.</p></div>
      <div class="q-item"><h4>🏹 ගිනි ඊතල: ${this.arrows} | 🔫 වෙඩි උණ්ඩ: ${this.bullets}</h4><p>දුර සිට සතුරන් මර්දනය කිරීමට.</p></div>
    `;

    craftEl.innerHTML = '';
    const recipes = [
      {
        title: '🏺 ප්‍රාණ ඔසුවක් සාදන්න (ගොටුකොළ 1 හෝ රන් 15)',
        desc: 'තුවාල සුවපත් කරන ප්‍රබල ආයුර්වේද පානයකි.',
        run: () => {
          if (this.herbs >= 1) { this.herbs--; this.potions++; }
          else if (this.gold >= 15) { this.gold -= 15; this.potions++; }
          else { this.showToast('ගොටුකොළ හෝ රන් කාසි ප්‍රමාණවත් නැත!'); return; }
          this.showToast('🏺 ප්‍රාණ ඔසුවක් සාදාගත්තා!');
          this.updateHUD();
          this.renderBagModal();
        },
      },
      {
        title: '🏹 ගිනි ඊතල 12ක් සාදන්න (රන් කාසි 20)',
        desc: 'වන්නි දුන්න සඳහා දැල්වෙන ගිනි ඊතල මිටියක්.',
        run: () => {
          if (this.gold < 20) { this.showToast('රන් කාසි 20ක් අවශ්‍යයි!'); return; }
          this.gold -= 20; this.arrows += 12;
          this.showToast('🏹 ගිනි ඊතල +12ක් එක් වුණා!');
          this.updateHUD();
          this.renderBagModal();
        },
      },
      {
        title: '🔫 වෙඩි බෙහෙත් සහ උණ්ඩ 8ක් (රන් කාසි 25)',
        desc: 'කොටා තුවක්කුව සඳහා ඊයම් උණ්ඩ.',
        run: () => {
          if (this.gold < 25) { this.showToast('රන් කාසි 25ක් අවශ්‍යයි!'); return; }
          this.gold -= 25; this.bullets += 8;
          this.showToast('🔫 වෙඩි උණ්ඩ +8ක් එක් වුණා!');
          this.updateHUD();
          this.renderBagModal();
        },
      },
    ];

    for (const r of recipes) {
      const div = document.createElement('div');
      div.className = 'q-item';
      div.innerHTML = `<h4>${r.title}</h4><p>${r.desc}</p>`;
      const btn = document.createElement('button');
      btn.className = 'small-action';
      btn.textContent = 'නිර්මාණය කරන්න';
      btn.onclick = r.run;
      div.appendChild(btn);
      craftEl.appendChild(div);
    }
  }

  private renderSkillsModal() {
    document.getElementById('modal-sp')!.textContent = String(this.skillPoints);
    const grid = document.getElementById('skills-grid')!;
    grid.innerHTML = '';

    for (const sk of SKILLS) {
      const lvl = this.skills[sk.id] || 0;
      const div = document.createElement('div');
      div.className = 'q-item';
      div.innerHTML = `<h4>${sk.name} (මට්ටම ${lvl}/${sk.maxLevel})</h4><p>${sk.desc}</p>`;
      if (lvl < sk.maxLevel) {
        const btn = document.createElement('button');
        btn.className = 'small-action';
        btn.textContent = `වැඩිදියුණු කරන්න (ශිල්ප ලකුණු 1)`;
        btn.onclick = () => {
          if (this.skillPoints <= 0) {
            this.showToast('ශිල්ප ලකුණු අවසන්! මෙහෙයුම් ජයගෙන ලකුණු ලබාගන්න.');
            return;
          }
          this.skillPoints--;
          this.skills[sk.id] = lvl + 1;
          this.recalcStats();
          this.hp = this.maxHp;
          this.showToast(`✨ ${sk.name} වැඩිදියුණු වුණා!`);
          this.updateHUD();
          this.renderSkillsModal();
          this.saveProgress();
        };
        div.appendChild(btn);
      }
      grid.appendChild(div);
    }
  }

  private getTrackedTarget(): { x: number; z: number; desc: string; title: string; isMain: boolean } | null {
    let q = QUESTS.find((x) => x.id === this.trackedQuestId);
    let prog = q ? this.quests.get(q.id) : undefined;
    if (!q || !prog || !prog.started || prog.completed) {
      q = QUESTS.find((x) => {
        const p = this.quests.get(x.id)!;
        return p.started && !p.completed;
      });
      if (!q) return null;
      this.trackedQuestId = q.id;
      prog = this.quests.get(q.id)!;
    }
    const st = q.stages[Math.min(prog.stageIdx, q.stages.length - 1)];
    return { x: st.targetX, z: st.targetZ, desc: st.desc, title: q.title, isMain: q.isMain };
  }

  private updateHUD() {
    document.getElementById('hp-fill')!.style.width = `${(this.hp / this.maxHp) * 100}%`;
    document.getElementById('hp-txt')!.textContent = String(Math.ceil(this.hp));
    document.getElementById('st-fill')!.style.width = `${(this.stamina / this.maxStamina) * 100}%`;
    document.getElementById('st-txt')!.textContent = String(Math.floor(this.stamina));

    document.getElementById('hud-gold')!.textContent = String(this.gold);
    document.getElementById('hud-sp')!.textContent = String(this.skillPoints);
    document.getElementById('cnt-potion')!.textContent = String(this.potions);
    document.getElementById('ammo-arrows')!.textContent = String(this.arrows);
    document.getElementById('ammo-bullets')!.textContent = String(this.bullets);

    const kPct = 50 + (this.karma / 100) * 45;
    document.getElementById('karma-dot')!.style.left = `${kPct}%`;

    const t = this.getTrackedTarget();
    if (t) {
      document.getElementById('q-type')!.textContent = t.isMain ? '⚔ ප්‍රධාන කතා මෙහෙයුම' : '🏮 අතුරු මෙහෙයුම';
      document.getElementById('q-title')!.textContent = t.title;
      document.getElementById('q-step')!.textContent = t.desc;
      const dist = Math.round(Math.hypot(t.x - this.heroPos.x, t.z - this.heroPos.z));
      document.getElementById('q-dist')!.textContent = `ඉලක්කයට දුර: ${dist}m`;
    } else {
      document.getElementById('q-type')!.textContent = '🏆 නිදහස් සිංහගිරි දේශය';
      document.getElementById('q-title')!.textContent = 'සියලු මෙහෙයුම් ජයග්‍රහණය කර ඇත!';
      document.getElementById('q-step')!.textContent = 'නිදහසේ රාජධානිය පුරා සැරිසරන්න';
      document.getElementById('q-dist')!.textContent = '';
    }
  }

  private tick(dt: number, elapsed: number) {
    this.world.update(dt, elapsed);

    if (!this.playing) {
      const a = elapsed * 0.12;
      this.camera.position.set(Math.cos(a) * 28, 18, 30 + Math.sin(a) * 28);
      this.camera.lookAt(0, 8, 30);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.rollTimer > 0) this.rollTimer -= dt;
    if (this.mantraCooldown > 0) this.mantraCooldown = Math.max(0, this.mantraCooldown - dt);
    if (this.powerBuffTimer > 0) this.powerBuffTimer = Math.max(0, this.powerBuffTimer - dt);
    if (this.stealthVeilTimer > 0) this.stealthVeilTimer = Math.max(0, this.stealthVeilTimer - dt);
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 1.4);

    // Mantra Aura Visual Ring
    if (this.powerBuffTimer > 0 || this.stealthVeilTimer > 0) {
      this.mantraRing.visible = true;
      this.mantraRing.position.set(this.heroPos.x, this.heroPos.y + 0.08, this.heroPos.z);
      this.mantraRing.rotation.z = elapsed * 2.5;
      (this.mantraRing.material as THREE.MeshBasicMaterial).color.setHex(
        this.powerBuffTimer > 0 ? 0xffb32b : 0x5ecad1
      );
    } else {
      this.mantraRing.visible = false;
    }

    let ix = 0, iz = 0;
    if (!this.modalOpen) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    }
    const moving = ix !== 0 || iz !== 0;
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.stamina > 5 && !this.crouching;

    if (sprinting && !this.mountedOn) {
      this.stamina = Math.max(0, this.stamina - 15 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);
    }

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const wx = ix * cosY + iz * sinY;
    const wz = -ix * sinY + iz * cosY;

    if (this.mountedOn) {
      this.swimming = false;
      const m = this.mountedOn;
      if (moving) {
        const len = Math.hypot(wx, wz) || 1;
        const spd = m.speed * (sprinting ? 1.25 : 1.0);
        m.x += (wx / len) * spd * dt;
        m.z += (wz / len) * spd * dt;
        m.yaw = Math.atan2(wx, wz);
        m.beast.play('walk');

        if (m.wheels) {
          for (const w of m.wheels) w.rotation.x += spd * dt * 1.4;
        }

        this.stepSfxTimer -= dt;
        if (this.stepSfxTimer <= 0) {
          this.stepSfxTimer = m.kind === 'elephant' ? 0.55 : 0.3;
          this.sound.playSprite(m.kind === 'elephant' ? 'bera' : 'hoof', undefined, 0.32);
        }

        if (m.kind === 'elephant') {
          for (const e of this.entities.enemies) {
            if (e.state !== 'dead' && Math.hypot(e.x - m.x, e.z - m.z) < 3.9) {
              this.entities.damageEnemy(e, 48 * dt * 8, this.sound, (k) => this.onEnemyDefeated(k));
            }
          }
        }
      }
      m.x = Math.max(-HALF_WORLD + 60, Math.min(HALF_WORLD - 60, m.x));
      m.z = Math.max(-HALF_WORLD + 60, Math.min(HALF_WORLD - 60, m.z));
      m.y = Math.max(WATER_LEVEL - 0.3, getWalkableHeight(m.x, m.z));
      m.beast.root.position.set(m.x, m.y, m.z);
      m.beast.root.rotation.y = m.yaw;

      const backOff = m.riderOffsetZ || 0;
      this.heroPos.set(
        m.x + Math.sin(m.yaw) * backOff,
        m.y + m.riderOffsetY,
        m.z + Math.cos(m.yaw) * backOff
      );
      this.heroYaw = m.yaw;
      this.hero.root.position.copy(this.heroPos);
      this.hero.root.rotation.y = this.heroYaw;
      this.hero.play('sit');
    } else {
      const terrainY = getWalkableHeight(this.heroPos.x, this.heroPos.z);
      this.swimming = terrainY < WATER_LEVEL - 1.15;

      let speed = this.swimming
        ? 3.8
        : this.crouching
        ? 2.8
        : sprinting
        ? 7.8 + (this.skills.stamina || 0) * 0.5
        : 4.8;
      if (this.rollTimer > 0) speed = 10.5;

      if (moving || this.rollTimer > 0) {
        const dirX = moving ? wx / (Math.hypot(wx, wz) || 1) : Math.sin(this.heroYaw);
        const dirZ = moving ? wz / (Math.hypot(wx, wz) || 1) : Math.cos(this.heroYaw);
        let nx = this.heroPos.x + dirX * speed * dt;
        let nz = this.heroPos.z + dirZ * speed * dt;

        for (const c of this.world.colliders) {
          const dx = nx - c.x, dz = nz - c.z;
          const d = Math.hypot(dx, dz);
          if (d < c.r + 0.55 && d > 0.001) {
            nx = c.x + (dx / d) * (c.r + 0.55);
            nz = c.z + (dz / d) * (c.r + 0.55);
          }
        }
        this.heroPos.x = Math.max(-HALF_WORLD + 60, Math.min(HALF_WORLD - 60, nx));
        this.heroPos.z = Math.max(-HALF_WORLD + 60, Math.min(HALF_WORLD - 60, nz));
        if (moving) this.heroYaw = Math.atan2(dirX, dirZ);

        this.stepSfxTimer -= dt;
        if (this.grounded && this.stepSfxTimer <= 0) {
          this.stepSfxTimer = sprinting ? 0.27 : 0.42;
          this.sound.playSprite('fx', this.swimming ? 'sand' : 'grass', this.crouching ? 0.12 : 0.28);
        }
      }

      if (this.aimActive) {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.heroYaw = Math.atan2(dir.x, dir.z);
      }

      if (this.swimming) {
        // Smooth buoyancy float in Mahawewa reservoir!
        this.heroPos.y = WATER_LEVEL - 1.05 + Math.sin(elapsed * 3.2) * 0.06;
        this.heroVelY = 0;
        this.grounded = true;
      } else {
        const groundY = getWalkableHeight(this.heroPos.x, this.heroPos.z);
        this.heroVelY -= 21 * dt;
        this.heroPos.y += this.heroVelY * dt;
        if (this.heroPos.y <= groundY) {
          this.heroPos.y = groundY;
          this.heroVelY = 0;
          this.grounded = true;
        }
      }

      this.hero.root.position.copy(this.heroPos);
      this.hero.root.rotation.y = this.heroYaw;

      if (this.rollTimer <= 0 && this.attackCooldown <= 0 && !this.guardActive) {
        if (this.swimming) {
          this.hero.play(moving ? 'walk' : 'idle');
        } else if (this.crouching) {
          this.hero.play(moving ? 'crouch_walk' : 'crouch');
        } else if (moving) {
          this.hero.play(sprinting ? 'sprint' : 'run');
        } else if (this.sound.activeWho === 'HERO') {
          this.hero.play('talk');
        } else {
          this.hero.play(this.currentWeapon === 0 ? 'sword_idle' : 'idle');
        }
      }
    }

    this.hero.mixer.update(dt);

    // Check Mana-Grass Bush Stealth OR Shadow Mantra Veil
    this.stealthed = this.stealthVeilTimer > 0;
    if (!this.stealthed && this.crouching && !this.mountedOn) {
      for (const b of this.world.bushes) {
        if (Math.hypot(this.heroPos.x - b.x, this.heroPos.z - b.z) < b.r) {
          this.stealthed = true;
          break;
        }
      }
    }
    document.getElementById('hud-stealth')!.classList.toggle('hidden', !this.stealthed);

    // Contextual Open-World Voices & Environmental Audio
    this.checkContextualWorldSituations(dt);

    const boss = this.entities.update(
      dt,
      elapsed,
      this.heroPos,
      this.stealthed,
      this.camera,
      this.sound,
      (dmg, att) => this.onHeroDamaged(dmg, att),
      (killed) => this.onEnemyDefeated(killed)
    );

    const bossHud = document.getElementById('boss-hud')!;
    if (boss && boss.state !== 'dead') {
      bossHud.classList.remove('hidden');
      document.getElementById('boss-name')!.textContent = boss.name;
      document.getElementById('boss-fill')!.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
      this.sound.setCombatMusicIntensity(true);
    } else {
      bossHud.classList.add('hidden');
      this.sound.setCombatMusicIntensity(false);
    }

    // Spring-Arm Third-Person Camera + Combat Hit Shake
    const dist = this.aimActive ? 3.1 : this.mountedOn?.kind === 'elephant' ? this.camDist + 3.4 : this.camDist;
    const lookY = this.heroPos.y + (this.crouching ? 1.15 : 1.65);
    const shakeX = this.camShake > 0 ? (Math.random() - 0.5) * this.camShake : 0;
    const shakeY = this.camShake > 0 ? (Math.random() - 0.5) * this.camShake : 0;
    const cx = this.heroPos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist + shakeX;
    const cz = this.heroPos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;
    let cy = lookY + Math.sin(this.camPitch) * dist + shakeY;
    const camFloor = getWalkableHeight(cx, cz) + 0.75;
    if (cy < camFloor) cy = camFloor;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.heroPos.x, lookY, this.heroPos.z);

    this.sunLight.position.set(this.heroPos.x + 55, this.heroPos.y + 85, this.heroPos.z + 42);
    this.sunLight.target.position.copy(this.heroPos);
    this.sunLight.target.updateMatrixWorld();

    if (this.rainPoints.visible) {
      this.rainPoints.position.set(this.heroPos.x, this.heroPos.y, this.heroPos.z);
      const rp = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rp.count; i++) {
        let ry = rp.getY(i) - 28 * dt;
        if (ry < 0) ry = 34;
        rp.setY(i, ry);
      }
      rp.needsUpdate = true;
    }

    for (const r of REGIONS) {
      if (Math.hypot(this.heroPos.x - r.x, this.heroPos.z - r.z) < r.radius * 0.72) {
        if (this.currentRegionId !== r.id) {
          this.currentRegionId = r.id;
          this.announceRegion(r.name);
        }
        break;
      }
    }

    // Overhead Projected Sinhala Nameplate for Nearest Named NPC (<18m)
    const npcTag = document.getElementById('npc-tag')!;
    let nearestNpc: NamedNPCEntity | null = null;
    let nearestNpcD = 18;
    for (const n of this.entities.namedNPCs.values()) {
      const d = Math.hypot(n.x - this.heroPos.x, n.z - this.heroPos.z);
      if (d < nearestNpcD) {
        nearestNpcD = d;
        nearestNpc = n;
      }
    }
    if (nearestNpc && !this.modalOpen) {
      const tagPt = new THREE.Vector3(nearestNpc.x, nearestNpc.y + 2.45, nearestNpc.z).project(this.camera);
      if (tagPt.z < 1) {
        npcTag.style.left = `${(tagPt.x * 0.5 + 0.5) * window.innerWidth}px`;
        npcTag.style.top = `${(-tagPt.y * 0.5 + 0.5) * window.innerHeight}px`;
        document.getElementById('npc-tag-name')!.textContent = nearestNpc.def.name;
        document.getElementById('npc-tag-role')!.textContent = nearestNpc.def.role;
        npcTag.classList.remove('hidden');
      } else {
        npcTag.classList.add('hidden');
      }
    } else {
      npcTag.classList.add('hidden');
    }

    // Context Interaction Prompt
    const near = this.findNearestInteraction();
    const promptEl = document.getElementById('interact-prompt')!;
    if (near && !this.modalOpen) {
      promptEl.classList.remove('hidden');
      const txt =
        near.type === 'npc'
          ? `${near.npc.def.name} සමඟ කතා කරන්න`
          : near.type === 'prop'
          ? near.prop.label
          : near.type === 'mount'
          ? `${near.mount.name} ${near.mount.kind === 'cart' ? 'පදවන්න' : 'පිට නගින්න'}`
          : 'බිමට බසින්න';
      document.getElementById('prompt-text')!.textContent = txt;
    } else {
      promptEl.classList.add('hidden');
    }

    // 3D Sky Beacon & HUD Diamond Projection
    const target = this.getTrackedTarget();
    const markerEl = document.getElementById('world-marker')!;
    if (target) {
      const ty = getWalkableHeight(target.x, target.z);
      this.skyBeacon.visible = true;
      this.skyBeacon.position.set(target.x, ty + 46, target.z);
      (this.skyBeacon.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(elapsed * 2.6) * 0.06;

      const worldPt = new THREE.Vector3(target.x, ty + 2.6, target.z);
      const d = Math.round(Math.hypot(target.x - this.heroPos.x, target.z - this.heroPos.z));
      const proj = worldPt.clone().project(this.camera);
      if (proj.z < 1) {
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        markerEl.style.left = `${Math.max(36, Math.min(window.innerWidth - 36, sx))}px`;
        markerEl.style.top = `${Math.max(36, Math.min(window.innerHeight - 36, sy))}px`;
        markerEl.classList.remove('hidden');
        document.getElementById('marker-dist')!.textContent = `${d}m`;
      } else {
        markerEl.classList.add('hidden');
      }
      document.getElementById('q-dist')!.textContent = `ඉලක්කයට දුර: ${d}m`;
    } else {
      this.skyBeacon.visible = false;
      markerEl.classList.add('hidden');
    }

    document.getElementById('st-fill')!.style.width = `${(this.stamina / this.maxStamina) * 100}%`;
    document.getElementById('st-txt')!.textContent = String(Math.floor(this.stamina));

    this.mapRenderer.drawMinimap(
      this.heroPos.x,
      this.heroPos.z,
      this.camYaw,
      target,
      this.customPin,
      this.entities
    );

    this.renderer.render(this.scene, this.camera);
  }
}

new SinhagiriGame().boot();
