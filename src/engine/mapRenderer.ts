import { REGIONS, ROAD_SEGMENTS, HALF_WORLD, WORLD_SIZE } from '../data/worldData';
import { RIVER_PTS } from './world';
import { EntityManager } from './entities';

export class MapRenderer {
  miniCanvas: HTMLCanvasElement;
  miniCtx: CanvasRenderingContext2D;
  bigCanvas: HTMLCanvasElement;
  bigCtx: CanvasRenderingContext2D;

  constructor() {
    this.miniCanvas = document.getElementById('minimap') as HTMLCanvasElement;
    this.miniCtx = this.miniCanvas.getContext('2d')!;
    this.bigCanvas = document.getElementById('world-map-canvas') as HTMLCanvasElement;
    this.bigCtx = this.bigCanvas.getContext('2d')!;
  }

  drawMinimap(
    px: number,
    pz: number,
    pyaw: number,
    questTarget: { x: number; z: number } | null,
    customPin: { x: number; z: number } | null,
    entities: EntityManager
  ) {
    const ctx = this.miniCtx;
    const w = this.miniCanvas.width;
    const h = this.miniCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.34; // ~280m radius visible on radar!

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Lush forest radar base
    ctx.fillStyle = '#183324';
    ctx.fillRect(0, 0, w, h);

    const toScreen = (wx: number, wz: number): [number, number] => [
      cx + (wx - px) * scale,
      cy + (wz - pz) * scale,
    ];

    // Mahawewa reservoir water patch
    const [wx, wz] = toScreen(-195, 195);
    ctx.fillStyle = '#1d6b70';
    ctx.beginPath();
    ctx.ellipse(wx, wz, 130 * scale, 115 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // River polyline
    ctx.strokeStyle = '#27828a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    RIVER_PTS.forEach(([rx, rz], i) => {
      const [sx, sz] = toScreen(rx, rz);
      if (i === 0) ctx.moveTo(sx, sz);
      else ctx.lineTo(sx, sz);
    });
    ctx.stroke();

    // Roads
    ctx.strokeStyle = '#a87948';
    ctx.lineWidth = 3.2;
    for (const seg of ROAD_SEGMENTS) {
      ctx.beginPath();
      seg.forEach(([rx, rz], i) => {
        const [sx, sz] = toScreen(rx, rz);
        if (i === 0) ctx.moveTo(sx, sz);
        else ctx.lineTo(sx, sz);
      });
      ctx.stroke();
    }

