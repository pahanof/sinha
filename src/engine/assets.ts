import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface CharacterInstance {
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  currentAnim: string;
  rightHand: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  weaponGroup: THREE.Group;
  shieldGroup: THREE.Group;
  sheathHiltGroup: THREE.Group;
  backGearGroup: THREE.Group;
  sheathed: boolean;
  setSheathed: (s: boolean) => void;
  play: (name: string, fade?: number, once?: boolean, speed?: number) => void;
}

export interface BeastInstance {
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  play: (name: string) => void;
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

export class AssetManager {
  gltfLoader: GLTFLoader;
  ktx2Loader: KTX2Loader;
  texLoader = new THREE.TextureLoader();

  charTemplates = new Map<string, GLTF>();
  beastTemplates = new Map<string, { gltf: GLTF; normScale: number; yOffset: number }>();
  clips = {
    male: new Map<string, THREE.AnimationClip>(),
    female: new Map<string, THREE.AnimationClip>(),
  };
  textures = new Map<string, THREE.Texture>();
  plantGeos = new Map<string, { bark?: THREE.BufferGeometry; leaf?: THREE.BufferGeometry }>();

  constructor(renderer: THREE.WebGLRenderer) {
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/basis/');
    this.ktx2Loader.detectSupport(renderer);
  }

  async loadAll(onProgress?: (pct: number, msg: string) => void) {
    await MeshoptDecoder.ready;
    onProgress?.(8, 'පුද්ගල හා සටන් චලන දත්ත පූරණය වෙමින් පවතී...');
    await this.loadAnimations();

    onProgress?.(25, 'භූමි සහ වනාන්තර වයනයන් (PBR Textures) සූදානම් වෙමින් පවතී...');
    const coreTex = [
      'grass_d', 'grass_n', 'mud_d', 'mud_n', 'rock_d', 'rock_n',
      'rockA_d', 'rockA_n', 'rockB_d', 'rockB_n', 'sand_d', 'soil_d',
      'wall_d', 'wall_n', 'bark_d', 'bark_n', 'palm_d', 'palm_n',
      'leaf_ash', 'leaf_oak', 'leaf_aspen', 'fern_d', 'broadleaf_d', 'flower_d',
    ];
    await Promise.all(coreTex.map((t) => this.loadTerrainTex(t)));
    await Promise.all([
      this.loadImageTex('frescoes', '/tex/frescoes.avif'),
      this.loadImageTex('lionrock', '/tex/lionrock.avif'),
      this.loadHeroSkinTex(),
    ]);

    onProgress?.(48, 'හෙළ රණශූරයින් සහ ගැමි චරිත ත්‍රිමාණ ආකෘති පූරණය වෙමින් පවතී...');
    const corePeople = [
      'Male_Nephew.near', 'Male_Chief.far', 'Male_Elder.far', 'Male_Monk.far',
      'Male_Hunter.far', 'Male_Farmer.far', 'Male_Potter.far', 'Male_Weaver.far',
      'Male_Officer.far', 'Male_Redcoat.far', 'Male_Redcoat2.far',
      'Female_Weaver.far', 'Female_Potter.far', 'Female_Farmer.far',
    ];
    let done = 0;
    await Promise.all(
      corePeople.map(async (m) => {
        try {
          const gltf = await withTimeout(this.gltfLoader.loadAsync(`/models/people/${m}.glb`), 12000, m);
          this.prepareSceneMaterials(gltf.scene);
          const shortName = m.split('.')[0];
          this.charTemplates.set(shortName, gltf);
        } catch (err) {
          console.warn('Model fallback for', m, err);
        }
        done++;
        onProgress?.(48 + Math.floor((done / corePeople.length) * 26), `චරිත ආකෘති පූරණය (${done}/${corePeople.length})...`);
      })
    );

    onProgress?.(78, 'රාජකීය කණ්ඩුල ඇතා, අශ්වයින් සහ වන සතුන් පූරණය වෙමින් පවතී...');
    const beastHeights: Array<[string, number]> = [
      ['elephant', 3.35],
      ['horse', 2.05],
      ['bull', 1.55],
      ['buffalo', 1.62],
      ['leopard', 0.96],
      ['dog', 0.62],
    ];
    await Promise.all(
      beastHeights.map(async ([b, targetH]) => {
        try {
          const gltf = await withTimeout(this.gltfLoader.loadAsync(`/models/beasts/${b}.glb`), 12000, b);
          this.prepareSceneMaterials(gltf.scene);
          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          box.getSize(size);
          const rawH = Math.max(0.001, size.y);
          const normScale = targetH / rawH;
          const yOffset = -box.min.y * normScale;
          this.beastTemplates.set(b, { gltf, normScale, yOffset });
        } catch (err) {
          console.warn('Beast load error', b, err);
        }
      })
    );

    onProgress?.(92, 'නිවර්තන ගස්වැල් සහ ගල් පර්වත සූදානම් වෙමින් පවතී...');
    await this.loadPlants();

    // Stream high-detail .near character upgrades in background after instant world boot
    this.streamHighDetailCharacters();

    onProgress?.(100, 'සිංහගිරි රාජධානිය සූදානම්!');
  }