    // Named NPCs (gold dots)
    ctx.fillStyle = '#ffe07d';
    for (const npc of entities.namedNPCs.values()) {
      const [sx, sz] = toScreen(npc.x, npc.z);
      if (Math.hypot(sx - cx, sz - cy) < cx - 6) {
        ctx.beginPath();
        ctx.arc(sx, sz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Enemies (red dots)
    ctx.fillStyle = '#ff4a3a';
    for (const e of entities.enemies) {
      if (e.state === 'dead') continue;
      const [sx, sz] = toScreen(e.x, e.z);
      if (Math.hypot(sx - cx, sz - cy) < cx - 6) {
        ctx.beginPath();
        ctx.arc(sx, sz, e.isBoss ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mounts (cyan dots)
    ctx.fillStyle = '#5ecad1';
    for (const m of entities.mounts) {
      const [sx, sz] = toScreen(m.x, m.z);
      if (Math.hypot(sx - cx, sz - cy) < cx - 6) {
        ctx.beginPath();
        ctx.arc(sx, sz, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Custom Waypoint Pin
    if (customPin) {
      let [sx, sz] = toScreen(customPin.x, customPin.z);
      const d = Math.hypot(sx - cx, sz - cy);
      if (d > cx - 10) {
        sx = cx + ((sx - cx) / d) * (cx - 10);
        sz = cy + ((sz - cy) / d) * (cx - 10);
      }
      ctx.fillStyle = '#5ecad1';
      ctx.beginPath();
      ctx.arc(sx, sz, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Quest Target Diamond (clamped to radar rim so player always knows direction!)
    if (questTarget) {
      let [sx, sz] = toScreen(questTarget.x, questTarget.z);
      const d = Math.hypot(sx - cx, sz - cy);
      if (d > cx - 11) {
        sx = cx + ((sx - cx) / d) * (cx - 11);
        sz = cy + ((sz - cy) / d) * (cx - 11);
      }
      ctx.save();
      ctx.translate(sx, sz);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f4c542';
      ctx.strokeStyle = '#1a0b04';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // Player Arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-pyaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  drawWorldMap(
    px: number,
    pz: number,
    questTarget: { x: number; z: number } | null,
    customPin: { x: number; z: number } | null
  ) {
    const ctx = this.bigCtx;
    const w = this.bigCanvas.width;
    const h = this.bigCanvas.height;
    const viewSpan = 2750;

    ctx.fillStyle = '#1a2f22';
    ctx.fillRect(0, 0, w, h);

    // Subtle parchment grid lines
    ctx.strokeStyle = 'rgba(244, 197, 66, 0.1)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 68) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 65) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    const toMap = (wx: number, wz: number): [number, number] => [
      w / 2 + (wx / viewSpan) * w,
      h / 2 + (wz / viewSpan) * h,
    ];

    // Mahawewa Reservoir
    const [mwx, mwz] = toMap(-195, 195);
    ctx.fillStyle = '#1f747a';
    ctx.beginPath();
    ctx.ellipse(mwx, mwz, 36, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // River
    ctx.strokeStyle = '#288791';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    RIVER_PTS.forEach(([rx, rz], i) => {
      const [sx, sz] = toMap(rx, rz);
      if (i === 0) ctx.moveTo(sx, sz);
      else ctx.lineTo(sx, sz);
    });
    ctx.stroke();

    // Road Network
    ctx.strokeStyle = '#b98752';
    ctx.lineWidth = 3.5;
    for (const seg of ROAD_SEGMENTS) {
      ctx.beginPath();
      seg.forEach(([rx, rz], i) => {
        const [sx, sz] = toMap(rx, rz);
        if (i === 0) ctx.moveTo(sx, sz);
        else ctx.lineTo(sx, sz);
      });
      ctx.stroke();
    }

    // 7 Named Regions
    ctx.font = 'bold 13px "Noto Serif Sinhala", sans-serif';
    ctx.textAlign = 'center';
    for (const r of REGIONS) {
      const [sx, sz] = toMap(r.x, r.z);
      ctx.fillStyle = 'rgba(244, 197, 66, 0.14)';
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sz, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(sx, sz, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff8e7';
      ctx.fillText(r.name, sx, sz - 34);
    }

    // Quest Target
    if (questTarget) {
      const [qx, qz] = toMap(questTarget.x, questTarget.z);
      ctx.save();
      ctx.translate(qx, qz);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f4c542';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }

    // Custom Pin
    if (customPin) {
      const [cxp, czp] = toMap(customPin.x, customPin.z);
      ctx.fillStyle = '#5ecad1';
      ctx.beginPath();
      ctx.arc(cxp, czp, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Position
    const [ppx, ppz] = toMap(px, pz);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1a0a04';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ppx, ppz, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe07d';
    ctx.fillText('ඔබ (මේඝවර්ණ)', ppx, ppz + 20);
  }

  canvasClickToWorld(ev: MouseEvent): { x: number; z: number } {
    const rect = this.bigCanvas.getBoundingClientRect();
    const u = (ev.clientX - rect.left) / rect.width;
    const v = (ev.clientY - rect.top) / rect.height;
    const viewSpan = 2750; // Match drawWorldMap span
    return {
      x: Math.max(-HALF_WORLD + 80, Math.min(HALF_WORLD - 80, (u - 0.5) * viewSpan)),
      z: Math.max(-HALF_WORLD + 80, Math.min(HALF_WORLD - 80, (v - 0.5) * viewSpan)),
    };
  }
}