  private streamHighDetailCharacters() {
    const hiModels = ['Male_Chief.near', 'Male_Elder.near', 'Male_Monk.near', 'Male_Hunter.near', 'Female_Weaver.near'];
    setTimeout(async () => {
      for (const m of hiModels) {
        try {
          const gltf = await this.gltfLoader.loadAsync(`/models/people/${m}.glb`);
          this.prepareSceneMaterials(gltf.scene);
          this.charTemplates.set(m.split('.')[0], gltf);
        } catch {}
      }
    }, 1500);
  }

  private prepareSceneMaterials(root: THREE.Object3D) {
    root.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        if (obj.material) {
          obj.material.roughness = Math.min(0.92, Math.max(0.45, obj.material.roughness ?? 0.75));
        }
      }
    });
  }

  private async loadTerrainTex(name: string) {
    const isNormal = name.endsWith('_n');
    const applySettings = (tex: THREE.Texture) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = isNormal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.textures.set(name, tex);
    };
    try {
      const ext = /^(leaf|fern|broadleaf|flower)/.test(name) ? 'webp' : 'avif';
      const tex = await withTimeout(this.texLoader.loadAsync(`/tex/${name}.${ext}`), 5000, name);
      applySettings(tex);
      return;
    } catch {}
  }

  private async loadHeroSkinTex() {
    try {
      const tex = await withTimeout(this.texLoader.loadAsync('/tex/hero_warrior_skin.webp'), 6000, 'hero_skin');
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.textures.set('hero_warrior_skin', tex);
    } catch {}
  }

  private async loadImageTex(key: string, url: string) {
    try {
      const tex = await withTimeout(this.texLoader.loadAsync(url), 5000, key);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      this.textures.set(key, tex);
    } catch {}
  }

  private async loadAnimations() {
    const [maleGltf, femaleGltf, runData] = await Promise.all([
      this.gltfLoader.loadAsync('/models/people/anims-male.glb'),
      this.gltfLoader.loadAsync('/models/people/anims-female.glb'),
      fetch('/models/people/run.json').then((r) => r.json()),
    ]);

    for (const [gender, gltf] of [['male', maleGltf], ['female', femaleGltf]] as const) {
      const store = this.clips[gender];
      for (const clip of gltf.animations) {
        clip.tracks = clip.tracks.filter((t) => !/morphTarget/.test(t.name));
        // Strip root forward drift on walk clip so controller moves character cleanly
        if (clip.name === 'walk') {
          const pelvisPos = clip.tracks.find((t) => /Pelvis\.position/.test(t.name));
          if (pelvisPos) {
            const vals = pelvisPos.values;
            const n = pelvisPos.times.length;
            const x0 = vals[0], z0 = vals[2];
            for (let i = 0; i < n; i++) {
              vals[i * 3] = x0;
              vals[i * 3 + 2] = z0;
            }
          }
        }
        store.set(clip.name, clip);
      }

      // Decode run & sprint from run.json
      for (const mode of ['run', 'sprint'] as const) {
        const entry = runData[`${gender}_${mode}`];
        if (!entry) continue;
        const frames = entry.root.length / 3;
        const times = Float32Array.from({ length: frames }, (_, i) => i / entry.fps);
        const tracks: THREE.KeyframeTrack[] = [];
        for (const [boneName, qVals] of Object.entries(entry.tracks)) {
          tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times as any, qVals as any));
        }
        store.set(mode, new THREE.AnimationClip(mode, entry.duration, tracks));
      }
    }

    // Decode acts-fight & acts-life Int16 quaternion banks into THREE.AnimationClip!
    for (const gender of ['male', 'female'] as const) {
      for (const pack of ['fight', 'life'] as const) {
        try {
          const buf = await fetch(`/models/people/acts-${pack}-${gender}.bin`).then((r) => r.arrayBuffer());
          const jlen = new DataView(buf).getUint32(0, true);
          const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jlen)));
          const data = new Int16Array(buf, 4 + jlen);
          const q = new THREE.Quaternion();

          for (const c of header.clips) {
            const frames: number = c.n;
            const fps: number = header.fps || 30;
            const dur = Math.max(0.033, (frames - 1) / fps);
            const times = Float32Array.from({ length: frames }, (_, i) => i / fps);
            const staticTimes = new Float32Array([0, dur]);
            const tracks: THREE.KeyframeTrack[] = [];

            let offset = c.at + frames * 3;
            for (const [boneName, animated] of c.bones as Array<[string, number]>) {
              if (animated) {
                const vals = new Float32Array(frames * 4);
                for (let f = 0; f < frames; f++) {
                  const idx = offset + f * 4;
                  q.set(data[idx], data[idx + 1], data[idx + 2], data[idx + 3]).normalize();
                  vals[f * 4] = q.x;
                  vals[f * 4 + 1] = q.y;
                  vals[f * 4 + 2] = q.z;
                  vals[f * 4 + 3] = q.w;
                }
                tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times as any, vals as any));
                offset += frames * 4;
              } else {
                q.set(data[offset], data[offset + 1], data[offset + 2], data[offset + 3]).normalize();
                const vals = new Float32Array([q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]);
                tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, staticTimes as any, vals as any));
                offset += 4;
              }
            }
            this.clips[gender].set(c.name, new THREE.AnimationClip(c.name, dur, tracks));
          }
        } catch (err) {
          console.warn('Act decode err', pack, gender, err);
        }
      }
    }
  }

  private async loadPlants() {
    try {
      const buf = await fetch('/models/plants.bin').then((r) => r.arrayBuffer());
      const jlen = new DataView(buf).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jlen)));
      const bodyStart = 4 + jlen;

      const decodeView = (Ctor: any, spec: [number, number, number]) => {
        const [off, len, stride] = spec;
        if (!stride) return new Ctor(buf.slice(bodyStart + off, bodyStart + off + len * Ctor.BYTES_PER_ELEMENT));
        const out = new Ctor(len);
        const bps = Ctor.BYTES_PER_ELEMENT;
        const raw = new Uint8Array(buf, bodyStart + off, len * bps);
        let l = 0;
        for (let col = 0; col < stride; col++) {
          let acc = 0;
          for (let idx = col; idx < len; idx += stride, l++) {
            const delta = bps === 2 ? (raw[l] | (raw[l + len] << 8)) : raw[l];
            acc += delta;
            out[idx] = acc;
          }
        }
        return out;
      };

      const buildGeo = (part: any, scale = 1): THREE.BufferGeometry => {
        const geo = new THREE.BufferGeometry();
        const ptsInt = decodeView(Int16Array, [part.p[0], part.p[1], part.p[2]]);
        const pos = Float32Array.from(ptsInt, (v: number) => v * part.p[3] * scale);
        const nrmInt = decodeView(Int8Array, part.n);
        const nrm = Float32Array.from(nrmInt, (v: number) => v / 127);
        const uvs = Float32Array.from(decodeView(Float32Array, part.u));
        const idx = decodeView(Uint16Array, part.i2 || part.i);
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.computeBoundingSphere();
        return geo;
      };

      for (const key of Object.keys(head)) {
        const item = head[key];
        const res: { bark?: THREE.BufferGeometry; leaf?: THREE.BufferGeometry } = {};
        if (item.b && item.b.p) res.bark = buildGeo(item.b);
        if (item.l && item.l.p) res.leaf = buildGeo(item.l);
        else if (item.p) res.bark = buildGeo(item);
        // rockA and rockB store stone geometry under .l in plants.bin!
        if ((key === 'rockA' || key === 'rockB') && res.leaf && !res.bark) {
          res.bark = res.leaf;
        }
        this.plantGeos.set(key, res);
      }
    } catch (e) {
      console.warn('Plants decode fallback:', e);
    }
  }

  spawnCharacter(
    archetype: string,
    gender: 'male' | 'female',
    opts?: {
      tint?: number;
      scale?: number;
      equip?: 'kastane' | 'bow' | 'musket' | 'spear' | 'none';
      isHero?: boolean;
      startSheathed?: boolean;
    }
  ): CharacterInstance {
    const gltf =
      this.charTemplates.get(archetype) ||
      this.charTemplates.get(gender === 'female' ? 'Female_Weaver' : 'Male_Farmer')!;
    const root = new THREE.Group();
    const cloned = SkeletonUtils.clone(gltf.scene);

    // Apply custom 2K Royal Sinhagiri Warrior Skin (inspired by hero_key_art.jpg!) to Hero!
    const heroSkin = opts?.isHero ? this.textures.get('hero_warrior_skin') : null;
    if (heroSkin) {
      cloned.traverse((o: any) => {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          o.material.map = heroSkin;
          o.material.roughness = 0.72;
          o.material.needsUpdate = true;
        }
      });
    } else if (opts?.tint) {
      const tintColor = new THREE.Color(opts.tint);
      cloned.traverse((o: any) => {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          o.material.color.lerp(tintColor, 0.25);
        }
      });
    }
    if (opts?.scale) {
      cloned.scale.multiplyScalar(opts.scale);
    }
    root.add(cloned);

    let rightHand: THREE.Object3D | null = null;
    let leftHand: THREE.Object3D | null = null;
    let pelvis: THREE.Object3D | null = null;
    let spine: THREE.Object3D | null = null;
    let lUpperArm: THREE.Object3D | null = null;
    let rUpperArm: THREE.Object3D | null = null;
    let lForearm: THREE.Object3D | null = null;
    let rForearm: THREE.Object3D | null = null;

    cloned.traverse((b: any) => {
      if (b.name === 'Bip01_R_Hand' || b.name === 'Bip01 R Hand') rightHand = b;
      if (b.name === 'Bip01_L_Hand' || b.name === 'Bip01 L Hand') leftHand = b;
      if (b.name === 'Bip01_Pelvis' || b.name === 'Bip01 Pelvis') pelvis = b;
      if (b.name === 'Bip01_Spine1' || b.name === 'Bip01_Spine2') spine = b;
      if (b.name === 'Bip01_L_UpperArm') lUpperArm = b;
      if (b.name === 'Bip01_R_UpperArm') rUpperArm = b;
      if (b.name === 'Bip01_L_Forearm') lForearm = b;
      if (b.name === 'Bip01_R_Forearm') rForearm = b;
    });

    const weaponGroup = new THREE.Group();
    const shieldGroup = new THREE.Group();
    const sheathHiltGroup = new THREE.Group();
    const backGearGroup = new THREE.Group();

    if (rightHand) (rightHand as THREE.Object3D).add(weaponGroup);
    else root.add(weaponGroup);
    if (leftHand) (leftHand as THREE.Object3D).add(shieldGroup);
    else root.add(shieldGroup);

    // Attach Royal Warrior Gold Armlets, Bracers, Back Quiver & Hip Scabbard onto Hero!
    if (opts?.isHero) {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8b944, metalness: 0.88, roughness: 0.24 });
      const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b1e0e, roughness: 0.85 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.8 });
      const featherMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.7 });

      for (const arm of [lUpperArm, rUpperArm]) {
        if (arm) {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 8, 16), goldMat);
          band.rotation.y = Math.PI / 2;
          band.position.set(0.11, 0, 0);
          (arm as THREE.Object3D).add(band);
        }
      }
      for (const fore of [lForearm, rForearm]) {
        if (fore) {
          const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.11, 10), leatherMat);
          bracer.rotation.z = Math.PI / 2;
          bracer.position.set(0.12, 0, 0);
          const trim = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.007, 6, 14), goldMat);
          trim.rotation.y = Math.PI / 2;
          trim.position.set(0.17, 0, 0);
          (fore as THREE.Object3D).add(bracer, trim);
        }
      }

      // Diagonal Leather Back Quiver + Feathered Arrows + Strapped Bow (matching hero_key_art.jpg!)
      if (spine) {
        const quiver = new THREE.Group();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.52, 10), leatherMat);
        const qRim = new THREE.Mesh(new THREE.TorusGeometry(0.059, 0.009, 6, 14), goldMat);
        qRim.rotation.x = Math.PI / 2;
        qRim.position.y = 0.25;
        quiver.add(tube, qRim);
        for (let a = 0; a < 4; a++) {
          const arr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), woodMat);
          arr.position.set((a - 1.5) * 0.018, 0.34, (a % 2) * 0.015);
          const fth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.004), featherMat);
          fth.position.set(arr.position.x, 0.42, arr.position.z);
          quiver.add(arr, fth);
        }
        quiver.position.set(0.08, -0.14, -0.12);
        quiver.rotation.set(0.15, 0.2, -0.45);
        (spine as THREE.Object3D).add(quiver);

        // Back-slung Shield & Bow when sheathed
        const backBow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.015, 7, 18, Math.PI * 0.88), woodMat);
        backBow.position.set(0.05, -0.16, -0.09);
        backBow.rotation.set(0.1, 0.15, -0.6);
        backGearGroup.add(backBow);
        (spine as THREE.Object3D).add(backGearGroup);
      }

      // Ornate Carved Kastane Scabbard on Left Hip!
      if (pelvis) {
        const scabbard = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.66, 0.052), leatherMat);
        const chape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.056), goldMat);
        chape.position.y = -0.28;
        const locket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.07, 0.058), goldMat);
        locket.position.y = 0.3;
        scabbard.add(body, chape, locket);

        // Golden Lion-Hilt visible inside scabbard ONLY when sword is sheathed!
        const sHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.17, 8), goldMat);
        sHilt.position.y = 0.42;
        const sGuard = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 12, Math.PI), goldMat);
        sGuard.position.y = 0.35;
        sheathHiltGroup.add(sHilt, sGuard);
        scabbard.add(sheathHiltGroup);

        scabbard.position.set(-0.04, 0.19, -0.14);
        scabbard.rotation.set(-0.48, 0.15, 0.32);
        (pelvis as THREE.Object3D).add(scabbard);
      }
    }

    if (opts?.equip && opts.equip !== 'none') {
      this.attachWeaponMesh(weaponGroup, shieldGroup, opts.equip);
    }

    const mixer = new THREE.AnimationMixer(cloned);
    const clipStore = this.clips[gender];
    const actions = new Map<string, THREE.AnimationAction>();
    const getAction = (clipName: string): THREE.AnimationAction | undefined => {
      let act = actions.get(clipName);
      if (!act) {
        const clip = clipStore.get(clipName);
        if (clip) {
          act = mixer.clipAction(clip);
          actions.set(clipName, act);
        }
      }
      return act;
    };

    const startSheathed = !!opts?.startSheathed;
    weaponGroup.visible = !startSheathed;
    shieldGroup.visible = !startSheathed;
    sheathHiltGroup.visible = startSheathed;
    backGearGroup.visible = true;

    const inst: CharacterInstance = {
      root,
      model: cloned,
      mixer,
      actions,
      currentAnim: '',
      rightHand,
      leftHand,
      weaponGroup,
      shieldGroup,
      sheathHiltGroup,
      backGearGroup,
      sheathed: startSheathed,
      setSheathed(s: boolean) {
        inst.sheathed = s;
        weaponGroup.visible = !s;
        shieldGroup.visible = !s;
        sheathHiltGroup.visible = s;
      },
      play(name: string, fade = 0.16, once = false, speed = 1.0) {
        if (!once && inst.currentAnim === name) return;
        const next = getAction(name) || getAction('idle');
        if (!next) return;
        const prev = actions.get(inst.currentAnim);
        next.reset();
        next.timeScale = speed;
        next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        next.clampWhenFinished = once;
        next.play();
        if (prev && prev !== next) {
          prev.crossFadeTo(next, fade, false);
        }
        inst.currentAnim = name;
      },
    };

    inst.play('idle', 0.01);
    return inst;
  }

  attachWeaponMesh(weaponGroup: THREE.Group, shieldGroup: THREE.Group, kind: 'kastane' | 'bow' | 'musket' | 'spear' | 'none') {
    weaponGroup.clear();
    shieldGroup.clear();
    if (kind === 'none') return;

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b43c, metalness: 0.85, roughness: 0.25 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdce2ea, metalness: 0.9, roughness: 0.2 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.8 });

    if (kind === 'kastane') {
      // Ornate curved Lion-Hilt Kastane blade
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.18, 8), goldMat);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI), goldMat);
      guard.position.y = 0.07;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.72, 0.042), steelMat);
      blade.position.set(0, 0.46, 0.015);
      blade.rotation.x = 0.06;
      const g = new THREE.Group();
      g.add(hilt, guard, blade);
      g.rotation.x = Math.PI * 0.5;
      weaponGroup.add(g);

      // Kandyan embossed brass & dark wood round shield
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.03, 18), woodMat);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), goldMat);
      boss.position.y = 0.02;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.015, 8, 20), goldMat);
      rim.rotation.x = Math.PI * 0.5;
      const sg = new THREE.Group();
      sg.add(shield, boss, rim);
      sg.position.set(0.04, 0.04, 0.06);
      shieldGroup.add(sg);
    } else if (kind === 'bow') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 8, 20, Math.PI * 0.88), woodMat);
      arc.rotation.z = -Math.PI * 0.44;
      shieldGroup.add(arc);
    } else if (kind === 'musket') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.45, 0.08), woodMat);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.95, 8), steelMat);
      barrel.position.set(0, 0.62, 0.01);
      const mg = new THREE.Group();
      mg.add(stock, barrel);
      mg.rotation.x = Math.PI * 0.5;
      weaponGroup.add(mg);
    } else if (kind === 'spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.85, 8), woodMat);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 6), steelMat);
      tip.position.y = 1.02;
      const sp = new THREE.Group();
      sp.add(shaft, tip);
      sp.rotation.x = Math.PI * 0.5;
      weaponGroup.add(sp);
    }
  }

  spawnBeast(kind: string): BeastInstance | null {
    const tpl = this.beastTemplates.get(kind);
    if (!tpl) return null;
    const root = new THREE.Group();
    const cloned = SkeletonUtils.clone(tpl.gltf.scene);
    cloned.scale.multiplyScalar(tpl.normScale);
    cloned.position.y = tpl.yOffset;
    root.add(cloned);

    let mixer: THREE.AnimationMixer | null = null;
    const actions = new Map<string, THREE.AnimationAction>();
    if (tpl.gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      for (const clip of tpl.gltf.animations) {
        actions.set(clip.name, mixer.clipAction(clip));
      }
      const first = tpl.gltf.animations[0];
      actions.get(first.name)?.play();
    }

    let current = '';
    return {
      root,
      model: cloned,
      mixer,
      actions,
      play(name: string) {
        if (!mixer || current === name) return;
        const act = actions.get(name) || actions.values().next().value;
        if (!act) return;
        if (current && actions.get(current)) {
          actions.get(current)!.crossFadeTo(act.reset().play(), 0.2, false);
        } else {
          act.reset().play();
        }
        current = name;
      },
    };
  }
}
